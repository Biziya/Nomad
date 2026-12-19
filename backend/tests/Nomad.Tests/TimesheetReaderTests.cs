using ClosedXML.Excel;
using Microsoft.Extensions.Configuration;
using Nomad.Api.Timesheet;

namespace Nomad.Tests;

/// <summary>Reading a department timesheet: layout found by header text, never by position.</summary>
public class TimesheetReaderTests
{
    /// <summary>The allowance rules from backend/appsettings.json, as the API reads them.</summary>
    public static readonly IReadOnlyList<AllowanceRule> Rules = LoadRules();

    private static List<AllowanceRule> LoadRules()
    {
        // The API folder above the test output, or above this source file.
        static DirectoryInfo? Up(string start)
        {
            var folder = new DirectoryInfo(start);
            while (folder is not null && !File.Exists(Path.Combine(folder.FullName, "Nomad.Api.csproj"))) folder = folder.Parent;
            return folder;
        }
        var api = Up(AppContext.BaseDirectory) ?? Up(Path.GetDirectoryName(SourceFile())!)
            ?? throw new InvalidOperationException("Nomad.Api.csproj not found above the tests.");
        var options = new TimesheetOptions();
        new ConfigurationBuilder().AddJsonFile(Path.Combine(api.FullName, "appsettings.json")).Build()
            .GetSection(TimesheetOptions.Section).Bind(options);
        return options.Allowances;
    }

    // This file's path when it was compiled, for test runs whose output sits outside the repository.
    private static string SourceFile([System.Runtime.CompilerServices.CallerFilePath] string path = "") => path;

    public static TimesheetFile Read(XLWorkbook book, string name = TimesheetSample.FileName) =>
        TimesheetReader.Read(book, name, Rules);

    private static TimesheetRow Row(TimesheetFile file, string code) => file.Rows.Single(r => r.EmployeeCode == code);

    [Fact]
    public void Finds_the_main_sheet_period_and_staff_rows_and_ignores_the_footer()
    {
        using var book = TimesheetSample.Book();
        var file = Read(book);
        Assert.Equal("Nov-Dec", file.Sheet);
        Assert.Equal((new DateOnly(2026, 11, 21), new DateOnly(2026, 12, 31)), (file.First, file.Last));
        Assert.Equal(41, file.Days.Count);
        Assert.Equal(("2026-11-21", "SA", "G"), (file.Days[0].Date, file.Days[0].Weekday, file.Days[0].Column));
        Assert.Equal(("2026-12-31", "AU"), (file.Days[^1].Date, file.Days[^1].Column));
        Assert.Equal(new DateOnly(2026, 12, 20), file.CountedLast);
        Assert.Equal(6, file.Rows.Count);
        Assert.Equal([12, 13, 14, 15, 16, 17], file.Rows.Select(r => r.Row));
        Assert.Equal("GEOS", file.Department);
    }

    [Fact]
    public void A_code_used_twice_is_an_error_naming_both_rows()
    {
        using var book = TimesheetSample.Book();
        var problem = Assert.Single(Read(book).Problems, p => p.Level == TimesheetProblem.Error);
        Assert.Equal("Row 17 (Sarankhuu MUNKHDORJ): employee code AMNS146 is also used on row 13.", problem.Message);
        Assert.Equal((17, 13, "Nov-Dec"), (problem.Row, problem.OtherRow, problem.Sheet));
    }

    [Fact]
    public void A_row_without_a_code_is_a_warning_and_is_skipped()
    {
        using var book = TimesheetSample.Book();
        var file = Read(book);
        var row = Assert.Single(file.Rows, r => r.EmployeeCode == "");
        Assert.Equal(16, row.Row);
        Assert.Contains(file.Problems, p => p is { Level: TimesheetProblem.Warning, Row: 16 }
            && p.Message == "Row 16 (Ganjiguur AMARSAIKHAN): no employee code, so this person is not imported.");
    }

    [Fact]
    public void Values_are_trimmed_and_codes_cleaned()
    {
        using var book = TimesheetSample.Book();
        var file = Read(book);
        Assert.Equal("Bayandulam Narankhuu", Row(file, "AMNS058").FullName);
        var altan = file.Rows[1];
        Assert.Equal(("Altan DORJ", "Altan", "DORJ", false), (altan.FullName, altan.GivenName, altan.Surname, altan.CheckName));
        Assert.Equal(["S", "UB", "S+T", ""], altan.Codes[..4]);
    }

    [Theory]
    [InlineData("Munkh-Erdene BATBAATAR", "Munkh-Erdene", "BATBAATAR", false)]
    [InlineData("  Usukhbayar   BATJARGAL ", "Usukhbayar", "BATJARGAL", false)]
    [InlineData("BATJARGAL Usukhbayar", "Usukhbayar", "BATJARGAL", false)]
    [InlineData("Bayandulam Narankhuu", "Bayandulam", "Narankhuu", true)]
    [InlineData("Nurbolat.S", "Nurbolat", "S", true)]
    [InlineData("Munkh-Erdene Odsuren", "Munkh-Erdene", "Odsuren", true)]
    [InlineData("Bold", "Bold", "", true)]
    public void Names_split_on_the_capitals(string full, string given, string surname, bool check) =>
        Assert.Equal((given, surname, check), TimesheetNames.Split(full));

    [Fact]
    public void The_legend_sheet_gives_the_codes()
    {
        using var book = TimesheetSample.Book();
        var legend = Read(book).Legend!;
        Assert.Equal(TimesheetSample.LegendCodes.Length, legend.Count);
        foreach (var code in new[] { "NS", "D", "OTH", "SL" }) Assert.Contains(legend, c => c.Code == code);
        Assert.Equal(new LegendCode("NS", "Шөнийн ээлжинд ажилласан өдөр", "Night Shift"), legend.Single(c => c.Code == "NS"));
    }

    [Fact]
    public void Without_a_legend_sheet_the_legend_is_null()
    {
        using var book = TimesheetSample.Book(legend: false);
        Assert.Null(Read(book).Legend);
    }

    [Fact]
    public void App_totals_follow_the_allowance_rules_and_match_the_file()
    {
        using var book = TimesheetSample.Book();
        var chief = Row(Read(book), "AMNS062");
        Assert.Equal([10, 10, 3, 1, 1, 0], Allowances.Count(Rules, chief.Codes, 30));
        Assert.Equal([10, 10, 3, 1, 1, 0], chief.FileTotals.Select(t => t ?? -1));
    }

    [Fact]
    public void A_renamed_sheet_with_moved_columns_reads_the_same()
    {
        using var moved = TimesheetSample.Book(shift: 1, sheet: "Dec-Jan");
        using var plain = TimesheetSample.Book();
        var (a, b) = (Read(moved), Read(plain));
        Assert.Equal("Dec-Jan", a.Sheet);
        Assert.Equal(b.Days.Select(d => d.Date), a.Days.Select(d => d.Date));
        Assert.Equal("H", a.Days[0].Column);
        Assert.Equal(b.Rows.Select(r => (r.EmployeeCode, r.FullName, string.Join(",", r.Codes))),
            a.Rows.Select(r => (r.EmployeeCode, r.FullName, string.Join(",", r.Codes))));
        Assert.Equal([10, 10, 3, 1, 1, 0], Row(a, "AMNS062").FileTotals.Select(t => t ?? -1));
    }

    [Fact]
    public void A_staff_list_is_not_a_timesheet()
    {
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("Staff");
        sheet.Cell(1, 1).Value = "Department";
        sheet.Cell(1, 2).Value = "Surname";
        sheet.Cell(1, 3).Value = "Register no.";
        var file = Read(book, "staff.xlsx");
        Assert.Equal([TimesheetReader.NotATimesheet], file.Problems.Select(p => p.Message));
        Assert.Empty(file.Rows);
    }

    [Fact]
    public void Weekdays_that_do_not_match_the_dates_are_an_error()
    {
        using var book = TimesheetSample.Book(firstWeekday: "MO");
        var problem = Assert.Single(Read(book).Problems, p => p.Level == TimesheetProblem.Error && p.Column == "G");
        Assert.Equal("Column G: the weekday says MO but 21 Nov 2026 is a Saturday. Check the dates.", problem.Message);
    }

    [Fact]
    public void A_file_name_period_that_differs_is_a_warning()
    {
        using var book = TimesheetSample.Book();
        var file = Read(book, "20261101-20261130 GEOS.xlsx");
        Assert.Contains(file.Problems, p => p.Level == TimesheetProblem.Warning
            && p.Message == "The file name says 1 Nov – 30 Nov 2026, but the sheet runs 21 Nov – 31 Dec 2026.");
        Assert.Equal("GEOS", file.Department);
    }

    [Theory]
    [InlineData("20261121-20261231_GEOS_.xlsx", "GEOS")]
    [InlineData("20261121-20261231_GEOS .xlsx", "GEOS")]
    [InlineData("20261121-20261231_Drilling_v2.xlsx", "Drilling")]
    [InlineData("timesheet.xlsx", null)]
    public void The_department_comes_from_the_file_name(string name, string? department) =>
        Assert.Equal(department, TimesheetReader.DepartmentFrom(name));

    [Fact]
    public void The_template_reads_back_once_a_person_is_added()
    {
        using var book = new XLWorkbook(new MemoryStream(
            TimesheetTemplate.Build(new DateOnly(2026, 12, 21), Rules, [new("UB", "УБ", "Ulaanbaatar office")])));
        var sheet = book.Worksheet(1);
        var file = Read(book, "template.xlsx");
        Assert.Contains(file.Problems, p => p.Message == TimesheetReader.NoStaff);
        var header = sheet.Search("Name/Нэр").Single().Address;
        sheet.Cell(header.RowNumber + 4, header.ColumnNumber).Value = "Bold BAATAR";
        sheet.Cell(header.RowNumber + 4, header.ColumnNumber + 3).Value = "AMNS001";
        file = Read(book, "template.xlsx");
        Assert.Empty(file.Problems);
        Assert.Equal((new DateOnly(2026, 12, 21), new DateOnly(2027, 1, 31)), (file.First, file.Last));
        Assert.Equal(new DateOnly(2027, 1, 20), file.CountedLast);
        Assert.Equal("UB", Assert.Single(file.Legend!).Code);
    }

    /// <summary>The real department file, when NOMAD_TIMESHEET_SAMPLE points at it; it is never committed.</summary>
    [Fact]
    public void The_real_example_file_reads_as_expected()
    {
        var path = Environment.GetEnvironmentVariable("NOMAD_TIMESHEET_SAMPLE");
        if (string.IsNullOrEmpty(path) || !File.Exists(path)) return;
        using var book = new XLWorkbook(path);
        var file = Read(book, Path.GetFileName(path));
        Assert.Equal(("Nov-Dec", 41, 57), (file.Sheet, file.Days.Count, file.Rows.Count));
        Assert.Equal(25, file.Legend!.Count);
        var chief = Row(file, "AMNS062");
        Assert.Equal(("S", "S+T", "AL"), (chief.Codes[0], chief.Codes[2], chief.Codes[30]));
        Assert.Equal([10, 10, 3, 1, 1, 0], chief.FileTotals.Select(t => t ?? -1));
        Assert.Equal([10, 10, 3, 1, 1, 0], Allowances.Count(Rules, chief.Codes, 30));
        Assert.Contains(file.Rows, r => r.EmployeeCode == "AMNS058");
        Assert.Contains(file.Problems, p => p is { Level: TimesheetProblem.Error, Row: 22, OtherRow: 18 });
        Assert.Contains(file.Problems, p => p is { Level: TimesheetProblem.Warning, Row: 50 });
        // Every person's totals match the file's own formulas.
        Assert.All(file.Rows, r => Assert.Equal(r.FileTotals.Select(t => t ?? -1), Allowances.Count(Rules, r.Codes, 30)));
    }
}

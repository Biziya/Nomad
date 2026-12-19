using ClosedXML.Excel;
using Nomad.Api.Timesheet;

namespace Nomad.Tests;

/// <summary>The blank timesheet: the department file, emptied and fitted to any period.</summary>
public class TimesheetTemplateTests
{
    private static XLWorkbook Template(DateOnly start) => new(new MemoryStream(TimesheetTemplate.Build(start)));

    [Theory]
    [InlineData("2026-12-21", "2027-01-31", "2027-01-20", 42)]
    [InlineData("2027-01-21", "2027-02-28", "2027-02-20", 39)]
    [InlineData("2026-11-21", "2026-12-31", "2026-12-20", 41)]
    [InlineData("2028-02-21", "2028-03-31", "2028-03-20", 40)]
    public void Reads_back_for_every_period_length_once_a_person_is_added(string start, string last, string counted, int days)
    {
        using var book = Template(DateOnly.Parse(start));
        var sheet = book.Worksheet(1);
        var file = TimesheetReaderTests.Read(book, "template.xlsx");
        Assert.Contains(file.Problems, p => p.Message == TimesheetReader.NoStaff);

        var header = sheet.Search("Name/Нэр").Single().Address;
        sheet.Cell(header.RowNumber + 4, header.ColumnNumber).Value = "Bold BAATAR";
        sheet.Cell(header.RowNumber + 4, header.ColumnNumber + 3).Value = "AMNS001";
        sheet.Cell(header.RowNumber + 4, 7).Value = "S";
        file = TimesheetReaderTests.Read(book, "template.xlsx");
        Assert.Empty(file.Problems);
        Assert.Equal((DateOnly.Parse(start), DateOnly.Parse(last)), (file.First, file.Last));
        Assert.Equal(DateOnly.Parse(counted), file.CountedLast);
        Assert.Equal(days, file.Days.Count);
        Assert.Equal(25, file.Legend!.Count);
        Assert.Equal("S", file.Rows.Single().Codes[0]);
    }

    [Fact]
    public void Keeps_the_department_file_layout_with_no_staff_left()
    {
        using var book = Template(new DateOnly(2026, 12, 21));
        Assert.Equal(["Dec-Jan", "Тайлбар", "Мэдээлэл"], book.Worksheets.Select(s => s.Name));
        var sheet = book.Worksheet(1);
        // 57 numbered rows, then Daily Manhours adding up all of them.
        Assert.Equal(Enumerable.Range(1, 57).Select(n => (double)n), Enumerable.Range(12, 57).Select(r => sheet.Cell(r, 1).GetDouble()));
        Assert.StartsWith("Daily Manhours", sheet.Cell(69, 1).GetString());
        // 42 days: G to AV, then the allowances; each counts the first month (to 20 Jan, column AK).
        Assert.Equal(31, sheet.Cell(11, 48).GetDouble());
        Assert.StartsWith("COUNTIF(G30:AK30,\"UB\")", sheet.Cell(30, 49).FormulaA1);
        Assert.Equal("SUM(AW12:AW68)", sheet.Cell(69, 49).FormulaA1);
        // Names, titles, codes and days are all empty.
        Assert.True(sheet.Range(12, 2, 68, 48).CellsUsed(c => !c.IsEmpty()).All(c => c.HasFormula));
        Assert.DoesNotContain(book.Worksheets.SelectMany(s => s.CellsUsed()), c => c.GetString().Contains("AMNS", StringComparison.Ordinal));
        // One dropdown over every day cell, from the legend sheet.
        var list = Assert.Single(sheet.DataValidations);
        Assert.Equal("G12:AV68", Assert.Single(list.Ranges).RangeAddress.ToString());
        Assert.Contains("Тайлбар", list.Value, StringComparison.Ordinal);
        // The legend's colour rules cover the days.
        Assert.Contains(sheet.ConditionalFormats, c => c.Range.RangeAddress.ToString() == "G12:AV69");
    }

    [Fact]
    public void Shades_weekends_and_dates_the_header_blocks()
    {
        using var book = Template(new DateOnly(2026, 12, 21));
        var sheet = book.Worksheet(1);
        var monday = sheet.Cell(20, 7).Style.Fill.BackgroundColor;     // 21 Dec
        var saturday = sheet.Cell(20, 12).Style.Fill.BackgroundColor;  // 26 Dec
        Assert.NotEqual(monday, saturday);
        Assert.Equal(saturday, sheet.Cell(20, 13).Style.Fill.BackgroundColor); // 27 Dec
        Assert.Equal(("MO", "SA"), (sheet.Cell(10, 7).GetString(), sheet.Cell(10, 12).GetString()));
        Assert.Equal(new DateTime(2026, 12, 21), DateTime.FromOADate(sheet.Cell(8, 7).Value.GetUnifiedNumber()));
        Assert.Equal(new DateTime(2027, 1, 20), DateTime.FromOADate(sheet.Cell(8, 18).Value.GetUnifiedNumber())); // above 1 Jan
        Assert.Equal("G8:Q9", sheet.Cell(8, 7).MergedRange().RangeAddress.ToString());
        Assert.Equal("R8:AK9", sheet.Cell(8, 18).MergedRange().RangeAddress.ToString());
    }
}

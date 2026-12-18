using ClosedXML.Excel;
using Nomad.Api.Data;
using Nomad.Api.Excel;

namespace Nomad.Tests;

public class ExcelTests
{
    // A workbook with one sheet per (name, rows); every value is written as text.
    private static XLWorkbook Book(params (string Name, string[][] Rows)[] sheets)
    {
        var book = new XLWorkbook();
        foreach (var (name, rows) in sheets)
        {
            var sheet = book.AddWorksheet(name);
            for (var r = 0; r < rows.Length; r++)
                for (var c = 0; c < rows[r].Length; c++)
                {
                    sheet.Cell(r + 1, c + 1).Style.NumberFormat.Format = "@";
                    sheet.Cell(r + 1, c + 1).Value = rows[r][c];
                }
        }
        return book;
    }

    [Theory]
    [InlineData("Jan", 1)]
    [InlineData("january", 1)]
    [InlineData("Sept", 9)]
    [InlineData("12", 12)]
    [InlineData("02", 2)]
    [InlineData("3-р сар", 3)]
    [InlineData("4 сар", 4)]
    [InlineData("Summary", null)]
    [InlineData("13", null)]
    [InlineData("Ja", null)]
    public void Sheet_names_become_months(string name, int? month) => Assert.Equal(month, ExcelText.Month(name));

    [Fact]
    public void Roster_headers_can_be_in_any_order_and_team_defaults_to_General()
    {
        using var book = Book(("Sheet1", [
            ["Register no.", "Given name", "Surname", "Department", "Phone"],
            ["de1", "Altan", "A.", "GEOLOGY", "0099112233"],
            ["", "", "", "", ""],
        ]));
        var (rows, problems) = RosterSheet.Read(book);
        Assert.Empty(problems);
        Assert.Equal(new RosterRow(2, "GEOLOGY", "General", "A.", "Altan", "DE1", "0099112233"), Assert.Single(rows));
    }

    [Fact]
    public void Roster_columns_are_read_and_checked()
    {
        using var book = Book(("Sheet1", [
            ["Department", "Surname", "Given name", "Register no.", "Roster", "Cycle start"],
            ["GEOLOGY", "A.", "Altan", "DE1", "14-14", "2027-01-16"],
            ["GEOLOGY", "B.", "Bold", "DE2", "", ""],
            ["GEOLOGY", "C.", "Chuluun", "DE3", "5/4", ""],
            ["GEOLOGY", "D.", "Dorj", "DE4", "7/7", "2027-01-16"],
            ["GEOLOGY", "E.", "Erdene", "DE5", "5/4", "16/01/27"],
            ["GEOLOGY", "F.", "Fred", "DE6", "5/4", ""],
        ]));
        // A real Excel date works too, whatever its display format.
        book.Worksheet(1).Cell(7, 6).Value = new DateTime(2027, 3, 1);
        var (rows, problems) = RosterSheet.Read(book);
        Assert.Equal([
            "Row 4: a roster needs a cycle start date.",
            "Row 5: roster 7/7 isn't 14/14 or 5/4.",
            "Row 6: cycle start 16/01/27 isn't a date like 2027-01-16.",
        ], problems);
        Assert.Equal([("DE1", "14/14", "2027-01-16"), ("DE2", null, null), ("DE6", "5/4", "2027-03-01")],
            rows.Select(r => (r.RegisterNo, r.Roster, r.CycleStart)));
    }

    [Fact]
    public void Roster_problems_name_the_row()
    {
        using var book = Book(("Sheet1", [
            ["Department", "Surname", "Given name", "Register no."],
            ["GEOLOGY", "A.", "Altan", "DE1"],
            ["GEOLOGY", "", "Bold", "DE2"],
            ["GEOLOGY", "C.", "Chuluun", "DE1"],
        ]));
        Assert.Equal(
            ["Row 3: enter a surname, given name and register number.", "Row 4: register number DE1 is also on row 2."],
            RosterSheet.Read(book).Problems);
    }

    [Fact]
    public void Missing_roster_column_is_named() =>
        Assert.Equal(["Add a column named \"Register no.\" to the first row."],
            RosterSheet.Read(Book(("S", [["Department", "Surname", "Given name"], ["G", "A.", "B"]]))).Problems);

    [Fact]
    public void Schedule_reads_month_sheets_and_empty_cells_clear_days()
    {
        using var book = Book(
            ("Feb", [["Name", "Register no.", "1", "2", "29"], ["A. Altan", "de1", "S", "", ""]]),
            ("Notes", [["anything"]]));
        var read = ScheduleSheets.Read(book, 2026);
        Assert.Empty(read.Problems);
        Assert.Equal(["Notes"], read.Skipped);
        Assert.Equal(
            [new ScheduleCell("Feb", 2, "DE1", 31, "S"), new ScheduleCell("Feb", 2, "DE1", 32, "")],
            read.Cells); // day 29 doesn't exist in 2026 and is empty, so it's ignored
    }

    [Fact]
    public void Schedule_problems_name_the_sheet_and_row()
    {
        using var book = Book(
            ("Feb", [["Register no.", "1", "30"], ["DE1", "S", "R"], ["DE1", "S", ""], ["", "UB", ""]]),
            ("2", [["Register no.", "1"]]));
        Assert.Equal([
            "Sheet Feb, row 2: Feb has no day 30.",
            "Sheet Feb, row 3: DE1 is also on row 2.",
            "Sheet Feb, row 4: enter a register number.",
            "Sheets Feb and 2 are both month 2.",
        ], ScheduleSheets.Read(book, 2026).Problems);
    }

    [Fact]
    public void Schedule_without_month_sheets_says_how_to_name_them() =>
        Assert.Equal(["No month sheets found. Name each sheet after a month: Jan, January, 1 or 1-р сар."],
            ScheduleSheets.Read(Book(("Sheet1", [["Register no.", "1"]])), 2026).Problems);

    [Fact]
    public void Sheets_are_listed_in_order_with_the_month_each_name_looks_like()
    {
        using var book = Book(("Notes", [["x"]]), ("Jan", [["x"]]), ("2-р сар", [["x"]]));
        Assert.Equal(
            [new ScheduleSheets.SheetName("Notes", null), new("Jan", 1), new("2-р сар", 2)],
            ScheduleSheets.Sheets(book));
    }

    [Fact]
    public void One_sheet_is_read_as_the_chosen_month_and_others_are_ignored()
    {
        using var book = Book(
            ("Jan", [["Register no.", "1"], ["DE1", "R"]]),
            ("Plan", [["Register no.", "1", "2"], ["de1", "S", ""]]));
        var read = ScheduleSheets.ReadSheet(book, "Plan", 2027, 3);
        Assert.Empty(read.Problems);
        Assert.Empty(read.Skipped);
        // 1 March 2027 is day index 59.
        Assert.Equal(
            [new ScheduleCell("Plan", 2, "DE1", 59, "S"), new ScheduleCell("Plan", 2, "DE1", 60, "")],
            read.Cells);
    }

    [Fact]
    public void A_missing_sheet_is_named() =>
        Assert.Equal(["The file has no sheet called Mar."],
            ScheduleSheets.ReadSheet(Book(("Jan", [["Register no.", "1"]])), "Mar", 2027, 3).Problems);

    [Fact]
    public void A_one_month_template_has_only_that_month()
    {
        var roster = new Roster(
            [new Department(1, "GEOLOGY", 10)],
            [new Team(5, 1, "General")],
            [new Employee(11, 5, "A.", "Altan", "DE0001", null)]);
        using var book = new XLWorkbook(new MemoryStream(ExcelTemplates.Schedule(roster, 2028, 2)));
        Assert.Equal(["Feb"], book.Worksheets.Select(s => s.Name));
        var read = ScheduleSheets.ReadSheet(book, "Feb", 2028, 2);
        Assert.Empty(read.Problems);
        Assert.Equal(29, read.Cells.Count);
    }

    [Fact]
    public void Templates_read_back_without_problems()
    {
        var roster = new Roster(
            [new Department(1, "GEOLOGY", 10)],
            [new Team(5, 1, "General")],
            [new Employee(11, 5, "A.", "Altan", "DE0001", "0099")]);

        using var rosterBook = new XLWorkbook(new MemoryStream(ExcelTemplates.Roster(roster)));
        var (rows, problems) = RosterSheet.Read(rosterBook);
        Assert.Empty(problems);
        Assert.Equal(("DE0001", "0099"), (rows[0].RegisterNo, rows[0].WorkPhone));

        using var scheduleBook = new XLWorkbook(new MemoryStream(ExcelTemplates.Schedule(roster, 2028)));
        var read = ScheduleSheets.Read(scheduleBook, 2028);
        Assert.Empty(read.Problems);
        Assert.Equal(12, scheduleBook.Worksheets.Count);
        Assert.Equal(366, read.Cells.Count); // every day of the leap year, all empty
    }

    [Fact]
    public void Real_workbook_keeps_leading_zeros_in_register_and_phone()
    {
        using var book = new XLWorkbook(Path.Combine(AppContext.BaseDirectory, "fixtures", "example.xlsx"));
        var (rows, problems) = RosterSheet.Read(book);
        Assert.Empty(problems);
        Assert.Equal(("00123", "00456", "Sample"), (rows[0].RegisterNo, rows[0].WorkPhone, rows[0].Team));
    }

    [Fact]
    public void Broken_file_is_not_a_workbook()
    {
        var bytes = File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "fixtures", "example.xlsx"))[..30];
        Assert.ThrowsAny<Exception>(() => new XLWorkbook(new MemoryStream(bytes)));
    }
}

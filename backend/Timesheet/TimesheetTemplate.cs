using System.Globalization;
using System.Text.RegularExpressions;
using ClosedXML.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>
/// A blank timesheet: the department file the managers use (blank-timesheet.xlsx,
/// every staff value removed), fitted to a period. The period runs from start
/// to the end of the next month; allowances count the first month (start to a
/// month on, less a day). Colours, legend, sheets, dropdowns, colour rules and
/// formulas are the file's own.
/// </summary>
public static partial class TimesheetTemplate
{
    // Where things sit in blank-timesheet.xlsx: 41 day columns, G (21 Nov) to AU (31 Dec).
    private const int DateRow = 8, WeekdayRow = 10, DayRow = 11, FirstStaff = 12, LastStaff = 68, TotalsRow = 69;
    private const int FirstDay = 7, FileDays = 41;
    // Two day columns with nothing above them in the header legend: added or removed here.
    private const int Spare = 45;
    // A Saturday and a Monday in the file, to copy the weekend and weekday fills from.
    private const int WeekendColumn = 7, WeekdayColumn = 9;

    /// <summary>The period a template starts on by default: the coming 21st.</summary>
    public static DateOnly DefaultStart(DateOnly today) =>
        today.Day <= 21 ? new DateOnly(today.Year, today.Month, 21) : new DateOnly(today.Year, today.Month, 21).AddMonths(1);

    public static byte[] Build(DateOnly start)
    {
        var next = start.AddMonths(1);
        var last = new DateOnly(next.Year, next.Month, DateTime.DaysInMonth(next.Year, next.Month));
        var counted = start.AddMonths(1).AddDays(-1);
        var days = last.DayNumber - start.DayNumber + 1;

        using var book = Open();
        var sheet = book.Worksheet(1);
        var weekend = Fills(sheet, WeekendColumn);
        var weekday = Fills(sheet, WeekdayColumn);
        if (days < FileDays) sheet.Columns(Spare, Spare + FileDays - days - 1).Delete();
        if (days > FileDays) sheet.Column(Spare).InsertColumnsAfter(days - FileDays);
        sheet.Name = Month(start) + "-" + Month(last);

        var lastDay = FirstDay + days - 1;
        var countedColumn = FirstDay + counted.DayNumber - start.DayNumber;
        Header(sheet, start, counted, countedColumn, lastDay);
        for (var d = 0; d < days; d++)
        {
            var day = start.AddDays(d);
            var column = FirstDay + d;
            sheet.Cell(WeekdayRow, column).Value = TimesheetText.Letters(day);
            sheet.Cell(DayRow, column).Value = day.Day;
            var fills = day.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday ? weekend : weekday;
            for (var row = WeekdayRow; row <= LastStaff; row++)
                sheet.Cell(row, column).Style.Fill.BackgroundColor = fills[row];
        }

        Formulas(sheet, lastDay, sheet.Column(countedColumn).ColumnLetter());
        // One dropdown over every day cell (the file's own missed a block), from the legend sheet.
        sheet.DataValidations.Delete(_ => true);
        var list = sheet.Range(FirstStaff, FirstDay, LastStaff, lastDay).CreateDataValidation();
        list.List(book.Worksheet(2).Range("B5:B29"), true);
        list.IgnoreBlanks = true;

        using var stream = new MemoryStream();
        book.SaveAs(stream);
        return stream.ToArray();
    }

    /// <summary>
    /// The dates above the days, in three blocks as in the department files:
    /// the start date over the rest of the first month, the last counted day
    /// over the next month up to it, and an empty block after it.
    /// </summary>
    private static void Header(IXLWorksheet sheet, DateOnly start, DateOnly counted, int countedColumn, int lastDay)
    {
        var dateStyle = sheet.Cell(DateRow, FirstDay).Style;
        var restStyle = sheet.Cell(DateRow, lastDay).Style;
        foreach (var merged in sheet.MergedRanges.Where(m => m.RangeAddress.FirstAddress.RowNumber == DateRow &&
                     m.RangeAddress.FirstAddress.ColumnNumber >= FirstDay && m.RangeAddress.LastAddress.ColumnNumber <= lastDay).ToList())
            merged.Unmerge();
        sheet.Range(DateRow, FirstDay, DateRow + 1, lastDay).Clear(XLClearOptions.Contents);
        var monthStart = FirstDay + (start.AddDays(1 - start.Day).AddMonths(1).DayNumber - start.DayNumber);
        Block(sheet, FirstDay, monthStart - 1, dateStyle).Value = start.ToDateTime(TimeOnly.MinValue);
        Block(sheet, monthStart, countedColumn, dateStyle).Value = counted.ToDateTime(TimeOnly.MinValue);
        if (countedColumn < lastDay) Block(sheet, countedColumn + 1, lastDay, restStyle);
    }

    private static IXLCell Block(IXLWorksheet sheet, int from, int to, IXLStyle style)
    {
        var range = sheet.Range(DateRow, from, DateRow + 1, to);
        range.Style = style;
        range.Merge();
        return range.FirstCell();
    }

    private static XLWorkbook Open()
    {
        var stream = typeof(TimesheetTemplate).Assembly.GetManifestResourceStream("Timesheet.blank-timesheet.xlsx")
            ?? throw new InvalidOperationException("The blank timesheet is missing from the build.");
        return new XLWorkbook(stream);
    }

    // Each row's fill in one column, read before any columns move.
    private static Dictionary<int, XLColor> Fills(IXLWorksheet sheet, int column) =>
        Enumerable.Range(WeekdayRow, LastStaff - WeekdayRow + 1)
            .ToDictionary(row => row, row => sheet.Cell(row, column).Style.Fill.BackgroundColor);

    /// <summary>
    /// The allowance columns after the days count from the first day to the
    /// last counted day, on every staff row; Daily Manhours adds up every row.
    /// </summary>
    private static void Formulas(IXLWorksheet sheet, int lastDay, string countedEnd)
    {
        var first = sheet.Column(FirstDay).ColumnLetter();
        for (var column = lastDay + 1; column <= lastDay + 12; column++)
        {
            var pattern = sheet.Cell(FirstStaff, column).FormulaA1;
            if (!pattern.Contains("COUNTIF", StringComparison.Ordinal)) continue;
            for (var row = FirstStaff; row <= LastStaff; row++)
                sheet.Cell(row, column).FormulaA1 = DayRange().Replace(pattern, $"{first}{row}:{countedEnd}{row}");
            var letter = sheet.Column(column).ColumnLetter();
            sheet.Cell(TotalsRow, column).FormulaA1 = $"SUM({letter}{FirstStaff}:{letter}{LastStaff})";
        }
    }

    [GeneratedRegex("[A-Z]+[0-9]+:[A-Z]+[0-9]+")]
    private static partial Regex DayRange();

    private static string Month(DateOnly day) => day.ToString("MMM", CultureInfo.InvariantCulture);
}

using ClosedXML.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>
/// Where things are on the main sheet, found by header text: the header row
/// (Name and Employee Code in the first 20 rows), the columns, the day-number
/// row under it, and the day columns with their dates. Merged header cells
/// count as one column, using the left cell.
/// </summary>
internal sealed record TimesheetLayout(
    IXLWorksheet Sheet, int HeaderRow, int DayRow, int NameColumn, int CodeColumn, int? TitleColumn,
    int? NumberColumn, List<(int Column, int Day)> DayColumns)
{
    private static readonly string[] NameKeys = ["NAME", "НЭР", "FULLNAME"];
    private static readonly string[] CodeKeys = ["EMPLOYEECODE", "АЖИЛТНЫКОД", "EMPLOYEEID"];
    private static readonly string[] TitleKeys = ["JOBTITLE", "АЛБАНТУШААЛ", "POSITION"];

    /// <summary>The first sheet with a header row holding both Name and Employee Code, or null.</summary>
    public static TimesheetLayout? Find(XLWorkbook book, out string? problem)
    {
        problem = null;
        foreach (var sheet in book.Worksheets)
        {
            for (var row = 1; row <= 20; row++)
            {
                var name = Column(sheet, row, NameKeys);
                var code = Column(sheet, row, CodeKeys);
                if (name is null || code is null) continue;
                var title = Column(sheet, row, TitleKeys);
                var number = Column(sheet, row, []);
                var after = Math.Max(name.Value, Math.Max(code.Value, title ?? 0));
                if (DayNumbers(sheet, row, after) is not { } days)
                {
                    problem = $"Sheet {sheet.Name}: we found the Name and Employee Code columns on row {row}, " +
                        "but no row of day numbers (21, 22 … 1, 2 …) under it.";
                    return null;
                }
                return new TimesheetLayout(sheet, row, days.Row, name.Value, code.Value, title, number, days.Columns);
            }
        }
        return null;
    }

    // The column whose header text, or a part of it between slashes, is one of the keys; "№" for no keys.
    private static int? Column(IXLWorksheet sheet, int row, string[] keys)
    {
        var last = sheet.Row(row).LastCellUsed()?.Address.ColumnNumber ?? 0;
        for (var column = 1; column <= last; column++)
        {
            var text = TimesheetText.Text(sheet.Cell(row, column));
            if (text == "") continue;
            if (keys.Length == 0 ? text is "№" or "No" or "No." : TimesheetText.Keys(text).Any(keys.Contains))
                return column;
        }
        return null;
    }

    /// <summary>
    /// The day-number row: within six rows under the header, the longest run of
    /// side-by-side cells holding 1–31 (at least seven), right of the person columns.
    /// </summary>
    private static (int Row, List<(int Column, int Day)> Columns)? DayNumbers(IXLWorksheet sheet, int header, int after)
    {
        (int Row, List<(int, int)> Columns)? best = null;
        for (var row = header + 1; row <= header + 6; row++)
        {
            var last = sheet.Row(row).LastCellUsed()?.Address.ColumnNumber ?? 0;
            var run = new List<(int, int)>();
            for (var column = after + 1; column <= last + 1; column++)
            {
                var day = column <= last ? TimesheetText.DayNumber(sheet.Cell(row, column)) : null;
                if (day is { } d)
                {
                    run.Add((column, d));
                    continue;
                }
                if (run.Count >= 7 && run.Count > (best?.Columns.Count ?? 0)) best = (row, run);
                run = [];
            }
        }
        return best;
    }

    /// <summary>The text of a person's cell; for a merged header column, the first filled cell under the merge.</summary>
    public string Text(int row, int column)
    {
        var width = Sheet.Cell(HeaderRow, column).MergedRange()?.ColumnCount() ?? 1;
        for (var c = column; c < column + width; c++)
        {
            var text = TimesheetText.Text(Sheet.Cell(row, c));
            if (text != "") return text;
        }
        return "";
    }

    public string Letter(int column) => Sheet.Column(column).ColumnLetter();
}

using ClosedXML.Excel;

namespace Nomad.Api.Excel;

/// <summary>One day for one person from a schedule workbook; Code "" clears the day.</summary>
public sealed record ScheduleCell(string Sheet, int Row, string RegisterNo, int Day, string Code);

/// <summary>
/// Reads a schedule workbook with one sheet per month. On each month sheet a
/// header row has "Register no." and day columns 1–31; other columns are
/// ignored. Every listed person's month is taken whole: an empty cell clears
/// that day. Sheets not named after a month are skipped and reported.
/// </summary>
public static class ScheduleSheets
{
    public sealed record Result(List<ScheduleCell> Cells, List<string> Problems, List<string> Skipped);

    public static Result Read(XLWorkbook book, int year)
    {
        var result = new Result([], [], []);
        var months = new Dictionary<int, string>();
        foreach (var sheet in book.Worksheets)
        {
            if (ExcelText.Month(sheet.Name) is not { } month)
            {
                result.Skipped.Add(sheet.Name);
                continue;
            }
            if (months.TryGetValue(month, out var other))
            {
                Problem(result, $"Sheets {other} and {sheet.Name} are both month {month}.");
                continue;
            }
            months[month] = sheet.Name;
            ReadMonth(sheet, year, month, result);
        }
        if (months.Count == 0 && result.Problems.Count == 0)
            Problem(result, "No month sheets found. Name each sheet after a month: Jan, January, 1 or 1-р сар.");
        return result;
    }

    /// <summary>One sheet of a workbook, and the month its name looks like (null if none).</summary>
    public sealed record SheetName(string Name, int? Month);

    /// <summary>Every sheet in file order, so the user can pick which one to import.</summary>
    public static List<SheetName> Sheets(XLWorkbook book) =>
        book.Worksheets.Select(s => new SheetName(s.Name, ExcelText.Month(s.Name))).ToList();

    /// <summary>
    /// Reads only the named sheet, as the month the user chose; its name
    /// doesn't have to be a month. Other sheets are ignored.
    /// </summary>
    public static Result ReadSheet(XLWorkbook book, string name, int year, int month)
    {
        var result = new Result([], [], []);
        if (!book.TryGetWorksheet(name, out var sheet))
            Problem(result, $"The file has no sheet called {name}.");
        else
            ReadMonth(sheet, year, month, result);
        return result;
    }

    private static void ReadMonth(IXLWorksheet sheet, int year, int month, Result result)
    {
        var used = sheet.RangeUsed();
        if (used is null) return;
        // The header row is the first of the top rows that has a "Register no." cell.
        var header = used.Rows().Take(10).FirstOrDefault(r =>
            r.Cells().Any(c => ExcelText.Normalize(ExcelText.Text(c)) is "REGISTERNO" or "REGISTER"));
        if (header is null)
        {
            Problem(result, $"Sheet {sheet.Name}: add a \"Register no.\" column and day columns 1–31.");
            return;
        }
        var register = header.Cells().First(c => ExcelText.Normalize(ExcelText.Text(c)) is "REGISTERNO" or "REGISTER")
            .Address.ColumnNumber;
        var days = header.Cells()
            .Select(c => (Column: c.Address.ColumnNumber, Day: int.TryParse(ExcelText.Text(c), out var d) ? d : 0))
            .Where(c => c.Day is >= 1 and <= 31)
            .ToList();
        if (days.Count == 0)
        {
            Problem(result, $"Sheet {sheet.Name}: add day columns 1–31 next to \"Register no.\".");
            return;
        }

        var length = DateTime.DaysInMonth(year, month);
        var first = new DateTime(year, month, 1).DayOfYear - 1;
        var seen = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var line in used.RowsUsed().Where(r => r.RowNumber() > header.RowNumber()))
        {
            var at = line.RowNumber();
            var who = ExcelText.Text(sheet.Cell(at, register)).ToUpperInvariant();
            var codes = days.Select(d => (d.Day, Code: ExcelText.Text(sheet.Cell(at, d.Column)))).ToList();
            if (who == "" && codes.All(c => c.Code == "")) continue;
            var where = $"Sheet {sheet.Name}, row {at}";
            if (who == "")
            {
                Problem(result, $"{where}: enter a register number.");
                continue;
            }
            if (seen.TryGetValue(who, out var row))
            {
                Problem(result, $"{where}: {who} is also on row {row}.");
                continue;
            }
            seen[who] = at;
            foreach (var (day, code) in codes)
            {
                if (day > length)
                {
                    if (code != "") Problem(result, $"{where}: {sheet.Name} has no day {day}.");
                    continue;
                }
                result.Cells.Add(new ScheduleCell(sheet.Name, at, who, first + day - 1, code));
            }
        }
    }

    private static void Problem(Result result, string problem)
    {
        if (result.Problems.Count < ExcelText.MaxProblems) result.Problems.Add(problem);
    }
}

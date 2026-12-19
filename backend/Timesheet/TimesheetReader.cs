using System.Globalization;
using System.Text.RegularExpressions;
using ClosedXML.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>
/// Reads one department timesheet workbook: the main sheet and its dates
/// (TimesheetLayout), the staff rows (TimesheetRows) and the code legend
/// (CodeLegend). Nothing here asks the database; TimesheetCheck does that.
/// </summary>
public static partial class TimesheetReader
{
    public const string NotATimesheet =
        "This doesn't look like a timesheet. We couldn't find the Name and Employee Code columns.";

    public const string NoStaff = "No staff rows found below the day numbers.";

    public static TimesheetFile Read(XLWorkbook book, string fileName, IReadOnlyList<AllowanceRule> rules)
    {
        var problems = new List<TimesheetProblem>();
        var layout = TimesheetLayout.Find(book, out var missing);
        if (layout is null)
        {
            problems.Add(new(TimesheetProblem.Error, missing ?? NotATimesheet));
            return new TimesheetFile(fileName, "", default, default, default, [], [], null, DepartmentFrom(fileName), problems);
        }

        var sheet = layout.Sheet.Name;
        var dates = Dates(layout, fileName, problems);
        var counted = CountedLast(layout, dates);
        var days = layout.DayColumns.Select((d, i) =>
        {
            var weekend = dates[i].DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;
            return new TimesheetDay(TimesheetText.Iso(dates[i]), TimesheetText.Letters(dates[i]), layout.Letter(d.Column),
                weekend, dates[i] <= counted);
        }).ToList();
        if (!problems.Any(p => p.Level == TimesheetProblem.Error)) Weekdays(layout, dates, problems);
        FileNamePeriod(fileName, dates[0], dates[^1], sheet, problems);

        var rows = TimesheetRows.Read(layout, rules);
        if (rows.Count == 0) problems.Add(new(TimesheetProblem.Error, NoStaff, sheet, layout.DayRow + 1));
        return new TimesheetFile(fileName, sheet, dates[0], dates[^1], counted, days, rows,
            CodeLegend.Read(book, layout.Sheet), DepartmentFrom(fileName), problems, layout.Letter(layout.CodeColumn));
    }

    /// <summary>
    /// A date for every day column: the first date in the header row (or the
    /// file name's start) for the first column, then one day on per column. A
    /// day number that doesn't follow on is an error.
    /// </summary>
    private static List<DateOnly> Dates(TimesheetLayout layout, string fileName, List<TimesheetProblem> problems)
    {
        var columns = layout.DayColumns;
        var sheet = layout.Sheet.Name;
        var start = columns.Select(c => TimesheetText.Date(layout.Sheet.Cell(layout.HeaderRow, c.Column)))
            .FirstOrDefault(d => d is not null);
        if (start is null && PeriodFrom(fileName) is { } period && period.First.Day == columns[0].Day) start = period.First;
        if (start is null)
        {
            problems.Add(new(TimesheetProblem.Error,
                $"Put the first day's date in the header row above the day numbers (cell {layout.Letter(columns[0].Column)}{layout.HeaderRow}).",
                sheet, layout.HeaderRow, layout.Letter(columns[0].Column)));
            start = new DateOnly(2000, 1, columns[0].Day);
        }
        else if (start.Value.Day != columns[0].Day)
        {
            problems.Add(new(TimesheetProblem.Error,
                $"The first date is {TimesheetText.Show(start.Value)}, but the first day number is {columns[0].Day}.",
                sheet, layout.DayRow, layout.Letter(columns[0].Column), TimesheetText.Iso(start.Value)));
        }

        var dates = new List<DateOnly> { start.Value };
        for (var i = 1; i < columns.Count; i++)
        {
            var next = dates[^1].AddDays(1);
            if (next.Day != columns[i].Day && !problems.Any(p => p.Level == TimesheetProblem.Error))
                problems.Add(new(TimesheetProblem.Error,
                    $"Column {layout.Letter(columns[i].Column)}: day {columns[i].Day} doesn't follow day {dates[^1].Day}. " +
                    $"Expected {next.Day} ({TimesheetText.Show(next)}).",
                    sheet, layout.DayRow, layout.Letter(columns[i].Column), TimesheetText.Iso(next),
                    columns[i].Day.ToString(CultureInfo.InvariantCulture)));
            dates.Add(next);
        }
        return dates;
    }

    /// <summary>
    /// The last day the allowance columns count: a later date in the header
    /// row inside the period (20 Dec in the example), else a month from the start less a day.
    /// </summary>
    private static DateOnly CountedLast(TimesheetLayout layout, List<DateOnly> dates)
    {
        var later = layout.DayColumns.Skip(1)
            .Select(c => TimesheetText.Date(layout.Sheet.Cell(layout.HeaderRow, c.Column)))
            .FirstOrDefault(d => d > dates[0] && d <= dates[^1]);
        var month = dates[0].AddMonths(1).AddDays(-1);
        return later ?? (month < dates[^1] ? month : dates[^1]);
    }

    // The weekday row is the row above the day numbers; letters that aren't a weekday are ignored.
    private static void Weekdays(TimesheetLayout layout, List<DateOnly> dates, List<TimesheetProblem> problems)
    {
        var row = layout.DayRow - 1;
        if (row <= layout.HeaderRow) return;
        for (var i = 0; i < dates.Count; i++)
        {
            var column = layout.DayColumns[i].Column;
            var text = TimesheetText.Text(layout.Sheet.Cell(row, column));
            if (TimesheetText.Weekday(text) is not { } said || said == dates[i].DayOfWeek) continue;
            var letter = layout.Letter(column);
            problems.Add(new(TimesheetProblem.Error,
                $"Column {letter}: the weekday says {text} but {TimesheetText.Show(dates[i])} is a {dates[i].DayOfWeek}. Check the dates.",
                layout.Sheet.Name, row, letter, TimesheetText.Iso(dates[i]), text));
            return;
        }
    }

    private static void FileNamePeriod(string fileName, DateOnly first, DateOnly last, string sheet, List<TimesheetProblem> problems)
    {
        if (PeriodFrom(fileName) is not { } named || (named.First == first && named.Last == last)) return;
        problems.Add(new(TimesheetProblem.Warning,
            $"The file name says {TimesheetText.Period(named.First, named.Last)}, but the sheet runs {TimesheetText.Period(first, last)}.",
            sheet));
    }

    /// <summary>The period in a file name like 20261121-20261231_GEOS_.xlsx, or null.</summary>
    public static (DateOnly First, DateOnly Last)? PeriodFrom(string fileName)
    {
        var match = PeriodName().Match(Path.GetFileName(fileName));
        if (!match.Success) return null;
        var ok = DateOnly.TryParseExact(match.Groups[1].Value, "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var first)
            & DateOnly.TryParseExact(match.Groups[2].Value, "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var last);
        return ok ? (first, last) : null;
    }

    /// <summary>The department in the file name, after the period: "_GEOS_" or "_GEOS " gives GEOS.</summary>
    public static string? DepartmentFrom(string fileName)
    {
        var match = PeriodName().Match(Path.GetFileNameWithoutExtension(fileName));
        if (!match.Success) return null;
        var rest = match.Groups[3].Value.Split(['_', ' '], StringSplitOptions.RemoveEmptyEntries);
        return rest.Length > 0 ? rest[0] : null;
    }

    [GeneratedRegex(@"^(\d{8})\s*-\s*(\d{8})(.*)$")]
    private static partial Regex PeriodName();
}

using ClosedXML.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>
/// The staff rows under the day numbers, up to the first row with no name or
/// with a footer line ("Daily Manhours", "НЭМЭЛТ ТАЙЛБАР", "Prepared by" …).
/// Checks that need only the file: a missing employee code (skipped) and a
/// code used twice (an error naming both rows).
/// </summary>
internal static class TimesheetRows
{
    private static readonly string[] Footer =
        ["DAILYMANHOURS", "ХҮНЦАГ", "НЭМЭЛТТАЙЛБАР", "COMMENTS", "PREPAREDBY", "БЭЛТГЭСЭН", "CHECKEDBY", "ХЯНАСАН",
         "APPROVEDBY", "БАТАЛСАН"];

    public static List<TimesheetRow> Read(TimesheetLayout layout, IReadOnlyList<AllowanceRule> rules, List<TimesheetProblem> problems)
    {
        var sheet = layout.Sheet;
        var totals = TotalColumns(layout, rules);
        var rows = new List<TimesheetRow>();
        var seen = new Dictionary<string, TimesheetRow>(StringComparer.Ordinal);
        var last = sheet.LastRowUsed()?.RowNumber() ?? layout.DayRow;
        for (var at = layout.DayRow + 1; at <= last; at++)
        {
            if (IsFooter(sheet, layout, at)) break;
            var name = layout.Text(at, layout.NameColumn);
            if (name == "")
            {
                // Blank rows between the day numbers and the first person are skipped; after that a blank name ends the list.
                if (rows.Count == 0) continue;
                break;
            }
            var code = layout.Text(at, layout.CodeColumn).ToUpperInvariant().Replace(" ", "", StringComparison.Ordinal);
            var (given, surname, check) = TimesheetNames.Split(name);
            var row = new TimesheetRow(at, code, name, given, surname, check,
                layout.TitleColumn is { } t ? layout.Text(at, t) : "",
                layout.DayColumns.Select(d => TimesheetText.Code(TimesheetText.Text(sheet.Cell(at, d.Column)))).ToArray(),
                totals.Select(c => c is { } column ? Number(sheet.Cell(at, column)) : null).ToArray());
            rows.Add(row);

            var who = $"Row {at} ({name})";
            if (code == "")
                problems.Add(new(TimesheetProblem.Warning, $"{who}: no employee code, so this person is not imported.",
                    sheet.Name, at, layout.Letter(layout.CodeColumn)));
            else if (seen.TryGetValue(code, out var first))
                problems.Add(new(TimesheetProblem.Error, $"{who}: employee code {code} is also used on row {first.Row}.",
                    sheet.Name, at, layout.Letter(layout.CodeColumn), Value: code, OtherRow: first.Row));
            else
                seen[code] = row;
        }
        return rows;
    }

    private static bool IsFooter(IXLWorksheet sheet, TimesheetLayout layout, int row)
    {
        int[] columns = [1, layout.NumberColumn ?? 1, layout.NameColumn];
        return columns.Distinct().Any(c => TimesheetText.Keys(TimesheetText.Text(sheet.Cell(row, c)))
            .Any(key => Footer.Any(f => key.StartsWith(f, StringComparison.Ordinal))));
    }

    // For each rule, the column after the day columns whose header matches it, or null.
    private static int?[] TotalColumns(TimesheetLayout layout, IReadOnlyList<AllowanceRule> rules)
    {
        var start = layout.DayColumns[^1].Column + 1;
        var last = layout.Sheet.Row(layout.HeaderRow).LastCellUsed()?.Address.ColumnNumber ?? 0;
        var taken = new HashSet<int>();
        return rules.Select(rule =>
        {
            for (var column = start; column <= last; column++)
                if (!taken.Contains(column) && rule.Matches(TimesheetText.Text(layout.Sheet.Cell(layout.HeaderRow, column))))
                {
                    taken.Add(column);
                    return (int?)column;
                }
            return null;
        }).ToArray();
    }

    // The value the file shows: a formula's last calculated value, never recalculated here.
    private static int? Number(IXLCell cell)
    {
        var value = cell.HasFormula ? cell.CachedValue : cell.Value;
        return value.IsNumber ? (int)Math.Round(value.GetNumber()) : null;
    }
}

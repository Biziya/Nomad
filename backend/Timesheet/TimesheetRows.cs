using ClosedXML.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>
/// The staff rows under the day numbers, up to the first row with no name or
/// with a footer line ("Daily Manhours", "НЭМЭЛТ ТАЙЛБАР", "Prepared by" …).
/// Rows are taken as written; TimesheetCheck checks them, after any edits.
/// </summary>
internal static class TimesheetRows
{
    private static readonly string[] Footer =
        ["DAILYMANHOURS", "ХҮНЦАГ", "НЭМЭЛТТАЙЛБАР", "COMMENTS", "PREPAREDBY", "БЭЛТГЭСЭН", "CHECKEDBY", "ХЯНАСАН",
         "APPROVEDBY", "БАТАЛСАН"];

    public static List<TimesheetRow> Read(TimesheetLayout layout, IReadOnlyList<AllowanceRule> rules)
    {
        var sheet = layout.Sheet;
        var totals = TotalColumns(layout, rules);
        var rows = new List<TimesheetRow>();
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
            var code = TimesheetEdits.Code(layout.Text(at, layout.CodeColumn));
            var (given, surname) = TimesheetNames.Split(name);
            var number = layout.NumberColumn is { } n ? layout.Text(at, n) : "";
            rows.Add(new TimesheetRow(at, number, code, name, given, surname,
                layout.TitleColumn is { } t ? layout.Text(at, t) : "",
                layout.DayColumns.Select(d => TimesheetText.Code(TimesheetText.Text(sheet.Cell(at, d.Column)))).ToArray(),
                totals.Select(c => c is { } column ? Number(sheet.Cell(at, column)) : null).ToArray()));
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

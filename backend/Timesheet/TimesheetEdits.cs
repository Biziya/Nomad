namespace Nomad.Api.Timesheet;

/// <summary>
/// Puts the user's preview edits over the rows read from the file, cleaned
/// the same way as file values. The file itself is never changed; the
/// preview and the save both check the edited rows.
/// </summary>
public static class TimesheetEdits
{
    /// <summary>An employee code as stored: upper case, no spaces.</summary>
    public static string Code(string text) =>
        TimesheetText.Clean(text).ToUpperInvariant().Replace(" ", "", StringComparison.Ordinal);

    public static TimesheetFile Apply(TimesheetFile file, IReadOnlyDictionary<int, RowEdit>? edits)
    {
        if (edits is null || edits.Count == 0) return file;
        var columns = file.Days.Select((d, i) => (d.Column, i)).ToDictionary(c => c.Column, c => c.i, StringComparer.OrdinalIgnoreCase);
        var rows = file.Rows.Select(row =>
        {
            if (!edits.TryGetValue(row.Row, out var edit)) return row;
            var codes = (string[])row.Codes.Clone();
            foreach (var (column, value) in edit.Days ?? [])
                if (columns.TryGetValue(column, out var i)) codes[i] = TimesheetText.Code(value ?? "");
            var name = edit.Name is { } n ? TimesheetText.Clean(n) : row.FullName;
            var (given, surname) = edit.Name is null ? (row.GivenName, row.Surname) : TimesheetNames.Split(name);
            return row with
            {
                EmployeeCode = edit.EmployeeCode is { } c ? Code(c) : row.EmployeeCode,
                FullName = name,
                GivenName = given,
                Surname = surname,
                JobTitle = edit.JobTitle is { } t ? TimesheetText.Clean(t) : row.JobTitle,
                Codes = codes,
            };
        }).ToList();
        return file with { Rows = rows };
    }
}

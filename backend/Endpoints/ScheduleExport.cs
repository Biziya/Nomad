using System.Globalization;
using ClosedXML.Excel;

namespace Nomad.Api.Endpoints;

public sealed record ScheduleRow(string Id, string Department, string Team, string JobTitle,
    string Name, string WorkerId, string Phone, string[] Days);

/// <summary>The visible month in screen order. Export never writes the pending edits.</summary>
public sealed record ScheduleExport(int Year, int Month, ScheduleRow[] Rows, Dictionary<string, string>? Colors = null)
{
    public string? Problem()
    {
        if (Year is < 2000 or > 2100 || Month is < 1 or > 12) return "Choose a valid month.";
        int count = DateTime.DaysInMonth(Year, Month);
        if (Rows is not { Length: > 0 }) return "Choose at least one worker to export.";
        if (Rows.Length > XLHelper.MaxRowNumber - 3) return "There are too many rows for one Excel sheet.";
        if (Rows.Any(r => r?.Days is null || r.Days.Length != count || r.Days.Any(c => c is null || c.Length > 32767)
            || string.IsNullOrWhiteSpace(r.Id) || new[] { r.Department, r.Team, r.JobTitle, r.Name, r.WorkerId, r.Phone }
                .Any(value => value is null || value.Length > 32767)))
            return "Check that each worker has a full month of cells and valid details.";
        if (Colors?.Values.Any(c => c is not { Length: 7 } || c[0] != '#' || !c.Skip(1).All(char.IsAsciiHexDigit)) == true)
            return "A shift colour is invalid.";
        return null;
    }

    public byte[] Build(Dictionary<string, string> colors)
    {
        foreach (var (code, color) in Colors ?? []) colors[code] = color;
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("Schedule");
        var first = new DateTime(Year, Month, 1);
        var count = DateTime.DaysInMonth(Year, Month);
        var last = count + 6;
        string[] headers = ["Department", "Team", "Job title", "Employee name", "Worker ID", "Phone"];
        for (var col = 1; col <= 6; col++)
        {
            sheet.Range(1, col, 3, col).Merge();
            sheet.Cell(1, col).Value = headers[col - 1];
        }
        sheet.Range(1, 7, 1, last).Merge();
        sheet.Cell(1, 7).Value = first.ToString("MMMM yyyy", CultureInfo.InvariantCulture);
        var header = sheet.Range(1, 1, 3, last);
        header.Style.Font.Bold = true;
        header.Style.Fill.BackgroundColor = XLColor.FromHtml("#E3F3E9");
        var area = sheet.Range(1, 1, Rows.Length + 3, last);
        area.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        area.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        area.Style.Border.InsideBorder = XLBorderStyleValues.Thin;
        area.Style.Border.InsideBorderColor = XLColor.FromHtml("#D6DFE9");
        for (int day = 1; day <= count; day++)
        {
            var date = first.AddDays(day - 1);
            int col = day + 6;
            sheet.Cell(2, col).Value = date.ToString("ddd", CultureInfo.InvariantCulture)[..2];
            sheet.Cell(3, col).Value = day;
            if (date.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday)
                sheet.Range(2, col, Rows.Length + 3, col).Style.Fill.BackgroundColor = XLColor.FromHtml("#E9EDF1");
        }

        var department = 0;
        var team = 0;
        for (int i = 0; i < Rows.Length; i++)
        {
            var row = Rows[i];
            int y = i + 4;
            if (department == i) sheet.Cell(y, 1).Value = row.Department;
            if (team == i) sheet.Cell(y, 2).Value = row.Team;
            var endDepartment = i == Rows.Length - 1 || Rows[i + 1].Department != row.Department;
            if (endDepartment || Rows[i + 1].Team != row.Team)
            {
                if (team < i) sheet.Range(team + 4, 2, y, 2).Merge();
                team = i + 1;
            }
            if (endDepartment)
            {
                if (department < i) sheet.Range(department + 4, 1, y, 1).Merge();
                department = i + 1;
            }
            sheet.Cell(y, 3).Value = row.JobTitle;
            sheet.Cell(y, 4).Value = row.Name;
            sheet.Cell(y, 5).Value = row.WorkerId;
            sheet.Cell(y, 6).Value = row.Phone;
            for (int j = 0; j < count; j++)
            {
                var code = row.Days[j];
                if (code.Length == 0) continue;
                var cell = sheet.Cell(y, j + 7);
                cell.Value = code;
                if (colors.TryGetValue(code, out var color))
                    cell.Style.Fill.BackgroundColor = XLColor.FromHtml(color);
            }
        }
        // Excel widths use character units. Keep the six frozen columns compact.
        double[] widths = [6, 9, 12, 20, 14, 11];
        for (int i = 0; i < widths.Length; i++) sheet.Column(i + 1).Width = widths[i];
        sheet.Range(1, 1, 3, 1).Style.Alignment.TextRotation = 90;
        var groups = sheet.Range(4, 1, Rows.Length + 3, 2);
        groups.Style.Alignment.TextRotation = 90;
        groups.Style.Alignment.Vertical = XLAlignmentVerticalValues.Top;
        groups.Style.Alignment.ShrinkToFit = true;
        sheet.Range(4, 3, Rows.Length + 3, 3).Style.Alignment.WrapText = true;
        sheet.Columns(7, last).AdjustToContents(2, Rows.Length + 3, 5, 24);
        sheet.SheetView.Freeze(3, 6);
        using var stream = new MemoryStream();
        book.SaveAs(stream);
        return stream.ToArray();
    }
}

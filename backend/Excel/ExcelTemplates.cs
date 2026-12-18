using System.Globalization;
using ClosedXML.Excel;
using Nomad.Api.Data;

namespace Nomad.Api.Excel;

/// <summary>Empty workbooks in the layout the readers expect.</summary>
public static class ExcelTemplates
{
    public static readonly string[] RosterHeaders =
        ["Department", "Surname", "Given name", "Register no.", "Work phone", "Team", "Roster", "Cycle start"];

    public static byte[] Roster(Roster current)
    {
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("Roster");
        Header(sheet, RosterHeaders);
        var departments = current.Departments.ToDictionary(d => d.Id, d => d.Name);
        var teams = current.Teams.ToDictionary(t => t.Id);
        var row = 2;
        foreach (var e in current.Employees)
        {
            var team = teams[e.TeamId];
            // Cycle start as text "2027-01-16", which reads back the same in any locale.
            Text(sheet, row++, departments[team.DepartmentId], e.Surname, e.GivenName, e.RegisterNo, e.WorkPhone ?? "",
                team.Name, e.Roster ?? "", e.CycleStart ?? "");
        }
        sheet.Columns().AdjustToContents();
        return Save(book);
    }

    /// <summary>
    /// Month sheets listing the current people (all twelve, or only the one
    /// asked for); fill in codes, leave a day empty to clear it.
    /// </summary>
    public static byte[] Schedule(Roster current, int year, int? only = null)
    {
        using var book = new XLWorkbook();
        for (var month = 1; month <= 12; month++)
        {
            if (only is { } wanted && wanted != month) continue;
            var name = new DateTime(year, month, 1).ToString("MMM", CultureInfo.InvariantCulture);
            var sheet = book.AddWorksheet(name);
            var length = DateTime.DaysInMonth(year, month);
            Header(sheet, ["Register no.", "Name", .. Enumerable.Range(1, length).Select(d => d.ToString(CultureInfo.InvariantCulture))]);
            var row = 2;
            foreach (var e in current.Employees)
                Text(sheet, row++, e.RegisterNo, e.Surname + " " + e.GivenName);
            sheet.Column(1).Width = 14;
            sheet.Column(2).Width = 22;
            sheet.Columns(3, length + 2).Width = 5;
            sheet.SheetView.FreezeColumns(2);
        }
        return Save(book);
    }

    private static void Header(IXLWorksheet sheet, string[] headers)
    {
        for (var i = 0; i < headers.Length; i++) sheet.Cell(1, i + 1).Value = headers[i];
        sheet.Row(1).Style.Font.Bold = true;
        sheet.SheetView.FreezeRows(1);
    }

    // Written as text so register numbers and phones keep leading zeros.
    private static void Text(IXLWorksheet sheet, int row, params string[] values)
    {
        for (var i = 0; i < values.Length; i++)
        {
            var cell = sheet.Cell(row, i + 1);
            cell.Style.NumberFormat.Format = "@";
            cell.Value = values[i];
        }
    }

    private static byte[] Save(XLWorkbook book)
    {
        using var stream = new MemoryStream();
        book.SaveAs(stream);
        return stream.ToArray();
    }
}

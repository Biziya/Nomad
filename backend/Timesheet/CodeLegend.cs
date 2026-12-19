using ClosedXML.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>
/// Reads the code legend sheet ("Тайлбар"): a header row with "Code", the
/// Mongolian meaning in the next column and the English description under
/// "Description" (or "Decription", as the department files spell it).
/// </summary>
public static class CodeLegend
{
    private const string SheetName = "ТАЙЛБАР";

    /// <summary>The legend codes in file order, or null when the workbook has no legend sheet.</summary>
    public static List<LegendCode>? Read(XLWorkbook book, IXLWorksheet main)
    {
        foreach (var sheet in book.Worksheets.Where(s => s != main))
        {
            var header = FindHeader(sheet);
            if (header is null && TimesheetText.Key(sheet.Name) != SheetName) continue;
            if (header is not { } h) return [];
            return ReadRows(sheet, h.Row, h.Code, h.English);
        }
        return null;
    }

    private static (int Row, int Code, int? English)? FindHeader(IXLWorksheet sheet)
    {
        var used = sheet.RangeUsed();
        if (used is null) return null;
        foreach (var row in used.Rows().Take(15))
        {
            var code = row.Cells().FirstOrDefault(c => TimesheetText.Key(TimesheetText.Text(c)) is "CODE" or "КОД");
            if (code is null) continue;
            var english = row.Cells().FirstOrDefault(c =>
                TimesheetText.Key(TimesheetText.Text(c)) is "DESCRIPTION" or "DECRIPTION" or "ENGLISH");
            return (row.RowNumber(), code.Address.ColumnNumber, english?.Address.ColumnNumber);
        }
        return null;
    }

    private static List<LegendCode> ReadRows(IXLWorksheet sheet, int headerRow, int codeColumn, int? englishColumn)
    {
        var codes = new List<LegendCode>();
        var last = sheet.LastRowUsed()?.RowNumber() ?? headerRow;
        for (var row = headerRow + 1; row <= last; row++)
        {
            var code = TimesheetText.Code(TimesheetText.Text(sheet.Cell(row, codeColumn)));
            if (code == "") continue;
            if (codes.Any(c => c.Code == code)) continue;
            var mn = TimesheetText.Text(sheet.Cell(row, codeColumn + 1));
            var en = englishColumn is { } e ? TimesheetText.Text(sheet.Cell(row, e)) : "";
            codes.Add(new LegendCode(code, mn, en));
        }
        return codes;
    }
}

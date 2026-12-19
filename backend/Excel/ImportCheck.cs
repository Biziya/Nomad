using ClosedXML.Excel;
using Nomad.Api.Timesheet;

namespace Nomad.Api.Excel;

/// <summary>Opens an uploaded workbook, or says in plain words why it can't.</summary>
public static class ImportCheck
{
    /// <summary>Null and the open workbook for a readable .xlsx under 5 MB; else the reason, and no workbook.</summary>
    public static string? Open(IFormFile? file, out XLWorkbook? book)
    {
        book = null;
        if (file is null || file.Length == 0) return "Choose the timesheet (.xlsx) to upload.";
        if (!file.FileName.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase))
            return "This doesn't look like a timesheet. Upload the department's Excel timesheet (.xlsx).";
        if (file.Length > ExcelText.MaxBytes) return "The file is larger than 5 MB.";
        try
        {
            using var stream = file.OpenReadStream();
            book = new XLWorkbook(stream);
            return null;
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            return TimesheetReader.NotATimesheet + " The file can't be read as an Excel workbook.";
        }
    }
}

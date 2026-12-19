using ClosedXML.Excel;

namespace Nomad.Api.Excel;

/// <summary>Small helpers shared by the Excel readers.</summary>
public static class ExcelText
{
    public const long MaxBytes = 5 * 1024 * 1024;

    /// <summary>The cell as the person sees it, so "0099" stays "0099".</summary>
    public static string Text(IXLCell cell) => cell.GetFormattedString().Trim();
}

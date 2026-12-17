using System.Text.RegularExpressions;
using ClosedXML.Excel;

namespace Nomad.Api.Excel;

/// <summary>Small helpers shared by the Excel readers.</summary>
public static partial class ExcelText
{
    public const int MaxProblems = 20;
    public const long MaxBytes = 5 * 1024 * 1024;

    /// <summary>"Register no." and "REGISTER_NO" both become "REGISTERNO".</summary>
    public static string Normalize(string text) => Separators().Replace(text.ToUpperInvariant(), "");

    /// <summary>The cell as the person sees it, so "0099" stays "0099".</summary>
    public static string Text(IXLCell cell) => cell.GetFormattedString().Trim();

    private static readonly string[] Months =
        ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

    /// <summary>
    /// The month (1–12) a sheet is named after: "Jan", "January", "1",
    /// "01" or "1-р сар". Null for any other name.
    /// </summary>
    public static int? Month(string sheetName)
    {
        var name = sheetName.Trim().ToUpperInvariant();
        var number = MonthNumber().Match(name);
        if (number.Success && int.Parse(number.Groups[1].Value) is >= 1 and <= 12 and var n) return n;
        for (var i = 0; i < Months.Length; i++)
            if (name.Length >= 3 && Months[i] == name[..3] && FullMonth(i).StartsWith(name, StringComparison.Ordinal))
                return i + 1;
        return null;
    }

    private static string FullMonth(int index) =>
        new DateTime(2000, index + 1, 1).ToString("MMMM", System.Globalization.CultureInfo.InvariantCulture).ToUpperInvariant();

    [GeneratedRegex(@"[\s._\-]")]
    private static partial Regex Separators();

    // "1", "01", "1-р сар", "1 сар", "1 САР"
    [GeneratedRegex(@"^0?(\d{1,2})(\s*-?\s*(Р\s*)?САР)?$")]
    private static partial Regex MonthNumber();
}

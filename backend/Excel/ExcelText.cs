using System.Globalization;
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

    /// <summary>
    /// "2027-01-16" from an Excel date cell or text like 2027-01-16,
    /// 2027.01.16 or 2027/01/16; "" for an empty cell; null if unreadable.
    /// </summary>
    public static string? Date(IXLCell cell)
    {
        if (cell.DataType == XLDataType.DateTime) return cell.GetDateTime().ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var text = Text(cell);
        if (text == "") return "";
        return DateOnly.TryParseExact(text, ["yyyy-MM-dd", "yyyy.MM.dd", "yyyy/MM/dd"],
            CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)
            ? day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
            : null;
    }

    /// <summary>"14/14", "14-14" or "1414" become "14/14"; "5/4" likewise; "" stays ""; others null.</summary>
    public static string? Roster(string text) => Normalize(text.Replace("/", "")) switch
    {
        "" => "",
        "1414" => "14/14",
        "54" => "5/4",
        _ => null,
    };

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
        if (number.Success && int.Parse(number.Groups[1].Value, CultureInfo.InvariantCulture) is >= 1 and <= 12 and var n) return n;
        for (var i = 0; i < Months.Length; i++)
            if (name.Length >= 3 && Months[i] == name[..3] && FullMonth(i).StartsWith(name, StringComparison.Ordinal))
                return i + 1;
        return null;
    }

    private static string FullMonth(int index) =>
        new DateTime(2000, index + 1, 1).ToString("MMMM", CultureInfo.InvariantCulture).ToUpperInvariant();

    [GeneratedRegex(@"[\s._\-]")]
    private static partial Regex Separators();

    // "1", "01", "1-р сар", "1 сар", "1 САР"
    [GeneratedRegex(@"^0?(\d{1,2})(\s*-?\s*(Р\s*)?САР)?$")]
    private static partial Regex MonthNumber();
}

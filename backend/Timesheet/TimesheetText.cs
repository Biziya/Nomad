using System.Globalization;
using System.Text;
using ClosedXML.Excel;
using Nomad.Api.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>Cleaning and reading cell text for the timesheet reader.</summary>
public static class TimesheetText
{
    private static readonly CultureInfo En = CultureInfo.InvariantCulture;

    /// <summary>Letters and digits only, upper case: "Employee Code/Ажилтны код" becomes "EMPLOYEECODEАЖИЛТНЫКОД".</summary>
    public static string Key(string text)
    {
        var key = new StringBuilder(text.Length);
        foreach (var c in text.ToUpperInvariant())
            if (char.IsLetterOrDigit(c)) key.Append(c);
        return key.ToString();
    }

    /// <summary>The whole text and each part between slashes, as keys: "Name/Нэр" gives NAMEНЭР, NAME and НЭР.</summary>
    public static IEnumerable<string> Keys(string text) =>
        text.Split('/').Select(Key).Prepend(Key(text)).Where(k => k != "").Distinct();

    /// <summary>A day code: upper case, no spaces or tabs inside ("s + t" becomes "S+T").</summary>
    public static string Code(string text)
    {
        var code = new StringBuilder(text.Length);
        foreach (var c in text.ToUpperInvariant())
            if (!char.IsWhiteSpace(c)) code.Append(c);
        return code.ToString();
    }

    /// <summary>Trimmed, with runs of spaces and tabs inside made one space.</summary>
    public static string Clean(string text) =>
        string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    public static string Text(IXLCell cell) => Clean(ExcelText.Text(cell));

    /// <summary>The day number 1–31 in a cell, or null.</summary>
    public static int? DayNumber(IXLCell cell)
    {
        if (cell.DataType == XLDataType.Number)
        {
            var value = cell.GetDouble();
            return value is >= 1 and <= 31 && Math.Abs(value - Math.Round(value)) < 1e-9 ? (int)Math.Round(value) : null;
        }
        return int.TryParse(Text(cell), NumberStyles.None, En, out var day) && day is >= 1 and <= 31 ? day : null;
    }

    /// <summary>A date from a date cell, a date serial number, or text like 2026-11-21; else null.</summary>
    public static DateOnly? Date(IXLCell cell)
    {
        if (cell.DataType == XLDataType.DateTime) return DateOnly.FromDateTime(cell.GetDateTime());
        // 30000–80000 covers 1982–2119 as an Excel serial, and is never a day number.
        if (cell.DataType == XLDataType.Number && cell.GetDouble() is >= 30000 and <= 80000 and var serial)
            return DateOnly.FromDateTime(DateTime.FromOADate(Math.Floor(serial)));
        return DateOnly.TryParseExact(Text(cell), ["yyyy-MM-dd", "yyyy.MM.dd", "yyyy/MM/dd", "d.M.yyyy", "d/M/yyyy"],
            En, DateTimeStyles.None, out var day) ? day : null;
    }

    private static readonly Dictionary<string, DayOfWeek> Weekdays = new(StringComparer.Ordinal)
    {
        ["MO"] = DayOfWeek.Monday, ["MON"] = DayOfWeek.Monday, ["MONDAY"] = DayOfWeek.Monday, ["ДА"] = DayOfWeek.Monday,
        ["TU"] = DayOfWeek.Tuesday, ["TUE"] = DayOfWeek.Tuesday, ["TUESDAY"] = DayOfWeek.Tuesday, ["МЯ"] = DayOfWeek.Tuesday,
        ["WE"] = DayOfWeek.Wednesday, ["WED"] = DayOfWeek.Wednesday, ["WEDNESDAY"] = DayOfWeek.Wednesday, ["ЛХ"] = DayOfWeek.Wednesday,
        ["TH"] = DayOfWeek.Thursday, ["THU"] = DayOfWeek.Thursday, ["THURSDAY"] = DayOfWeek.Thursday, ["ПҮ"] = DayOfWeek.Thursday,
        ["FR"] = DayOfWeek.Friday, ["FRI"] = DayOfWeek.Friday, ["FRIDAY"] = DayOfWeek.Friday, ["БА"] = DayOfWeek.Friday,
        ["SA"] = DayOfWeek.Saturday, ["SAT"] = DayOfWeek.Saturday, ["SATURDAY"] = DayOfWeek.Saturday, ["БЯ"] = DayOfWeek.Saturday,
        ["SU"] = DayOfWeek.Sunday, ["SUN"] = DayOfWeek.Sunday, ["SUNDAY"] = DayOfWeek.Sunday, ["НЯ"] = DayOfWeek.Sunday,
    };

    /// <summary>The weekday letters stand for, or null when they aren't weekday letters.</summary>
    public static DayOfWeek? Weekday(string text) => Weekdays.TryGetValue(Key(text), out var day) ? day : null;

    /// <summary>Two letters for a day: SA, SU, MO …</summary>
    public static string Letters(DateOnly day) => day.DayOfWeek.ToString()[..2].ToUpperInvariant();

    /// <summary>"21 Nov 2026".</summary>
    public static string Show(DateOnly day) => day.ToString("d MMM yyyy", En);

    /// <summary>"21 Nov – 31 Dec 2026", or with both years when they differ.</summary>
    public static string Period(DateOnly first, DateOnly last) =>
        (first.Year == last.Year ? first.ToString("d MMM", En) : Show(first)) + " – " + Show(last);

    public static string Iso(DateOnly day) => day.ToString("yyyy-MM-dd", En);
}

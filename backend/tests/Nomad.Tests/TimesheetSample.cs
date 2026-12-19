using ClosedXML.Excel;

namespace Nomad.Tests;

/// <summary>
/// A timesheet in the layout of the department files (20261121-20261231_GEOS .xlsx),
/// with made-up people: title on row 2, a printed legend on rows 3–7, the
/// header on row 8 (Name, merged Job title C:D, merged Employee Code E:F, the
/// start date above the first day), weekday letters on row 10, day numbers
/// on row 11, staff from row 12, then the footer. Day columns run 21 Nov –
/// 31 Dec 2026 (41 days); the allowance columns follow them.
/// </summary>
public static class TimesheetSample
{
    public const string FileName = "20261121-20261231_GEOS_.xlsx";

    // Codes for the first person (AMNS062), by day of the period (0 = 21 Nov),
    // as in the real file: the app's allowance totals are 10, 10, 3, 1, 1, 0.
    public static readonly (int Day, string Code)[] Chief =
    [
        (0, "S"), (1, "S"), (2, "S+T"), (3, "R"), (4, "R"), (6, "R"), (9, "R"), (10, "R"), (11, "R"), (12, "R"),
        (13, "R"), (16, "UB"), (17, "UB"), (18, "UB"), (19, "UB"), (20, "UB"), (23, "UB"), (24, "UB"), (25, "UB"),
        (26, "UB"), (27, "UB"), (30, "AL"), (31, "AL"), (32, "AL"), (33, "AL"), (34, "AL"), (37, "AL"), (39, "AL"),
        (40, "AL"),
    ];

    public sealed record Person(string No, string Name, string Title, string Code, (int Day, string Code)[] Days,
        int[]? FileTotals = null);

    /// <summary>The people of the sample; rows 12 onwards in this order.</summary>
    public static List<Person> People(bool duplicate = true) =>
    [
        new("1", "Munkh-Erdene BATBAATAR", "Chief geologist", "AMNS062", Chief, [10, 10, 3, 1, 1, 0]),
        new("2", "Altan DORJ ", "Geologist", "AMNS146", [(0, "S"), (1, "ub"), (2, "S + T")]),
        new("3", "Bayandulam Narankhuu", "Driller", "AMNS058\t", [(0, "NS"), (1, "D"), (2, "OTH"), (3, "SL")]),
        new("4", "Nurbolat.S", "Driver", "AMNS070", [(5, "XYZ")]),
        new("5", "Ganjiguur AMARSAIKHAN", "Intern", "", [(0, "S")]),
        new("6", "Sarankhuu MUNKHDORJ", "Geologist", duplicate ? "AMNS146" : "AMNS147", [(0, "R")]),
    ];

    /// <summary>
    /// The workbook. shift moves every column right by that many; sheet
    /// names the main sheet; weekdays false leaves the weekday row out.
    /// </summary>
    public static XLWorkbook Book(List<Person>? people = null, int shift = 0, string sheet = "Nov-Dec",
        bool legend = true, string? firstWeekday = null)
    {
        people ??= People();
        var book = new XLWorkbook();
        var s = book.AddWorksheet(sheet);
        int C(int column) => column + shift;
        s.Cell(2, C(1)).Value = "STAFF TIMESHEET/ЦАГИЙН БҮРТГЭЛ";
        s.Cell(3, C(4)).Value = "UB";
        s.Cell(3, C(9)).Value = "Worked days at Ulaanbaatar office";
        s.Cell(8, C(1)).Value = "№";
        s.Cell(8, C(2)).Value = "Name/Нэр";
        s.Cell(8, C(3)).Value = "Job title/Албан тушаал";
        s.Range(8, C(3), 8, C(4)).Merge();
        s.Cell(8, C(5)).Value = "Employee Code/Ажилтны код";
        s.Range(8, C(5), 8, C(6)).Merge();

        var start = new DateTime(2026, 11, 21);
        s.Cell(8, C(7)).Value = start;
        s.Cell(8, C(17)).Value = new DateTime(2026, 12, 20);
        s.Cell(8, C(37)).Value = "12-р сарын 21-ний өдрөөс 31-ний хооронд ээлжийн амралт";
        for (var d = 0; d < 41; d++)
        {
            var day = start.AddDays(d);
            s.Cell(10, C(7 + d)).Value = d == 0 && firstWeekday is not null
                ? firstWeekday : day.DayOfWeek.ToString()[..2].ToUpperInvariant();
            s.Cell(11, C(7 + d)).Value = day.Day;
        }
        string[] allowances =
        [
            "УБ хоолны мөнгө/өдөр   UB meal allowance/day", "Унааны мөнгө/өдөр   Bus allowance/day",
            "Хээрийн нэмэгдэл/өдөр   Site allowance/day", "Аяллын мөнгө/өдөр   Travel allowance/day",
            "Замын хүнсний мөнгө/өдөр - Дорноговь   Travel meal allowance/day - Dornogobi",
            "Замын хүнсний мөнгө/өдөр -бусад аймаг  Travel meal allowance/day-other aimag",
        ];
        for (var a = 0; a < allowances.Length; a++) s.Cell(8, C(48 + a)).Value = allowances[a];
        s.Cell(8, C(54)).Value = "Employee signature/Ажилтны гарын үсэг";

        var row = 12;
        foreach (var p in people)
        {
            s.Cell(row, C(1)).Value = p.No;
            s.Cell(row, C(2)).Value = p.Name;
            s.Cell(row, C(3)).Value = p.Title;
            s.Cell(row, C(5)).Value = p.Code;
            foreach (var (day, code) in p.Days) s.Cell(row, C(7 + day)).Value = code;
            for (var a = 0; a < 6 && p.FileTotals is { } totals; a++) s.Cell(row, C(48 + a)).Value = totals[a];
            row++;
        }
        s.Cell(row, C(1)).Value = "Daily Manhours/Хүн цаг";
        s.Cell(row + 1, C(1)).Value = "НЭМЭЛТ ТАЙЛБАР/COMMENTS:";
        s.Cell(row + 4, C(1)).Value = "Prepared by/Бэлтгэсэн:";
        s.Cell(row + 4, C(2)).Value = "Someone";

        if (legend) Legend(book.AddWorksheet("Тайлбар"));
        book.AddWorksheet("Мэдээлэл").Cell(2, 2).Value = "Travel tariff 72,000 MNT";
        return book;
    }

    public static readonly (string Code, string Mn, string En)[] LegendCodes =
    [
        ("UB", "Улаанбаатарт ажилласан өдрүүд", "Worked days at Ulaanbaatar office"),
        ("UB+T", "Улаанбаатарт ажиллаад орой нь галт тэргээр зорчсон өдрүүд", "Travel by train after work at Ulaanbaatar office"),
        ("S", "Сайт дээр ажилласан өдрүүд", "Worked days at site"),
        ("S+T", "Сайт дээр ажиллаад орой нь галт тэргээр зорчсон өдрүүд", "Travel by train after work at site"),
        ("R", "Нөхөн амарсан өдрүүд", "Recuperation days"),
        ("R+T", "Нөхөн амраад орой нь галт тэргээр зорчсон өдрүүд", "Travel by train at the end of recuperation day"),
        ("AL", "Ээлжийн амралттай байсан өдрүүд", "Annual leave"),
        ("SL", "Өвчтэй байсан өдрүүд", "Sick leave"),
        ("D", "Гэрээс буюу зайнаас ажилласан өдрүүд", "Telework"),
        ("OTH", "Бусад", "Other"),
        ("NS", "Шөнийн ээлжинд ажилласан өдөр ", "Night Shift"),
        ("GEO", "Геологийн ажил", "Geology field day"),
    ];

    private static void Legend(IXLWorksheet s)
    {
        s.Cell(3, 2).Value = "Column1";
        s.Cell(4, 2).Value = "Code";
        s.Cell(4, 3).Value = "Утга";
        s.Cell(4, 5).Value = "Decription";
        var row = 5;
        foreach (var (code, mn, en) in LegendCodes)
        {
            s.Cell(row, 1).Value = row - 4;
            s.Cell(row, 2).Value = code;
            s.Cell(row, 3).Value = mn;
            s.Cell(row, 5).Value = en;
            row++;
        }
    }

    public static MemoryStream Save(XLWorkbook book)
    {
        var stream = new MemoryStream();
        book.SaveAs(stream);
        stream.Position = 0;
        return stream;
    }
}

using System.Globalization;
using ClosedXML.Excel;

namespace Nomad.Api.Timesheet;

/// <summary>
/// A blank timesheet in the department layout: the period runs from start to
/// the end of the next month, allowances count the first month (start to a
/// month on, less a day), and the legend sheet lists the app's codes.
/// </summary>
public static class TimesheetTemplate
{
    private const int HeaderRow = 8, WeekdayRow = 10, DayRow = 11, FirstStaff = 12, StaffRows = 20, FirstDay = 7;

    /// <summary>The period a template starts on by default: the coming 21st.</summary>
    public static DateOnly DefaultStart(DateOnly today) =>
        today.Day <= 21 ? new DateOnly(today.Year, today.Month, 21) : new DateOnly(today.Year, today.Month, 21).AddMonths(1);

    public static byte[] Build(DateOnly start, IReadOnlyList<AllowanceRule> rules, IReadOnlyList<LegendCode> codes)
    {
        var next = start.AddMonths(1);
        var last = new DateOnly(next.Year, next.Month, DateTime.DaysInMonth(next.Year, next.Month));
        var counted = start.AddMonths(1).AddDays(-1);
        var days = last.DayNumber - start.DayNumber + 1;

        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet(Month(start) + "-" + Month(last));
        sheet.Cell(2, 1).Value = "STAFF TIMESHEET/ЦАГИЙН БҮРТГЭЛ";
        sheet.Cell(2, 1).Style.Font.Bold = true;
        sheet.Cell(HeaderRow, 1).Value = "№";
        sheet.Cell(HeaderRow, 2).Value = "Name/Нэр";
        sheet.Cell(HeaderRow, 3).Value = "Job title/Албан тушаал";
        sheet.Range(HeaderRow, 3, HeaderRow, 4).Merge();
        sheet.Cell(HeaderRow, 5).Value = "Employee Code/Ажилтны код";
        sheet.Range(HeaderRow, 5, HeaderRow, 6).Merge();
        Date(sheet.Cell(HeaderRow, FirstDay), start);

        for (var d = 0; d < days; d++)
        {
            var day = start.AddDays(d);
            sheet.Cell(WeekdayRow, FirstDay + d).Value = TimesheetText.Letters(day);
            sheet.Cell(DayRow, FirstDay + d).Value = day.Day;
            // The last counted day goes above the first day of the next month, as in the department files.
            if (day.Day == 1 && d > 0 && sheet.Cell(HeaderRow, FirstDay + d).IsEmpty()) Date(sheet.Cell(HeaderRow, FirstDay + d), counted);
            if (day.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday)
                sheet.Range(WeekdayRow, FirstDay + d, FirstStaff + StaffRows - 1, FirstDay + d).Style.Fill.BackgroundColor = XLColor.FromHtml("#eef1f5");
        }

        var firstTotal = FirstDay + days;
        var countedEnd = sheet.Column(FirstDay + counted.DayNumber - start.DayNumber).ColumnLetter();
        var firstLetter = sheet.Column(FirstDay).ColumnLetter();
        for (var r = 0; r < rules.Count; r++)
        {
            sheet.Cell(HeaderRow, firstTotal + r).Value = rules[r].Name + " allowance/day";
            for (var row = FirstStaff; row < FirstStaff + StaffRows; row++)
                sheet.Cell(row, firstTotal + r).FormulaA1 = string.Join("+", rules[r].Codes.Select(code =>
                    $"COUNTIF({firstLetter}{row}:{countedEnd}{row},\"{code}\")"));
        }
        for (var row = FirstStaff; row < FirstStaff + StaffRows; row++)
            sheet.Cell(row, 1).Value = row - FirstStaff + 1;
        sheet.Cell(FirstStaff + StaffRows, 1).Value = "Daily Manhours/Хүн цаг";
        sheet.Cell(FirstStaff + StaffRows + 1, 1).Value = "НЭМЭЛТ ТАЙЛБАР/COMMENTS:";
        sheet.Cell(FirstStaff + StaffRows + 3, 1).Value = "Prepared by/Бэлтгэсэн:";
        sheet.Row(HeaderRow).Style.Font.Bold = true;
        sheet.Column(2).Width = 28;
        sheet.Column(3).Width = 20;
        sheet.Columns(FirstDay, firstTotal - 1).Width = 6;
        sheet.SheetView.FreezeColumns(6);

        Legend(book.AddWorksheet("Тайлбар"), codes);
        using var stream = new MemoryStream();
        book.SaveAs(stream);
        return stream.ToArray();
    }

    private static string Month(DateOnly day) => day.ToString("MMM", CultureInfo.InvariantCulture);

    private static void Date(IXLCell cell, DateOnly day)
    {
        cell.Value = day.ToDateTime(TimeOnly.MinValue);
        cell.Style.DateFormat.Format = "yyyy-mm-dd";
    }

    private static void Legend(IXLWorksheet sheet, IReadOnlyList<LegendCode> codes)
    {
        sheet.Cell(4, 1).Value = "No";
        sheet.Cell(4, 2).Value = "Code";
        sheet.Cell(4, 3).Value = "Утга";
        sheet.Cell(4, 5).Value = "Description";
        sheet.Row(4).Style.Font.Bold = true;
        for (var i = 0; i < codes.Count; i++)
        {
            sheet.Cell(5 + i, 1).Value = i + 1;
            sheet.Cell(5 + i, 2).Value = codes[i].Code;
            sheet.Cell(5 + i, 3).Value = codes[i].NameMn;
            sheet.Cell(5 + i, 5).Value = codes[i].NameEn;
        }
        sheet.Columns().AdjustToContents();
    }
}

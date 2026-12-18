using ClosedXML.Excel;
using Nomad.Api.Data;

namespace Nomad.Api.Excel;

/// <summary>Checks an uploaded workbook and its rows against the database before anything is shown.</summary>
public static class ImportCheck
{
    /// <summary>A problem for the list the user sees, which stops at ExcelText.MaxProblems.</summary>
    public static void AddProblem(List<string> problems, string problem)
    {
        if (problems.Count < ExcelText.MaxProblems) problems.Add(problem);
    }

    /// <summary>Refuses anything that isn't a readable .xlsx under the size limit; else opens it.</summary>
    public static IResult? Open(IFormFile? file, out XLWorkbook? book)
    {
        book = null;
        if (file is null || file.Length == 0) return Results.Problem(title: "Choose a .xlsx file.", statusCode: 400);
        if (!file.FileName.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase))
            return Results.Problem(title: "Only .xlsx files can be imported. Save the file as Excel Workbook (.xlsx).", statusCode: 400);
        if (file.Length > ExcelText.MaxBytes)
            return Results.Problem(title: "The file is larger than 5 MB.", statusCode: 400);
        try
        {
            using var stream = file.OpenReadStream();
            book = new XLWorkbook(stream);
            return null;
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            return Results.Problem(title: "This file can't be read as an Excel workbook.", statusCode: 400);
        }
    }

    /// <summary>Rows whose register number belongs to a removed person become problems.</summary>
    public static void RemovedPeople(IEnumerable<RosterRow> rows, IReadOnlyList<RemovedEmployee> removed,
        List<string> problems)
    {
        var byRegister = removed.ToDictionary(r => r.RegisterNo, StringComparer.Ordinal);
        foreach (var row in rows)
            if (byRegister.TryGetValue(row.RegisterNo, out var person))
                AddProblem(problems, $"Row {row.Row}: {row.RegisterNo} belongs to removed person " +
                    $"{person.Surname} {person.GivenName}. Restore them first.");
    }

    /// <summary>
    /// The cells to send back: each must name someone on the team and an
    /// existing code (matched without case, answered in its stored case).
    /// The rest become problems, one per missing person per sheet.
    /// </summary>
    public static List<object> ScheduleCells(ScheduleSheets.Result read, HashSet<string> people,
        Dictionary<string, string> codes)
    {
        var cells = new List<object>();
        var missing = new HashSet<string>();
        foreach (var cell in read.Cells)
        {
            var where = $"Sheet {cell.Sheet}, row {cell.Row}";
            if (!people.Contains(cell.RegisterNo))
            {
                if (missing.Add(cell.RegisterNo + cell.Sheet))
                    AddProblem(read.Problems, $"{where}: {cell.RegisterNo} isn't in the team. Add them on the roster first.");
                continue;
            }
            if (cell.Code != "" && !codes.ContainsKey(cell.Code))
            {
                AddProblem(read.Problems, $"{where}: code {cell.Code} doesn't exist.");
                continue;
            }
            cells.Add(new { cell.RegisterNo, cell.Day, Code = cell.Code == "" ? "" : codes[cell.Code] });
        }
        return cells;
    }
}

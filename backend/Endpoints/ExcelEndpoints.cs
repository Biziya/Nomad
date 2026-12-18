using Nomad.Api.Auth;
using Nomad.Api.Data.Repositories;
using Nomad.Api.Excel;

namespace Nomad.Api.Endpoints;

/// <summary>
/// Reads uploaded workbooks and answers with clean rows, or a list of
/// problems. Nothing is written here: the frontend turns the answer into
/// unsaved changes, and POST /api/changes saves them after review.
/// </summary>
public static class ExcelEndpoints
{
    private const string Xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    public static void MapExcelEndpoints(this WebApplication app)
    {
        app.MapPost("/api/import/excel/roster", async (IFormFile? file, HttpContext context, CancellationToken cancel) =>
        {
            if (ImportCheck.Open(file, out var book) is { } refused) return refused;
            using (book)
            {
                var (rows, problems) = RosterSheet.Read(book!);
                if (DatabaseErrors.Get<RosterRepository>(context) is not { } roster) return DatabaseErrors.Unavailable();
                ImportCheck.RemovedPeople(rows, await roster.GetRemovedAsync(cancel), problems);
                return problems.Count > 0 ? Problems(problems) : Results.Ok(new { rows });
            }
        }).DisableAntiforgery().RequireAuthorization(Access.Editors);

        // The sheets of a workbook, so the user can pick the one for their month.
        app.MapPost("/api/import/excel/sheets", (IFormFile? file) =>
        {
            if (ImportCheck.Open(file, out var book) is { } refused) return refused;
            using (book) return Results.Ok(new { sheets = ScheduleSheets.Sheets(book!) });
        }).DisableAntiforgery().RequireAuthorization(Access.Editors);

        // With month and sheet, only that sheet is read, as that month; without, every month sheet.
        app.MapPost("/api/import/excel/schedule", async (int year, int? month, string? sheet, IFormFile? file,
            HttpContext context, CancellationToken cancel) =>
        {
            if (year is < 2000 or > 2100) return Results.Problem(title: "Year must be between 2000 and 2100.", statusCode: 400);
            if (month is not null and (< 1 or > 12)) return Results.Problem(title: "Month must be 1 to 12.", statusCode: 400);
            if ((month is null) != string.IsNullOrEmpty(sheet))
                return Results.Problem(title: "Choose both a month and a sheet, or neither.", statusCode: 400);
            if (ImportCheck.Open(file, out var book) is { } refused) return refused;
            using (book)
            {
                var read = month is { } m
                    ? ScheduleSheets.ReadSheet(book!, sheet!, year, m)
                    : ScheduleSheets.Read(book!, year);
                if (DatabaseErrors.Get<RosterRepository>(context) is not { } roster
                    || DatabaseErrors.Get<CodeRepository>(context) is not { } codeRepository)
                    return DatabaseErrors.Unavailable();
                var people = (await roster.GetAsync(cancel)).Employees.Select(e => e.RegisterNo).ToHashSet(StringComparer.Ordinal);
                var codes = (await codeRepository.ListAsync(cancel))
                    .ToDictionary(c => c.Code, c => c.Code, StringComparer.OrdinalIgnoreCase);
                var cells = ImportCheck.ScheduleCells(read, people, codes);
                return read.Problems.Count > 0 ? Problems(read.Problems) : Results.Ok(new { cells, skipped = read.Skipped });
            }
        }).DisableAntiforgery().RequireAuthorization(Access.Editors);

        app.MapGet("/api/import/excel/template", async (string kind, int? year, int? month, HttpContext context,
            CancellationToken cancel) =>
        {
            if (month is not null and (< 1 or > 12)) return Results.Problem(title: "Month must be 1 to 12.", statusCode: 400);
            if (DatabaseErrors.Get<RosterRepository>(context) is not { } roster) return DatabaseErrors.Unavailable();
            var current = await roster.GetAsync(cancel);
            var y = year ?? DateTime.Today.Year;
            var file = month is { } m ? $"nomad-schedule-{y}-{m:00}.xlsx" : $"nomad-schedule-{y}.xlsx";
            return kind switch
            {
                "roster" => Results.File(ExcelTemplates.Roster(current), Xlsx, "nomad-roster.xlsx"),
                "schedule" => Results.File(ExcelTemplates.Schedule(current, y, month), Xlsx, file),
                _ => Results.Problem(title: "Ask for kind=roster or kind=schedule.", statusCode: 400),
            };
        });
    }

    private static IResult Problems(List<string> problems) => Results.Problem(
        title: "The file has problems, so nothing was imported.", statusCode: 400,
        extensions: new Dictionary<string, object?> { ["problems"] = problems });
}

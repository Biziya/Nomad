using System.Text.Json;
using ClosedXML.Excel;
using Microsoft.Extensions.Options;
using Nomad.Api.Auth;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;
using Nomad.Api.Excel;
using Nomad.Api.Timesheet;
using Npgsql;

namespace Nomad.Api.Endpoints;

/// <summary>
/// The Import page: one department timesheet, previewed, then saved in one
/// transaction. The save reads the uploaded file again rather than trusting
/// the preview; it takes only the department and the user's cell edits besides.
/// </summary>
public static class TimesheetEndpoints
{
    private const string Xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    public static void MapTimesheetEndpoints(this WebApplication app)
    {
        app.MapPost("/api/import/timesheet/preview", async (IFormFile? file, HttpContext context, CancellationToken cancel) =>
        {
            var (read, refused) = Read(file, context);
            if (read is null) return refused!;
            if (read.Rows.Count == 0 && read.HasErrors) return Problems(read.Problems[0].Message, read.Problems);
            if (DatabaseErrors.Get<TimesheetImportRepository>(context) is not { } imports) return DatabaseErrors.Unavailable();
            if (!Edits(context.Request.Form, out var edits)) return BadEdits();
            return Results.Ok(await imports.PreviewAsync(read, null, edits, cancel));
        }).DisableAntiforgery().RequireAuthorization(Access.Editors);

        app.MapPost("/api/import/timesheet", async (IFormFile? file, HttpContext context, CancellationToken cancel) =>
        {
            var (read, refused) = Read(file, context);
            if (read is null) return refused!;
            if (DatabaseErrors.Get<TimesheetImportRepository>(context) is not { } imports) return DatabaseErrors.Unavailable();
            var form = context.Request.Form;
            if (!Edits(form, out var edits)) return BadEdits();
            try
            {
                return Results.Ok(await imports.SaveAsync(read, form["department"].ToString(), edits, context.User.Account(), cancel));
            }
            catch (TimesheetRefusedException e)
            {
                return Problems(e.Message, e.Problems);
            }
            catch (PostgresException e) when (e.SqlState.StartsWith("23", StringComparison.Ordinal))
            {
                return Results.Problem(title: "The database refused the import: " + e.MessageText, statusCode: 400);
            }
        }).DisableAntiforgery().WithRequestTimeout(TimeSpan.FromMinutes(1)).RequireAuthorization(Access.Editors);

        app.MapGet("/api/import/timesheet/last", async (HttpContext context, CancellationToken cancel) =>
            DatabaseErrors.Get<TimesheetImportRepository>(context) is not { } imports
                ? DatabaseErrors.Unavailable()
                : Results.Ok(new { last = await imports.LastAsync(cancel) }))
            .RequireAuthorization(Access.Editors);

        app.MapPost("/api/import/timesheet/{id:long}/undo", async (long id, HttpContext context, CancellationToken cancel) =>
        {
            if (DatabaseErrors.Get<TimesheetImportRepository>(context) is not { } imports) return DatabaseErrors.Unavailable();
            try
            {
                await imports.UndoAsync(id, context.User.Account(), cancel);
                return Results.Ok(new { undone = id });
            }
            catch (ChangeRefusedException e)
            {
                return Results.Problem(title: e.Message, statusCode: StatusCodes.Status409Conflict);
            }
        }).WithRequestTimeout(TimeSpan.FromMinutes(1)).RequireAuthorization(Access.Editors);

        // The blank timesheet; start (yyyy-MM-dd) is the first day, by default the coming 21st.
        app.MapGet("/api/import/timesheet/template", async (DateOnly? start, HttpContext context, CancellationToken cancel) =>
        {
            var first = start ?? TimesheetTemplate.DefaultStart(DateOnly.FromDateTime(DateTime.Today));
            var codes = DatabaseErrors.Get<CodeRepository>(context) is { } repository
                ? (await repository.ListAsync(cancel)).Select(c => new LegendCode(c.Code, c.NameMn, c.NameEn)).ToList()
                : [];
            var bytes = TimesheetTemplate.Build(first, Rules(context), codes);
            return Results.File(bytes, Xlsx, $"{first:yyyyMMdd}-{first.AddMonths(2).AddDays(-first.Day):yyyyMMdd}_timesheet.xlsx");
        });
    }

    // The "edits" form field: the user's preview edits by Excel row, as JSON; absent means none.
    private static bool Edits(IFormCollection form, out Dictionary<int, RowEdit>? edits)
    {
        edits = null;
        if (string.IsNullOrWhiteSpace(form["edits"])) return true;
        try
        {
            edits = JsonSerializer.Deserialize<Dictionary<int, RowEdit>>(form["edits"]!, Web);
            return true;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private static IResult BadEdits() => Results.Problem(title: "The edits aren't valid.", statusCode: 400);

    private static List<AllowanceRule> Rules(HttpContext context) =>
        context.RequestServices.GetRequiredService<IOptions<TimesheetOptions>>().Value.Allowances;

    // The read timesheet, or why the upload can't be read at all. The uploaded file is only read, never changed.
    private static (TimesheetFile? File, IResult? Refused) Read(IFormFile? file, HttpContext context)
    {
        if (ImportCheck.Open(file, out var book) is { } problem) return (null, Results.Problem(title: problem, statusCode: 400));
        using (book) return (TimesheetReader.Read(book!, file!.FileName, Rules(context)), null);
    }

    private static IResult Problems(string title, IEnumerable<TimesheetProblem> problems) => Results.Problem(
        title: title, statusCode: 400,
        extensions: new Dictionary<string, object?> { ["problems"] = problems.Select(p => p.Message).ToList(), ["details"] = problems });
}

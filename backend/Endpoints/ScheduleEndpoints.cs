using Nomad.Api.Data.Repositories;

namespace Nomad.Api.Endpoints;

/// <summary>Read-only views of the roster, shift codes and schedule.</summary>
public static class ScheduleEndpoints
{
    public static void MapScheduleEndpoints(this WebApplication app)
    {
        app.MapGet("/api/roster", async (HttpContext context, CancellationToken cancel) =>
            DatabaseErrors.Get<RosterRepository>(context) is { } roster
                ? Results.Ok(await roster.GetAsync(cancel))
                : DatabaseErrors.Unavailable());

        app.MapGet("/api/roster/removed", async (HttpContext context, CancellationToken cancel) =>
            DatabaseErrors.Get<RosterRepository>(context) is { } roster
                ? Results.Ok(await roster.GetRemovedAsync(cancel))
                : DatabaseErrors.Unavailable());

        app.MapGet("/api/codes", async (HttpContext context, CancellationToken cancel) =>
            DatabaseErrors.Get<CodeRepository>(context) is { } codes
                ? Results.Ok(await codes.ListAsync(cancel))
                : DatabaseErrors.Unavailable());

        app.MapPost("/api/schedule/export", async (ScheduleExport request, HttpContext context, CancellationToken cancel) =>
        {
            if (request.Problem() is { } problem)
                return Results.Problem(title: problem, statusCode: 400);
            if (DatabaseErrors.Get<CodeRepository>(context) is not { } codes)
                return DatabaseErrors.Unavailable();
            var colors = (await codes.ListAsync(cancel)).ToDictionary(c => c.Code, c => c.Color);
            return Results.File(request.Build(colors),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                $"Nomad-Schedule-{request.Year}-{request.Month:00}.xlsx");
        });

        app.MapGet("/api/schedule", async (int year, HttpContext context, CancellationToken cancel) =>
        {
            if (year is < 2000 or > 2100)
                return Results.Problem(title: "Year must be between 2000 and 2100.", statusCode: 400);
            return DatabaseErrors.Get<ScheduleRepository>(context) is { } schedule
                ? Results.Ok(await schedule.GetYearAsync(year, cancel))
                : DatabaseErrors.Unavailable();
        });
    }
}

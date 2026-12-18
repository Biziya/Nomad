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

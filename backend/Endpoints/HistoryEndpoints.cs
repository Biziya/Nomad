using Nomad.Api.Data.Repositories;

namespace Nomad.Api.Endpoints;

public static class HistoryEndpoints
{
    /// <summary>GET /api/history?year=&amp;month=&amp;employee=: recent saved changes, newest first.</summary>
    public static void MapHistoryEndpoints(this WebApplication app)
    {
        app.MapGet("/api/history", async (int year, int? month, int? employee, HttpContext context,
            CancellationToken cancel) =>
        {
            if (year is < 2000 or > 2100) return Results.Problem(title: "Year must be between 2000 and 2100.", statusCode: 400);
            if (month is not null and (< 1 or > 12)) return Results.Problem(title: "Month must be 1 to 12.", statusCode: 400);
            if (DatabaseErrors.Get<HistoryRepository>(context) is not { } history) return DatabaseErrors.Unavailable();
            return Results.Ok(await history.ListAsync(year, month, employee, cancel: cancel));
        });
    }
}

using Nomad.Api.Data;

namespace Nomad.Api.Endpoints;

public static class HealthEndpoints
{
    /// <summary>204 when the API and Postgres both answer, 503 otherwise.</summary>
    public static void MapHealthEndpoints(this WebApplication app)
    {
        app.MapGet("/api/health", async (HttpContext context, CancellationToken cancel) =>
        {
            var database = context.RequestServices.GetService<Database>();
            if (database is null) return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancel);
            limit.CancelAfter(TimeSpan.FromSeconds(3));
            return await database.IsReachableAsync(limit.Token)
                ? Results.NoContent()
                : Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
        }).AllowAnonymous();
    }
}

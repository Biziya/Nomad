using Nomad.Api.Auth;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;
using Nomad.Api.Import;
using Npgsql;

namespace Nomad.Api.Endpoints;

public static class ImportEndpoints
{
    /// <summary>One-time move of a browser's data into an empty database.</summary>
    public static void MapImportEndpoints(this WebApplication app)
    {
        app.MapPost("/api/import/browser", async (BrowserImport data, HttpContext context, CancellationToken cancel) =>
        {
            if (BrowserImportCheck.Problem(data) is { } problem)
                return Results.Problem(title: problem, statusCode: StatusCodes.Status400BadRequest);
            if (DatabaseErrors.Get<BrowserImportRepository>(context) is not { } import)
                return DatabaseErrors.Unavailable();
            try
            {
                var by = $"browser import ({context.User.Account()})";
                return Results.Ok(await import.ImportAsync(data, by, cancel));
            }
            catch (DatabaseNotEmptyException e)
            {
                return Results.Problem(title: e.Message, statusCode: StatusCodes.Status409Conflict);
            }
            catch (PostgresException e) when (e.SqlState.StartsWith("23", StringComparison.Ordinal))
            {
                // Constraint failures: unknown code, duplicate, blank name and the like.
                return Results.Problem(title: "The database refused the import: " + e.MessageText,
                    statusCode: StatusCodes.Status400BadRequest);
            }
            catch (InvalidOperationException e)
            {
                return Results.Problem(title: e.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        }).WithRequestTimeout(TimeSpan.FromMinutes(1)).RequireAuthorization(Access.Editors);
    }
}

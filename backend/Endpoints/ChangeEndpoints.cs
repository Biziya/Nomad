using Nomad.Api.Auth;
using Nomad.Api.Changes;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;
using Npgsql;

namespace Nomad.Api.Endpoints;

public static class ChangeEndpoints
{
    /// <summary>Save: schedule cells, new codes and team changes, all in one transaction.</summary>
    public static void MapChangeEndpoints(this WebApplication app)
    {
        app.MapPost("/api/changes", async (ChangeSet changes, HttpContext context, CancellationToken cancel) =>
        {
            if (changes.Roster?.Order is not null && context.User.Role() != AppUser.Manager)
                return Results.Problem(title: "Only managers can arrange the schedule.", statusCode: 403);
            if (ChangeCheck.Problem(changes) is { } problem)
                return Results.Problem(title: problem, statusCode: StatusCodes.Status400BadRequest);
            if (DatabaseErrors.Get<ChangesRepository>(context) is not { } repository)
                return DatabaseErrors.Unavailable();
            try
            {
                var by = context.User.Account();
                return Results.Ok(await repository.SaveAsync(changes, by, cancel));
            }
            catch (ConflictException e)
            {
                return Results.Problem(title: e.Message, statusCode: StatusCodes.Status409Conflict,
                    extensions: new Dictionary<string, object?> { ["conflicts"] = e.Conflicts, ["people"] = e.People });
            }
            catch (ChangeRefusedException e)
            {
                return Results.Problem(title: e.Message, statusCode: StatusCodes.Status400BadRequest);
            }
            catch (PostgresException e) when (e.SqlState.StartsWith("23", StringComparison.Ordinal))
            {
                return Results.Problem(title: "The database refused the save: " + e.MessageText,
                    statusCode: StatusCodes.Status400BadRequest);
            }
        }).WithRequestTimeout(TimeSpan.FromMinutes(1)).RequireAuthorization(Access.Editors);

        // Removed people → Delete for good: the people and their past schedule, straight away.
        app.MapPost("/api/roster/removed/delete", async (DeleteRequest request, HttpContext context, CancellationToken cancel) =>
        {
            if (DatabaseErrors.Get<PeopleDeletion>(context) is not { } deletion) return DatabaseErrors.Unavailable();
            try
            {
                return Results.Ok(new { deleted = await deletion.DeleteAsync(request.Ids ?? [], context.User.Account(), cancel) });
            }
            catch (ChangeRefusedException e)
            {
                return Results.Problem(title: e.Message, statusCode: StatusCodes.Status409Conflict);
            }
        }).WithRequestTimeout(TimeSpan.FromMinutes(1)).RequireAuthorization(Access.Editors);
    }

    public sealed record DeleteRequest(IReadOnlyList<int>? Ids);
}

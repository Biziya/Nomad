using Nomad.Api.Auth;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Api.Endpoints;

/// <summary>Who is signed in, whether they may use Nomad, and their role, for the access check and the user card.</summary>
public static class AccountEndpoints
{
    public record CurrentUser(
        string Name, string Account, string Domain, string Role, DateTimeOffset VerifiedAt, bool IsAuthorized,
        string AccessGroup, string AuthMode);

    /// <summary>How this request was signed in: the local developer, AD groups, or Windows with the group check off.</summary>
    public static string AuthModeOf(System.Security.Claims.ClaimsPrincipal user, AuthGroups groups) =>
        user.IsLocalDeveloper() ? "local-dev" : groups.CheckIsOn ? "ad-groups" : "open";

    public static void MapAccountEndpoints(this WebApplication app)
    {
        // Signed in only, without the AD group check: a refused user still learns who they are.
        app.MapGet("/api/me", async (HttpContext context, AuthGroups groups, CancellationToken cancel) =>
        {
            var user = context.User;
            var account = user.Account();
            var isAuthorized = groups.IsMember(user);
            // Members only, once per call: the name and last_seen. The role is never read back.
            // The access answer needs no database, so Postgres being down doesn't hide it.
            if (isAuthorized && DatabaseErrors.Get<UserRepository>(context) is { } users)
            {
                try
                {
                    await users.SeenAsync(account, user.DisplayName(), cancel);
                }
                catch (Exception e) when (DatabaseErrors.IsUnavailable(e))
                {
                    app.Logger.DatabaseUnavailable(e, context.Request.Path);
                }
            }
            var slash = account.LastIndexOf('\\');
            return Results.Ok(new CurrentUser(user.DisplayName(), account, slash > 0 ? account[..slash] : "",
                user.Role(), DateTimeOffset.UtcNow, isAuthorized, groups.CheckIsOn ? groups.Access[0] : "",
                AuthModeOf(user, groups)));
        }).RequireAuthorization(Access.SignedIn);
    }
}

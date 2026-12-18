using Nomad.Api.Auth;

namespace Nomad.Api.Endpoints;

/// <summary>Who is signed in, and their role, for the header and the user card.</summary>
public static class AccountEndpoints
{
    public record CurrentUser(string Name, string Account, string Domain, string Role, DateTimeOffset VerifiedAt);

    public static void MapAccountEndpoints(this WebApplication app)
    {
        app.MapGet("/api/me", (HttpContext context) =>
        {
            var user = context.User;
            var account = user.Account();
            var slash = account.LastIndexOf('\\');
            return Results.Ok(new CurrentUser(user.DisplayName(), account, slash > 0 ? account[..slash] : "",
                user.Role(), DateTimeOffset.UtcNow));
        });
    }
}

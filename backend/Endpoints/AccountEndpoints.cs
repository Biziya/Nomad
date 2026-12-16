namespace Nomad.Api.Endpoints;

/// <summary>Who the API is running as, for the frontend's user card.</summary>
public static class AccountEndpoints
{
    public record Me(string Name, string Account, string Domain, DateTimeOffset VerifiedAt);

    public static void MapAccountEndpoints(this WebApplication app)
    {
        app.MapGet("/api/me", () => Results.Ok(new Me(
            Environment.UserName,
            $"{Environment.UserDomainName}\\{Environment.UserName}",
            Environment.UserDomainName,
            DateTimeOffset.UtcNow)));
    }
}

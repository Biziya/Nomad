using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Nomad.Api.Data.Repositories;

namespace Nomad.Api.Auth;

/// <summary>
/// After Windows sign-in, looks the account up in app_users (adding it as
/// Guest on the first visit) and attaches its role as a claim.
/// </summary>
public sealed class RoleClaims(IServiceProvider services) : IClaimsTransformation
{
    private const string Kind = "Nomad";

    public async Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        if (principal.Identity is not { IsAuthenticated: true, Name: { Length: > 0 } account }
            || principal.Identities.Any(identity => identity.AuthenticationType == Kind))
            return principal;
        // No database configured: signed in, but with no role, so nothing can be changed.
        if (services.GetService<UserRepository>() is not { } users)
            return principal;

        var user = await users.SignInAsync(account, Access.ShortName(account));
        principal.AddIdentity(new ClaimsIdentity(
            [new Claim(Access.RoleClaim, user.Role), new Claim(Access.NameClaim, user.DisplayName)], Kind));
        return principal;
    }
}

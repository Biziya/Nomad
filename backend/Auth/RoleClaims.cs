using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;

namespace Nomad.Api.Auth;

/// <summary>
/// After Windows sign-in, works out the Nomad role from the AD groups only
/// (no database call) and attaches it, with the name to show, as claims.
/// A non-member gets no role claim. The claim is nomad:role, never
/// ClaimTypes.Role, so IsInRole keeps meaning AD groups only. The local
/// developer (DevBypass) already carries its role and is left as it is.
/// </summary>
public sealed class RoleClaims(AuthGroups groups, SignInLog? signIns = null) : IClaimsTransformation
{
    private const string Kind = "Nomad";

    public Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        if (principal.Identity is not { IsAuthenticated: true, Name: { Length: > 0 } account }
            || principal.IsLocalDeveloper()
            || principal.Identities.Any(identity => identity.AuthenticationType == Kind))
            return Task.FromResult(principal);

        List<Claim> claims = [new(Access.NameClaim, Access.ShortName(account))];
        var role = groups.RoleOf(principal);
        if (role is not null) claims.Add(new(Access.RoleClaim, role));
        signIns?.Record(account, role, groups.Matched(principal));
        principal.AddIdentity(new ClaimsIdentity(claims, Kind));
        return Task.FromResult(principal);
    }
}

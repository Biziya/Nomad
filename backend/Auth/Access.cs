using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Negotiate;
using Microsoft.AspNetCore.Authorization;
using Nomad.Api.Data;

namespace Nomad.Api.Auth;

/// <summary>
/// Windows sign-in (Negotiate) for every endpoint, and who may change data.
/// Reading needs any signed-in account; writing needs Developer or Manager.
/// Roles live in the app_users table, not in Windows groups.
/// </summary>
public static class Access
{
    /// <summary>Policy for endpoints that change data: Developer or Manager.</summary>
    public const string Editors = "Editors";

    public const string RoleClaim = "nomad:role";
    public const string NameClaim = "nomad:name";

    public static void AddNomadSignIn(this WebApplicationBuilder builder)
    {
        var schemes = builder.Services.AddAuthentication(NegotiateDefaults.AuthenticationScheme);
        // The in-memory tests sign in with a stand-in instead: Negotiate needs Kestrel.
        if (!builder.Environment.IsEnvironment("Testing")) schemes.AddNegotiate();
        builder.Services.AddTransient<IClaimsTransformation, RoleClaims>();
        builder.Services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(Editors, policy => policy.RequireAuthenticatedUser()
                .RequireClaim(RoleClaim, AppUser.Developer, AppUser.Manager));
    }

    /// <summary>The Windows account, DOMAIN\name, recorded on saves.</summary>
    public static string Account(this ClaimsPrincipal user) => user.Identity?.Name ?? "";

    /// <summary>Guest, Developer or Manager; empty while the database is unavailable.</summary>
    public static string Role(this ClaimsPrincipal user) => user.FindFirstValue(RoleClaim) ?? "";

    public static string DisplayName(this ClaimsPrincipal user) =>
        user.FindFirstValue(NameClaim) ?? ShortName(user.Account());

    /// <summary>"DOMAIN\name" becomes "name".</summary>
    public static string ShortName(string account) => account[(account.LastIndexOf('\\') + 1)..];
}

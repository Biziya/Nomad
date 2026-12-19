using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Negotiate;
using Microsoft.AspNetCore.Authorization;
using Nomad.Api.Data;

namespace Nomad.Api.Auth;

/// <summary>
/// Windows sign-in (Negotiate) on every request, and who may do what.
/// Using Nomad needs an AD access, Developer or Manager group; changing data
/// needs Developer or Manager. Roles come from AD groups (see AuthGroups).
/// </summary>
public static class Access
{
    /// <summary>Policy for endpoints that change data: a member who is Developer or Manager.</summary>
    public const string Editors = "Editors";

    /// <summary>Policy for GET /api/me: signed in only, so a refused user still learns who they are.</summary>
    public const string SignedIn = "SignedIn";

    public const string RoleClaim = "nomad:role";
    public const string NameClaim = "nomad:name";

    public static void AddNomadSignIn(this WebApplicationBuilder builder)
    {
        // Throws, so the API does not start, when the bypass is asked for outside Development.
        var bypass = DevBypass.IsOn(builder.Environment, builder.Configuration);
        var windows = NegotiateDefaults.AuthenticationScheme;
        var schemes = builder.Services.AddAuthentication(bypass ? DevBypass.Selector : windows);
        // The in-memory tests sign in with a stand-in instead: Negotiate needs Kestrel.
        if (!builder.Environment.IsEnvironment("Testing")) schemes.AddNegotiate();
        if (bypass) schemes.AddLocalDev(DevBypass.RoleFrom(builder.Configuration), windows);
        builder.Services.AddSingleton<SignInLog>();
        builder.Services.AddSingleton(services => AuthGroups.From(services.GetRequiredService<IConfiguration>()));
        builder.Services.AddTransient<IClaimsTransformation, RoleClaims>();
        builder.Services.AddSingleton<IAuthorizationHandler, MemberHandler>();
        // Endpoints with their own policy skip the fallback, so Editors repeats the access check.
        builder.Services.AddAuthorizationBuilder()
            .SetFallbackPolicy(Members().Build())
            .AddPolicy(Editors, Members().RequireClaim(RoleClaim, AppUser.Developer, AppUser.Manager).Build())
            .AddPolicy(SignedIn, new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());
    }

    /// <summary>Logs the bypass, if on, and the configured groups; an empty access list is a warning in Development, else an error.</summary>
    public static void LogAccessGroups(this WebApplication app)
    {
        if (DevBypass.IsOn(app.Environment, app.Configuration))
            app.Logger.DevAuthBypassEnabled(DevBypass.RoleFrom(app.Configuration));
        var groups = app.Services.GetRequiredService<AuthGroups>();
        if (groups.CheckIsOn) app.Logger.AccessGroups(groups.Access, groups.Developer, groups.Manager);
        else if (app.Environment.IsDevelopment()) app.Logger.AccessCheckOffInDevelopment(groups.Developer, groups.Manager);
        else app.Logger.AccessCheckOff(groups.Developer, groups.Manager);
    }

    private static AuthorizationPolicyBuilder Members() =>
        new AuthorizationPolicyBuilder().RequireAuthenticatedUser().AddRequirements(new MemberRequirement());

    /// <summary>The Windows account, DOMAIN\name, recorded on saves.</summary>
    public static string Account(this ClaimsPrincipal user) => user.Identity?.Name ?? "";

    /// <summary>Guest, Developer or Manager; empty for a non-member.</summary>
    public static string Role(this ClaimsPrincipal user) => user.FindFirstValue(RoleClaim) ?? "";

    public static string DisplayName(this ClaimsPrincipal user) =>
        user.FindFirstValue(NameClaim) ?? ShortName(user.Account());

    /// <summary>"DOMAIN\name" becomes "name".</summary>
    public static string ShortName(string account) => account[(account.LastIndexOf('\\') + 1)..];
}

/// <summary>In an AD access, Developer or Manager group, or the check is off.</summary>
public sealed class MemberRequirement : IAuthorizationRequirement;

/// <summary>The one access check; a later session token can reuse it.</summary>
public sealed class MemberHandler(AuthGroups groups, ILogger<MemberHandler> logger)
    : AuthorizationHandler<MemberRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, MemberRequirement requirement)
    {
        if (groups.IsMember(context.User, logger)) context.Succeed(requirement);
        return Task.CompletedTask;
    }
}

using System.Net;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using Nomad.Api.Data;

namespace Nomad.Api.Auth;

/// <summary>
/// Local development only: a request from this computer is signed in as
/// "Local Developer" without Windows sign-in, with the role from
/// Auth:DevAuthRole. It is on only when ALL hold: the environment is
/// Development, Auth:DevAuthBypass is true, and the socket address is
/// loopback. Turning it on anywhere else stops the API at startup.
/// The user still goes through the same Members and Editors policies.
/// See README.md in this folder.
/// </summary>
public static class DevBypass
{
    public const string EnabledKey = "Auth:DevAuthBypass";
    public const string RoleKey = "Auth:DevAuthRole";

    /// <summary>The sign-in of the local developer; also its identity's AuthenticationType.</summary>
    public const string Scheme = "LocalDev";

    /// <summary>Picks LocalDev or Windows sign-in per request.</summary>
    public const string Selector = "LocalDevOrWindows";

    /// <summary>A DevAuthRole that signs in with no role, to see the access-denied page.</summary>
    public const string NoRole = "None";

    public const string DisplayName = "Local Developer";

    private static readonly string[] Roles = [AppUser.Developer, AppUser.Manager, AppUser.Guest, NoRole];

    /// <summary>True when the bypass is asked for in Development; throws when it is asked for anywhere else.</summary>
    public static bool IsOn(IHostEnvironment environment, IConfiguration configuration)
    {
        if (!configuration.GetValue<bool>(EnabledKey)) return false;
        if (environment.IsDevelopment()) return true;
        throw new InvalidOperationException(
            $"{EnabledKey} is true but the environment is \"{environment.EnvironmentName}\". "
            + "The local developer sign-in (DevAuthBypass) only runs in Development: "
            + "remove Auth__DevAuthBypass from this server's settings. Nomad will not start.");
    }

    /// <summary>Developer unless Auth:DevAuthRole names Manager, Guest or None.</summary>
    public static string RoleFrom(IConfiguration configuration)
    {
        var setting = configuration[RoleKey]?.Trim();
        if (string.IsNullOrEmpty(setting)) return AppUser.Developer;
        return Array.Find(Roles, role => role.Equals(setting, StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException(
                $"{RoleKey} is \"{setting}\"; use {string.Join(", ", Roles)}. Nomad will not start.");
    }

    /// <summary>
    /// The socket address is this computer's own. Headers can only refuse,
    /// never allow: a proxy here (Vite) passing on another computer's
    /// address in X-Forwarded-For, or any Forwarded header, is not local.
    /// </summary>
    public static bool IsLocal(HttpContext context)
    {
        if (!IsLoopback(context.Connection.RemoteIpAddress)) return false;
        var headers = context.Request.Headers;
        if (headers.ContainsKey("Forwarded")) return false;
        foreach (var value in headers["X-Forwarded-For"])
        {
            foreach (var hop in (value ?? "").Split(',', StringSplitOptions.TrimEntries))
            {
                if (!IPAddress.TryParse(hop, out var address) || !IsLoopback(address)) return false;
            }
        }
        return true;
    }

    private static bool IsLoopback(IPAddress? address) =>
        address is not null && IPAddress.IsLoopback(address.IsIPv4MappedToIPv6 ? address.MapToIPv4() : address);

    /// <summary>Registers LocalDev and the per-request choice between it and Windows sign-in.</summary>
    public static void AddLocalDev(this AuthenticationBuilder schemes, string role, string windowsScheme)
    {
        schemes.AddScheme<LocalDevOptions, LocalDevSignIn>(Scheme, options => options.Role = role);
        schemes.AddPolicyScheme(Selector, "Local developer or Windows", options =>
            options.ForwardDefaultSelector = context => IsLocal(context) ? Scheme : windowsScheme);
    }

    /// <summary>The local developer: a member when it has a role.</summary>
    public static bool IsLocalDeveloper(this ClaimsPrincipal user) =>
        user.Identity is { IsAuthenticated: true, AuthenticationType: Scheme };
}

public sealed class LocalDevOptions : AuthenticationSchemeOptions
{
    public string Role { get; set; } = AppUser.Developer;
}

/// <summary>Signs in the local developer as this Windows user's account, so saves record who made them.</summary>
public sealed class LocalDevSignIn(IOptionsMonitor<LocalDevOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<LocalDevOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        // The selector already chose this scheme for local requests only; checked again here.
        if (!DevBypass.IsLocal(Context)) return Task.FromResult(AuthenticateResult.NoResult());
        List<Claim> claims =
        [
            new(ClaimTypes.Name, $@"{Environment.UserDomainName}\{Environment.UserName}"),
            new(Access.NameClaim, DevBypass.DisplayName),
        ];
        if (Options.Role != DevBypass.NoRole) claims.Add(new(Access.RoleClaim, Options.Role));
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, DevBypass.Scheme));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(principal, DevBypass.Scheme)));
    }
}

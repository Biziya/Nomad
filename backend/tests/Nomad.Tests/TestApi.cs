using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Nomad.Api.Auth;
using Nomad.Api.Data;

namespace Nomad.Tests;

/// <summary>
/// The real API in memory, on nomad_test only, with Windows sign-in
/// swapped for a stand-in: the X-Test-User header names the account and
/// X-Test-Groups its AD groups. The AD group settings are the ones given
/// here (none by default), never those of the settings files.
/// </summary>
public sealed class TestApi(Database database, AuthGroups? groups = null) : WebApplicationFactory<Program>
{
    public const string UserHeader = "X-Test-User";

    // Comma-separated AD groups, e.g. "CORP\Nomad_Users"; each becomes a role
    // claim, so IsInRole works as with a Windows sign-in.
    public const string GroupsHeader = "X-Test-Groups";

    public HttpClient As(string? account, params string[] adGroups)
    {
        var client = CreateClient();
        if (account is not null) client.DefaultRequestHeaders.Add(UserHeader, account);
        if (adGroups.Length > 0) client.DefaultRequestHeaders.Add(GroupsHeader, string.Join(",", adGroups));
        return client;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        // Whatever appsettings.Local.json says: the local developer sign-in never runs outside Development.
        builder.UseSetting(DevBypass.EnabledKey, "false");
        builder.ConfigureTestServices(services =>
        {
            // Never the connection string from appsettings.Local.json: only the test database.
            services.RemoveAll<Database>();
            services.AddSingleton(database);
            services.RemoveAll<AuthGroups>();
            services.AddSingleton(groups ?? new AuthGroups([], [], []));
            services.AddAuthentication(TestSignIn.Name)
                .AddScheme<AuthenticationSchemeOptions, TestSignIn>(TestSignIn.Name, _ => { });
        });
    }
}

public sealed class TestSignIn(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string Name = "Test";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(TestApi.UserHeader, out var account))
            return Task.FromResult(AuthenticateResult.NoResult());
        var groups = Request.Headers[TestApi.GroupsHeader].ToString()
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(group => new Claim(ClaimTypes.Role, group));
        var identity = new ClaimsIdentity([new Claim(ClaimTypes.Name, account.ToString()), .. groups], Name);
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), Name)));
    }
}

internal static class ServiceListExtensions
{
    public static void RemoveAll<T>(this IServiceCollection services)
    {
        foreach (var service in services.Where(s => s.ServiceType == typeof(T)).ToList()) services.Remove(service);
    }
}

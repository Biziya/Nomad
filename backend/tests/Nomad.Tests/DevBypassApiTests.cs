using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Negotiate;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Nomad.Api.Auth;
using Nomad.Api.Data;

namespace Nomad.Tests;

/// <summary>
/// The real API with the local developer sign-in turned on, on nomad_test
/// only. Each request says which address it comes from, as Kestrel would.
/// </summary>
public sealed class DevApi(Database database, string environment, string role = "Developer") : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.UseSetting(DevBypass.EnabledKey, "true");
        builder.UseSetting(DevBypass.RoleKey, role);
        builder.ConfigureTestServices(services =>
        {
            // Never the connection string from appsettings.Local.json: only the test database.
            services.RemoveAll<Database>();
            services.AddSingleton(database);
            // Negotiate needs Kestrel: Windows sign-in is the X-Test-User stand-in here, as in TestApi.
            services.Configure<AuthenticationOptions>(options =>
                options.Schemes.Single(s => s.Name == NegotiateDefaults.AuthenticationScheme).HandlerType = typeof(TestSignIn));
        });
    }

    public async Task<(int Status, string Body)> SendAsync(string method, string path, IPAddress from, string? json = null, string? windowsUser = null)
    {
        var context = await Server.SendAsync(c =>
        {
            c.Connection.RemoteIpAddress = from;
            c.Request.Method = method;
            c.Request.Path = path;
            if (windowsUser is not null) c.Request.Headers[TestApi.UserHeader] = windowsUser;
            if (json is null) return;
            c.Request.ContentType = "application/json";
            c.Request.Body = new MemoryStream(Encoding.UTF8.GetBytes(json));
        });
        using var reader = new StreamReader(context.Response.Body);
        return (context.Response.StatusCode, await reader.ReadToEndAsync());
    }
}

[Collection("database")]
public class DevBypassApiTests
{
    private static readonly IPAddress OtherPc = IPAddress.Parse("192.168.1.20");

    [Theory]
    [InlineData("Staging")]
    [InlineData("Production")]
    public async Task The_API_refuses_to_start_with_the_bypass_on_a_server(string environment)
    {
        // No database is needed: startup stops before anything connects.
        await using var database = new Database("Host=localhost;Database=nomad_test_never_used");
        using var api = new DevApi(database, environment);

        var error = Assert.ThrowsAny<Exception>(() => api.CreateClient());

        Assert.Contains("DevAuthBypass", Messages(error), StringComparison.Ordinal);
    }

    private static string Messages(Exception? error)
    {
        var all = new StringBuilder();
        for (; error is not null; error = error.InnerException) all.AppendLine(error.Message);
        return all.ToString();
    }

    [DatabaseFact]
    public async Task On_this_computer_the_developer_is_signed_in_as_a_Developer()
    {
        await using var database = await StartAsync();
        using var api = new DevApi(database, "Development");

        var (status, body) = await api.SendAsync("GET", "/api/me", IPAddress.Loopback);

        Assert.Equal(200, status);
        using var me = JsonDocument.Parse(body);
        Assert.Equal("Local Developer", me.RootElement.GetProperty("name").GetString());
        Assert.Equal("Developer", me.RootElement.GetProperty("role").GetString());
        Assert.True(me.RootElement.GetProperty("isAuthorized").GetBoolean());
        Assert.Equal("local-dev", me.RootElement.GetProperty("authMode").GetString());
        Assert.EndsWith(@"\" + Environment.UserName, me.RootElement.GetProperty("account").GetString(), StringComparison.Ordinal);
        Assert.Equal(200, (await api.SendAsync("GET", "/api/roster", IPv6Loopback)).Status);
    }

    private static readonly IPAddress IPv6Loopback = IPAddress.IPv6Loopback;

    [DatabaseFact]
    public async Task Another_computer_gets_no_bypass()
    {
        await using var database = await StartAsync();
        using var api = new DevApi(database, "Development");

        // Windows sign-in is asked for instead; with no answer the request is not let in.
        var (status, _) = await api.SendAsync("GET", "/api/roster", OtherPc);

        Assert.Equal(401, status);
        // Signed in to Windows from there: the normal sign-in, never the local developer.
        var (signedIn, body) = await api.SendAsync("GET", "/api/me", OtherPc, windowsUser: @"BDOM\Bat.Erdene");
        Assert.Equal(200, signedIn);
        using var me = JsonDocument.Parse(body);
        Assert.Equal("Bat.Erdene", me.RootElement.GetProperty("name").GetString());
        Assert.NotEqual("local-dev", me.RootElement.GetProperty("authMode").GetString());
    }

    [DatabaseFact]
    public async Task The_local_role_goes_through_the_same_checks()
    {
        await using var database = await StartAsync();
        using var guest = new DevApi(database, "Development", "Guest");
        using var none = new DevApi(database, "Development", "None");

        Assert.Equal(200, (await guest.SendAsync("GET", "/api/roster", IPAddress.Loopback)).Status);
        Assert.Equal(403, (await guest.SendAsync("POST", "/api/changes", IPAddress.Loopback, "{}")).Status);
        Assert.Equal(403, (await guest.SendAsync("POST", "/api/import/timesheet/preview", IPAddress.Loopback)).Status);

        var (status, body) = await none.SendAsync("GET", "/api/me", IPAddress.Loopback);
        Assert.Equal(200, status);
        using var me = JsonDocument.Parse(body);
        Assert.False(me.RootElement.GetProperty("isAuthorized").GetBoolean());
        Assert.Equal(403, (await none.SendAsync("GET", "/api/roster", IPAddress.Loopback)).Status);
    }

    private static async Task<Database> StartAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        return database;
    }
}

using Microsoft.Extensions.Configuration;
using Nomad.Api;
using Nomad.Api.Data;

namespace Nomad.Tests;

/// <summary>
/// On the server the site (:5175) and the API (:5275) are different origins:
/// the browser's pre-check must pass without a sign-in, only for the configured site.
/// </summary>
[Collection("database")]
public class SiteOriginsTests
{
    private const string Site = "http://10.27.27.140:5175";

    private static async Task<HttpResponseMessage> PreflightAsync(string origin)
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        using var api = new TestApi(database);
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/changes");
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "content-type");
        return await api.CreateClient().SendAsync(request);
    }

    [Fact]
    public async Task The_server_site_passes_the_pre_check_without_signing_in()
    {
        using var response = await PreflightAsync(Site);
        Assert.Equal(204, (int)response.StatusCode);
        Assert.Equal(Site, response.Headers.GetValues("Access-Control-Allow-Origin").Single());
        Assert.Equal("true", response.Headers.GetValues("Access-Control-Allow-Credentials").Single());
    }

    [Fact]
    public async Task Another_site_gets_no_permission()
    {
        using var response = await PreflightAsync("http://evil.example");
        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public void Origins_are_trimmed_and_blanks_dropped()
    {
        var settings = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Cors:AllowedOrigins:0"] = " http://10.27.27.140:5175/ ",
            ["Cors:AllowedOrigins:1"] = "",
            ["Cors:AllowedOrigins:2"] = "http://10.27.27.140:5175",
        }).Build();
        Assert.Equal([Site], SiteOrigins.Get(settings));
    }
}

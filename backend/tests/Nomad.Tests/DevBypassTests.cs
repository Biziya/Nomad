using System.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Hosting.Internal;
using Nomad.Api.Auth;

namespace Nomad.Tests;

/// <summary>
/// The local developer sign-in: on only in Development, only from this
/// computer's own address, and refused at startup anywhere else.
/// </summary>
public sealed class DevBypassTests
{
    private static IConfiguration Settings(string? bypass, string? role = null) =>
        new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            [DevBypass.EnabledKey] = bypass,
            [DevBypass.RoleKey] = role,
        }).Build();

    private static HostingEnvironment Env(string name) => new() { EnvironmentName = name };

    [Theory]
    [InlineData("Staging")]
    [InlineData("Production")]
    [InlineData("Testing")]
    public void The_bypass_refuses_to_start_outside_Development(string environment)
    {
        var error = Assert.Throws<InvalidOperationException>(() => DevBypass.IsOn(Env(environment), Settings("true")));
        Assert.Contains("DevAuthBypass", error.Message, StringComparison.Ordinal);
        Assert.Contains(environment, error.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("false")]
    public void The_bypass_is_off_by_default(string? bypass)
    {
        Assert.False(DevBypass.IsOn(Env(Environments.Development), Settings(bypass)));
        Assert.False(DevBypass.IsOn(Env(Environments.Production), Settings(bypass)));
    }

    [Fact]
    public void The_bypass_is_on_in_Development_when_asked() =>
        Assert.True(DevBypass.IsOn(Env(Environments.Development), Settings("true")));

    [Theory]
    [InlineData(null, "Developer")]
    [InlineData("", "Developer")]
    [InlineData("manager", "Manager")]
    [InlineData("Guest", "Guest")]
    [InlineData("none", "None")]
    public void The_local_role_is_Developer_unless_set(string? setting, string role) =>
        Assert.Equal(role, DevBypass.RoleFrom(Settings("true", setting)));

    [Fact]
    public void An_unknown_local_role_refuses_to_start() =>
        Assert.Throws<InvalidOperationException>(() => DevBypass.RoleFrom(Settings("true", "Admin")));

    private static DefaultHttpContext From(string? address, string? forwardedFor = null, string? forwarded = null)
    {
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = address is null ? null : IPAddress.Parse(address);
        if (forwardedFor is not null) context.Request.Headers["X-Forwarded-For"] = forwardedFor;
        if (forwarded is not null) context.Request.Headers["Forwarded"] = forwarded;
        return context;
    }

    [Theory]
    [InlineData("127.0.0.1")]
    [InlineData("::1")]
    [InlineData("::ffff:127.0.0.1")]
    public void This_computer_is_local(string address) => Assert.True(DevBypass.IsLocal(From(address)));

    [Theory]
    [InlineData("192.168.1.20")]
    [InlineData("10.0.0.5")]
    [InlineData("fe80::1")]
    [InlineData(null)]
    public void Another_computer_or_no_address_is_not_local(string? address) =>
        Assert.False(DevBypass.IsLocal(From(address)));

    [Fact]
    public void Headers_never_make_another_computer_local()
    {
        Assert.False(DevBypass.IsLocal(From("192.168.1.20", forwardedFor: "127.0.0.1")));
        Assert.False(DevBypass.IsLocal(From("192.168.1.20", forwarded: "for=127.0.0.1")));
    }

    [Theory]
    [InlineData("192.168.1.20")]
    [InlineData("::1, 192.168.1.20")]
    [InlineData("not-an-address")]
    public void A_proxy_on_this_computer_passing_on_another_computer_is_not_local(string forwardedFor) =>
        Assert.False(DevBypass.IsLocal(From("127.0.0.1", forwardedFor)));

    [Fact]
    public void A_proxy_on_this_computer_passing_on_this_computer_is_local()
    {
        // Vite (npm run dev) adds X-Forwarded-For with the browser's address.
        Assert.True(DevBypass.IsLocal(From("127.0.0.1", "::1")));
        Assert.True(DevBypass.IsLocal(From("::1", "::ffff:127.0.0.1")));
    }

    [Fact]
    public void A_Forwarded_header_is_not_local() =>
        Assert.False(DevBypass.IsLocal(From("127.0.0.1", forwarded: "for=192.168.1.20")));
}

using System.Runtime.CompilerServices;
using System.Security.Claims;
using Microsoft.Extensions.Configuration;
using Nomad.Api.Auth;

namespace Nomad.Tests;

/// <summary>Roles come from AD groups only: Manager wins, then Developer, else Guest.</summary>
public sealed class RoleTests
{
    private const string Users = @"BDOM\Nomad_Users", Devs = @"BDOM\Nomad_Developers", Bosses = @"BDOM\Nomad_Managers";

    private static readonly AuthGroups On = new([Users], [Devs], [Bosses]);
    private static readonly AuthGroups Off = new([], [Devs], [Bosses]);

    private static ClaimsPrincipal Windows(params string[] groups) =>
        new(new ClaimsIdentity(
            [new Claim(ClaimTypes.Name, @"BDOM\Bat.Erdene"), .. groups.Select(g => new Claim(ClaimTypes.Role, g))], "Windows"));

    [Fact]
    public void The_access_group_alone_is_Guest() => Assert.Equal("Guest", On.RoleOf(Windows(Users)));

    [Fact]
    public void The_developer_group_is_Developer_even_without_the_access_group()
    {
        Assert.Equal("Developer", On.RoleOf(Windows(Devs)));
        Assert.True(On.IsMember(Windows(Devs)));
    }

    [Fact]
    public void Manager_wins_over_Developer()
    {
        Assert.Equal("Manager", On.RoleOf(Windows(Devs, Bosses)));
        Assert.True(On.IsMember(Windows(Bosses)));
    }

    [Fact]
    public void A_non_member_has_no_role_while_the_check_is_on()
    {
        Assert.False(On.IsMember(Windows(@"BDOM\Someone_Else")));
        Assert.Null(On.RoleOf(Windows(@"BDOM\Someone_Else")));
    }

    [Fact]
    public void With_no_access_groups_everyone_signed_in_is_a_member_and_Guest_by_default()
    {
        Assert.True(Off.IsMember(Windows()));
        Assert.Equal("Guest", Off.RoleOf(Windows()));
        Assert.Equal("Developer", Off.RoleOf(Windows(Devs)));
    }

    [Fact]
    public async Task RoleClaims_adds_role_and_name_without_any_database()
    {
        // RoleClaims takes only the groups: there is no database it could call.
        var principal = await new RoleClaims(On).TransformAsync(Windows(Devs));

        Assert.Equal("Developer", principal.Role());
        Assert.Equal("Bat.Erdene", principal.DisplayName());
        // The Nomad role is its own claim, so IsInRole still means AD groups only.
        Assert.False(principal.IsInRole("Developer"));
    }

    [Fact]
    public void For_now_the_server_settings_let_every_Windows_user_in_as_Developer()
    {
        // Temporary (Auth/README.md): S-1-5-11 is Authenticated Users, in every Windows sign-in.
        var settings = new ConfigurationBuilder()
            .AddJsonFile(Path.Combine(BackendFolder(), "appsettings.json"), optional: false).Build();
        var groups = AuthGroups.From(settings);
        var anyone = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.Name, @"BDOM\Bat.Erdene"), new Claim(ClaimTypes.GroupSid, "S-1-5-11")], "Windows"));

        Assert.True(groups.CheckIsOn);
        Assert.True(groups.IsMember(anyone));
        Assert.Equal("Developer", groups.RoleOf(anyone));
        Assert.False(groups.IsMember(new ClaimsPrincipal(new ClaimsIdentity())));
    }

    private static string BackendFolder([CallerFilePath] string here = "") =>
        Path.GetFullPath(Path.Combine(Path.GetDirectoryName(here)!, "..", ".."));

    [Fact]
    public async Task RoleClaims_gives_a_non_member_no_role()
    {
        var principal = await new RoleClaims(On).TransformAsync(Windows(@"BDOM\Someone_Else"));

        Assert.Equal("", principal.Role());
    }
}

using System.Security.Claims;
using Microsoft.Extensions.Configuration;
using Nomad.Api.Auth;

namespace Nomad.Tests;

/// <summary>The group check and the settings reader, copied from Acquire with their tests.</summary>
public sealed class AllowedGroupAccessTests
{
    private const string Group = @"BDOM\Nomad_Users", SecondGroup = @"BDOM\Bek-Test-Group";

    private static ClaimsPrincipal Windows(string account, params string[] groups) =>
        new(new ClaimsIdentity(
            [new Claim(ClaimTypes.Name, account), .. groups.Select(g => new Claim(ClaimTypes.Role, g))], "Windows"));

    [Fact]
    public void No_group_configured_allows_everyone()
    {
        Assert.True(AllowedGroupAccess.IsAllowed(new ClaimsPrincipal(), []));
        Assert.True(AllowedGroupAccess.IsAllowed(null, ["  "]));
    }

    [Fact]
    public void A_member_of_any_configured_group_is_allowed()
    {
        Assert.True(AllowedGroupAccess.IsAllowed(Windows(@"BDOM\bek", SecondGroup), [Group, SecondGroup]));
        Assert.False(AllowedGroupAccess.IsAllowed(Windows(@"BDOM\other", @"BDOM\Someone_Else"), [Group, SecondGroup]));
    }

    [Fact]
    public void A_group_needs_an_authenticated_member()
    {
        var anonymous = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, Group)]));

        Assert.True(AllowedGroupAccess.IsAllowed(Windows(@"BDOM\jsmith", Group), [Group]));
        Assert.False(AllowedGroupAccess.IsAllowed(Windows(@"BDOM\other"), [Group]));
        Assert.False(AllowedGroupAccess.IsAllowed(anonymous, [Group]));
    }

    [Fact]
    public void A_group_Windows_cannot_resolve_means_not_a_member()
    {
        var user = new ClaimsPrincipal(new Throwing(new ClaimsIdentity([new Claim(ClaimTypes.Name, @"BDOM\x")], "Windows")));

        Assert.False(AllowedGroupAccess.IsAllowed(user, [Group]));
    }

    [Fact]
    public void Groups_are_trimmed_without_blanks_or_duplicates()
    {
        var configuration = Settings(new()
        {
            ["Auth:AccessGroups:0"] = $" {Group} ",
            ["Auth:AccessGroups:1"] = "",
            ["Auth:AccessGroups:2"] = SecondGroup,
            ["Auth:AccessGroups:3"] = Group.ToLowerInvariant(),
        });

        Assert.Equal([Group, SecondGroup], configuration.GetAllowedGroups(AuthConfiguration.AccessGroupsKey));
    }

    [Fact]
    public void Dot_prefix_means_a_local_group_on_this_computer()
    {
        var localGroup = $@"{Environment.MachineName}\Bek-Test-Group";
        var configuration = Settings(new()
        {
            ["Auth:ManagerGroups:0"] = @" .\Bek-Test-Group ",
            ["Auth:ManagerGroups:1"] = localGroup.ToLowerInvariant(),
            ["Auth:ManagerGroups:2"] = Group,
        });

        Assert.Equal([localGroup, Group], configuration.GetAllowedGroups(AuthConfiguration.ManagerGroupsKey));
    }

    [Fact]
    public void No_keys_means_no_groups()
    {
        var groups = AuthGroups.From(Settings([]));

        Assert.Empty(groups.Access);
        Assert.Empty(groups.Developer);
        Assert.Empty(groups.Manager);
    }

    private static IConfiguration Settings(Dictionary<string, string?> values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values).Build();

    /// <summary>A Windows identity whose group lookup fails, as with an unreachable domain.</summary>
    private sealed class Throwing(ClaimsIdentity identity) : ClaimsIdentity(identity)
    {
        public override bool HasClaim(Predicate<Claim> match) => throw new SystemException("trust broken");
        public override bool HasClaim(string type, string value) => throw new SystemException("trust broken");
    }
}

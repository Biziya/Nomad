using System.Security.Claims;
using Microsoft.Extensions.Logging.Abstractions;
using Nomad.Api.Auth;

namespace Nomad.Tests;

/// <summary>Groups written as SIDs, which groups a user matched, and the once-per-15-minutes sign-in log.</summary>
public sealed class SignInLogTests
{
    private const string UsersSid = "S-1-5-21-1111-2222-3333-1101", DevsSid = "S-1-5-21-1111-2222-3333-1102";

    private static ClaimsPrincipal Windows(params Claim[] claims) =>
        new(new ClaimsIdentity([new Claim(ClaimTypes.Name, @"BDOM\Bat.Erdene"), .. claims], "Windows"));

    private static Claim Sid(string sid) => new(ClaimTypes.GroupSid, sid);

    [Fact]
    public void A_group_written_as_a_SID_matches_the_tokens_group_SIDs()
    {
        Assert.True(AllowedGroupAccess.IsAllowed(Windows(Sid(UsersSid)), [UsersSid]));
        Assert.True(AllowedGroupAccess.IsAllowed(Windows(Sid(UsersSid)), [UsersSid.ToLowerInvariant()]));
        Assert.False(AllowedGroupAccess.IsAllowed(Windows(Sid(DevsSid)), [UsersSid]));
        // A SID is never looked up as a name.
        Assert.False(AllowedGroupAccess.IsAllowed(Windows(new Claim(ClaimTypes.Role, UsersSid)), [UsersSid]));
    }

    [Fact]
    public void Roles_work_with_SIDs_and_names_mixed()
    {
        var groups = new AuthGroups([UsersSid], [DevsSid], [@"BDOM\Nomad_Managers"]);

        Assert.Equal("Guest", groups.RoleOf(Windows(Sid(UsersSid))));
        Assert.Equal("Developer", groups.RoleOf(Windows(Sid(DevsSid))));
        Assert.Equal("Manager", groups.RoleOf(Windows(new Claim(ClaimTypes.Role, @"BDOM\Nomad_Managers"))));
        Assert.Null(groups.RoleOf(Windows(Sid("S-1-5-21-9"))));
    }

    [Fact]
    public void Matched_lists_only_the_configured_groups_the_user_is_in()
    {
        var groups = new AuthGroups([UsersSid], [@"BDOM\Nomad_Developers"], [@"BDOM\Nomad_Managers"]);
        var user = Windows(Sid(UsersSid), new Claim(ClaimTypes.Role, @"BDOM\Nomad_Developers"), Sid("S-1-5-32-545"));

        Assert.Equal([UsersSid, @"BDOM\Nomad_Developers"], groups.Matched(user));
    }

    private sealed class Clock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2026, 12, 19, 8, 0, 0, TimeSpan.Zero);
        public override DateTimeOffset GetUtcNow() => Now;
    }

    [Fact]
    public void A_sign_in_is_logged_once_per_15_minutes_or_when_the_role_changes()
    {
        var clock = new Clock();
        var log = new SignInLog(NullLogger<SignInLog>.Instance, clock);

        Assert.True(log.Record(@"BDOM\Bat.Erdene", "Developer", [DevsSid]));
        Assert.False(log.Record(@"bdom\bat.erdene", "Developer", [DevsSid]));
        clock.Now += TimeSpan.FromMinutes(14);
        Assert.False(log.Record(@"BDOM\Bat.Erdene", "Developer", [DevsSid]));
        Assert.True(log.Record(@"BDOM\Bat.Erdene", null, []));
        clock.Now += TimeSpan.FromMinutes(15);
        Assert.True(log.Record(@"BDOM\Bat.Erdene", null, []));
        Assert.True(log.Record(@"BDOM\Other", "Guest", [UsersSid]));
    }
}

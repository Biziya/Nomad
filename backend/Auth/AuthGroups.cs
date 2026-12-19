using System.Security.Claims;
using Nomad.Api.Data;

namespace Nomad.Api.Auth;

/// <summary>
/// The three AD group lists and the one place that reads them: who may use
/// Nomad (<see cref="IsMember"/>) and with which role (<see cref="RoleOf"/>).
/// A member of a Developer or Manager group also counts as a member.
/// </summary>
public sealed record AuthGroups(
    IReadOnlyList<string> Access,
    IReadOnlyList<string> Developer,
    IReadOnlyList<string> Manager)
{
    public static AuthGroups From(IConfiguration configuration) => new(
        configuration.GetAllowedGroups(AuthConfiguration.AccessGroupsKey),
        configuration.GetAllowedGroups(AuthConfiguration.DeveloperGroupsKey),
        configuration.GetAllowedGroups(AuthConfiguration.ManagerGroupsKey));

    /// <summary>False when no access group is set: then everyone signed in to Windows gets in.</summary>
    public bool CheckIsOn => Access.Count > 0;

    /// <summary>Signed in, and in an access, Developer or Manager group (always, while the check is off).</summary>
    public bool IsMember(ClaimsPrincipal user, ILogger? logger = null)
    {
        if (user.Identity is not { IsAuthenticated: true }) return false;
        // The local developer (Development, this computer only) is a member when it was given a role.
        if (user.IsLocalDeveloper()) return user.Role().Length > 0;
        return !CheckIsOn || AllowedGroupAccess.IsAllowed(user, [.. Access, .. Developer, .. Manager], logger);
    }

    /// <summary>Manager, Developer or Guest; null for a non-member.</summary>
    public string? RoleOf(ClaimsPrincipal user)
    {
        if (!IsMember(user)) return null;
        if (InAny(user, Manager)) return AppUser.Manager;
        if (InAny(user, Developer)) return AppUser.Developer;
        return AppUser.Guest;
    }

    /// <summary>The configured groups the user is in, for the sign-in log.</summary>
    public IReadOnlyList<string> Matched(ClaimsPrincipal user) =>
        [.. Access.Concat(Developer).Concat(Manager)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Where(group => AllowedGroupAccess.IsMember(user, group))];

    // IsAllowed treats an empty list as "everyone", so an empty list is checked first.
    private static bool InAny(ClaimsPrincipal user, IReadOnlyList<string> groups) =>
        groups.Count > 0 && AllowedGroupAccess.IsAllowed(user, groups);
}

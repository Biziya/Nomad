using System.Security.Claims;

namespace Nomad.Api.Auth;

/// <summary>
/// Website access by Active Directory group, copied from Acquire. A member of
/// any one of the groups is allowed. Membership comes from the Windows login
/// token that Negotiate (Kerberos/NTLM) proves: <see cref="ClaimsPrincipal.IsInRole"/>
/// on a WindowsPrincipal resolves DOMAIN\Group names, nested groups included.
/// A group may also be written as its SID (S-1-5-21-…), matched against the
/// token's group SIDs, so renaming the group does not break access.
/// A user added to a group must sign out of Windows and back in first.
/// See README.md in this folder for the whole flow.
/// </summary>
public static class AllowedGroupAccess
{
    /// <summary>
    /// True when no group is configured (the check is off), or when the user
    /// is authenticated and a member of at least one of <paramref name="groups"/>.
    /// With a <paramref name="logger"/>, a refusal and any group Windows cannot
    /// resolve (wrong name, e.g. a local server group written as BDOM\…) are
    /// logged as warnings.
    /// </summary>
    public static bool IsAllowed(
        ClaimsPrincipal? user,
        IReadOnlyCollection<string> groups,
        ILogger? logger = null)
    {
        var configured = groups.Where(group => !string.IsNullOrWhiteSpace(group)).ToArray();

        if (configured.Length == 0)
        {
            return true;
        }

        if (user?.Identity is not { IsAuthenticated: true })
        {
            return false;
        }

        if (configured.Any(group => IsMember(user, group.Trim(), logger)))
        {
            return true;
        }

        logger?.NotInAllowedGroup(user.Identity.Name, string.Join(", ", configured));

        return false;
    }

    /// <summary>The user is in <paramref name="group"/>, a DOMAIN\Group name or a SID.</summary>
    public static bool IsMember(ClaimsPrincipal user, string group, ILogger? logger = null)
    {
        if (group.StartsWith("S-1-", StringComparison.OrdinalIgnoreCase))
        {
            return user.HasClaim(claim =>
                claim.Type is ClaimTypes.GroupSid or ClaimTypes.PrimaryGroupSid
                && claim.Value.Equals(group, StringComparison.OrdinalIgnoreCase));
        }

        try
        {
            return user.IsInRole(group);
        }
        catch (SystemException exception)
        {
            // Windows could not resolve the group (domain unreachable, broken
            // trust, unknown name): it does not grant access, and the request
            // does not fail with 500. Other groups are still checked.
            logger?.GroupNotResolved(group, exception.Message);
            return false;
        }
    }
}

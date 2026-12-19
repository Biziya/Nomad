namespace Nomad.Api.Auth;

/// <summary>
/// The AD group settings. A domain group is written "BDOM\Group"; a local
/// group on the server the API runs on is written ".\Group".
/// See README.md in this folder.
/// </summary>
public static class AuthConfiguration
{
    /// <summary>Who may use Nomad at all. Empty turns the access check off.</summary>
    public const string AccessGroupsKey = "Auth:AccessGroups";

    /// <summary>Members are Developers (and may use Nomad).</summary>
    public const string DeveloperGroupsKey = "Auth:DeveloperGroups";

    /// <summary>Members are Managers (and may use Nomad). Manager wins over Developer.</summary>
    public const string ManagerGroupsKey = "Auth:ManagerGroups";

    /// <summary>
    /// The groups under <paramref name="key"/>, trimmed and without blanks or
    /// duplicates. ".\Group" becomes "{this computer's name}\Group".
    /// </summary>
    public static IReadOnlyList<string> GetAllowedGroups(this IConfiguration configuration, string key) =>
        configuration.GetSection(key)
            .GetChildren()
            .Select(child => child.Value?.Trim())
            .Where(group => !string.IsNullOrEmpty(group))
            .Select(group => ToMachineGroup(group!))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

    // A local group is named after its computer ("WEBSRV01\Bek-Test-Group");
    // ".\" lets the same setting work on any server.
    private static string ToMachineGroup(string group) =>
        group.StartsWith(@".\", StringComparison.Ordinal)
            ? $@"{Environment.MachineName}\{group[2..]}"
            : group;
}

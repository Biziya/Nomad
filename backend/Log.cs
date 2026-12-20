namespace Nomad.Api;

/// <summary>The API's log lines, built once at compile time instead of on every call.</summary>
internal static partial class Log
{
    [LoggerMessage(Level = LogLevel.Warning, Message = "Database unavailable for {Path}")]
    public static partial void DatabaseUnavailable(this ILogger logger, Exception error, PathString path);

    [LoggerMessage(Level = LogLevel.Warning,
        Message = "ConnectionStrings:Nomad is not set; running without a database. See README.")]
    public static partial void NoDatabase(this ILogger logger);

    // A list argument is written comma-separated, so this reads as before.
    [LoggerMessage(Level = LogLevel.Information, Message = "Database ready; applied {Count} new script(s): {Scripts}")]
    public static partial void DatabaseReady(this ILogger logger, int count, IReadOnlyList<string> scripts);

    [LoggerMessage(Level = LogLevel.Information, Message = "Database: {Database} on {Host}:{Port} as {User}")]
    public static partial void DatabaseTarget(this ILogger logger, string? database, string? host, int port, string? user);

    [LoggerMessage(Level = LogLevel.Error,
        Message = "Could not reach or update the database; /api/health will report 503.")]
    public static partial void DatabaseFailed(this ILogger logger, Exception error);

    [LoggerMessage(Level = LogLevel.Warning, Message = "{User} is not in any allowed group ({AllowedGroups}).")]
    public static partial void NotInAllowedGroup(this ILogger logger, string? user, string allowedGroups);

    [LoggerMessage(Level = LogLevel.Warning,
        Message = "Group {Group} could not be resolved by Windows ({Error}). Check its name and domain.")]
    public static partial void GroupNotResolved(this ILogger logger, string group, string error);

    [LoggerMessage(Level = LogLevel.Information,
        Message = "Nomad access limited to AD groups: access {Access}; Developer {Developer}; Manager {Manager}")]
    public static partial void AccessGroups(this ILogger logger,
        IReadOnlyList<string> access, IReadOnlyList<string> developer, IReadOnlyList<string> manager);

    [LoggerMessage(Level = LogLevel.Warning,
        Message = "Auth:AccessGroups is empty: the AD group access check is off. Developer {Developer}; Manager {Manager}")]
    public static partial void AccessCheckOffInDevelopment(this ILogger logger,
        IReadOnlyList<string> developer, IReadOnlyList<string> manager);

    [LoggerMessage(Level = LogLevel.Error,
        Message = "Auth:AccessGroups is empty: the AD group access check is OFF, so anyone signed in to Windows can use Nomad. "
            + "Set Auth__AccessGroups__0 (see backend/Auth/README.md). Developer {Developer}; Manager {Manager}")]
    public static partial void AccessCheckOff(this ILogger logger,
        IReadOnlyList<string> developer, IReadOnlyList<string> manager);

    [LoggerMessage(Level = LogLevel.Information, Message = "Sign-in: {User} matched [{Groups}], role {Role}")]
    public static partial void SignedIn(this ILogger logger, string user, string role, IReadOnlyList<string> groups);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sign-in refused: {User} is in none of Nomad's groups")]
    public static partial void SignInRefused(this ILogger logger, string user);

    [LoggerMessage(Level = LogLevel.Information, Message = "Websites allowed to call the API: {Origins}")]
    public static partial void SiteOrigins(this ILogger logger, IReadOnlyList<string> origins);

    [LoggerMessage(Level = LogLevel.Error,
        Message = "Cors:AllowedOrigins is empty: a site on another address cannot call the API. "
            + "Set it to the site's address, e.g. http://10.27.27.140:5175 (see README).")]
    public static partial void NoSiteOrigins(this ILogger logger);

    [LoggerMessage(Level = LogLevel.Warning,
        Message = "DEV AUTH BYPASS ENABLED — do not use outside local development. "
            + "Requests from this computer are signed in as Local Developer ({Role}); others use Windows sign-in.")]
    public static partial void DevAuthBypassEnabled(this ILogger logger, string role);
}

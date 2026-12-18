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

    [LoggerMessage(Level = LogLevel.Error,
        Message = "Could not reach or update the database; /api/health will report 503.")]
    public static partial void DatabaseFailed(this ILogger logger, Exception error);
}

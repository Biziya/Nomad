using System.Collections.Concurrent;

namespace Nomad.Api.Auth;

/// <summary>
/// Logs who signed in, the Nomad groups they matched and the role they got,
/// or that they were refused. Windows signs people in on every request, so
/// each account is logged once per 15 minutes, or again when its answer changes.
/// Never logs tokens or passwords.
/// </summary>
public sealed class SignInLog(ILogger<SignInLog> logger, TimeProvider? time = null)
{
    public static readonly TimeSpan Every = TimeSpan.FromMinutes(15);

    private readonly TimeProvider clock = time ?? TimeProvider.System;
    private readonly ConcurrentDictionary<string, (string Role, DateTimeOffset At)> last =
        new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Logs the sign-in unless the same answer was logged in the last 15 minutes; true when logged.</summary>
    public bool Record(string account, string? role, IReadOnlyList<string> matched)
    {
        var now = clock.GetUtcNow();
        var answer = role ?? "";
        if (last.TryGetValue(account, out var seen) && seen.Role == answer && now - seen.At < Every) return false;
        last[account] = (answer, now);
        if (role is null) logger.SignInRefused(account);
        else logger.SignedIn(account, role, matched);
        return true;
    }
}

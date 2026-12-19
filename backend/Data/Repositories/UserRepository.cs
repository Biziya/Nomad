using Dapper;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// The people who have used Nomad, by Windows account: the name to show and
/// when they were last seen. Roles come from AD groups; the role column is
/// no longer read.
/// </summary>
public sealed class UserRepository(Database database)
{
    /// <summary>
    /// Adds the account on its first visit, or moves last_seen on.
    /// Account names match whatever their case.
    /// </summary>
    public async Task SeenAsync(string account, string displayName, CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        await connection.ExecuteAsync(new CommandDefinition("""
            INSERT INTO app_users (account, display_name) VALUES (@account, @displayName)
            ON CONFLICT ((lower(account))) DO UPDATE SET last_seen = now()
            """, new { account, displayName }, cancellationToken: cancel));
    }
}

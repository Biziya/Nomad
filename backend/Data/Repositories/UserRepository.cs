using Dapper;

namespace Nomad.Api.Data.Repositories;

/// <summary>The people allowed in, by Windows account, and their role.</summary>
public sealed class UserRepository(Database database)
{
    /// <summary>
    /// The signed-in person's row, added as Guest on their first visit.
    /// Account names match whatever their case.
    /// </summary>
    public async Task<AppUser> SignInAsync(string account, string displayName, CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        return await connection.QuerySingleAsync<AppUser>(new CommandDefinition("""
            INSERT INTO app_users AS u (account, display_name) VALUES (@account, @displayName)
            ON CONFLICT ((lower(account))) DO UPDATE SET last_seen = now()
            RETURNING u.account, u.display_name AS DisplayName, u.role
            """, new { account, displayName }, cancellationToken: cancel));
    }

    /// <summary>Gives an account a role, adding the account if it is new.</summary>
    public async Task SetRoleAsync(string account, string role, CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        await connection.ExecuteAsync(new CommandDefinition("""
            INSERT INTO app_users (account, display_name, role) VALUES (@account, @account, @role)
            ON CONFLICT ((lower(account))) DO UPDATE SET role = EXCLUDED.role
            """, new { account, role }, cancellationToken: cancel));
    }
}

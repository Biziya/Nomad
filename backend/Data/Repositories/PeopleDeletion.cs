using Dapper;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Removed people → Delete for good. Only people who are already removed
/// (archived) can go; with them go their schedule cells and roster periods,
/// in one transaction. Their change_log rows stay, without the link, and one
/// row per person notes who deleted them. This can't be undone.
/// </summary>
public sealed class PeopleDeletion(Database database)
{
    private sealed record Person(int Id, string Name, string? WorkerId, bool Removed);

    /// <summary>Returns how many people were deleted.</summary>
    public async Task<int> DeleteAsync(IReadOnlyList<int> ids, string by, CancellationToken cancel = default)
    {
        var wanted = ids.Distinct().ToArray();
        if (wanted.Length == 0) throw new ChangeRefusedException("Choose the people to delete.");
        await using var connection = await database.OpenAsync(cancel);
        await using var tx = await connection.BeginTransactionAsync(cancel);
        var people = (await connection.QueryAsync<Person>("""
            SELECT id, btrim(surname || ' ' || given_name) AS name, worker_id AS workerid,
                   archived_at IS NOT NULL AS removed
              FROM employees WHERE id = ANY(@wanted) ORDER BY id FOR UPDATE
            """, new { wanted }, tx)).ToDictionary(p => p.Id);
        if (wanted.FirstOrDefault(id => !people.ContainsKey(id)) is var gone and > 0)
            throw new ChangeRefusedException($"Employee {gone} doesn't exist any more. Refresh and try again.");
        if (people.Values.FirstOrDefault(p => !p.Removed) is { } active)
            throw new ChangeRefusedException(
                $"{active.Name} isn't removed. Remove them and save first; only removed people can be deleted for good.");

        var args = new { wanted, by };
        await connection.ExecuteAsync("DELETE FROM schedule_entries WHERE employee_id = ANY(@wanted)", args, tx);
        await connection.ExecuteAsync("DELETE FROM roster_periods WHERE employee_id = ANY(@wanted)", args, tx);
        await connection.ExecuteAsync("UPDATE change_log SET employee_id = NULL WHERE employee_id = ANY(@wanted)", args, tx);
        var deleted = await connection.ExecuteAsync("DELETE FROM employees WHERE id = ANY(@wanted)", args, tx);
        await connection.ExecuteAsync("""
            INSERT INTO change_log (changed_by, what, summary)
            SELECT @by, 'person', 'Deleted for good: ' || name FROM unnest(@names) AS name
            """, new { by, names = people.Values.Select(p => $"{p.Name} ({p.WorkerId})").ToArray() }, tx);
        await tx.CommitAsync(cancel);
        return deleted;
    }
}

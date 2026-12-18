using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// The removal part of a Save, run last inside RosterWriter: restores
/// people, archives people, then archives empty teams and departments.
/// Nothing is deleted, so past schedules keep pointing at real rows.
/// </summary>
internal static class RosterRemovals
{
    /// <summary>Returns how many people were restored or removed.</summary>
    public static async Task<int> ApplyAsync(NpgsqlConnection connection, NpgsqlTransaction tx, RosterChanges roster)
    {
        var restores = roster.RestoredEmployees ?? [];
        foreach (var r in restores)
        {
            var restored = await connection.ExecuteAsync("""
                UPDATE employees e SET archived_at = NULL, team_id = t.id, updated_at = now()
                  FROM teams t JOIN departments d ON d.id = t.department_id
                 WHERE e.id = @Id AND e.archived_at IS NOT NULL
                   AND d.name = @Department AND t.name = @Team
                   AND t.archived_at IS NULL AND d.archived_at IS NULL
                """, r, tx);
            if (restored == 0)
                throw new ChangeRefusedException(
                    $"Couldn't restore employee {r.Id}: they are back already, or team {r.Department} / {r.Team} " +
                    "doesn't exist. Refresh and try again.");
        }

        // RosterWriter has already locked these people and checked them against the screen.
        var removals = roster.RemovedEmployees ?? [];
        await connection.ExecuteAsync(
            "UPDATE employees SET archived_at = now(), updated_at = now() WHERE id = ANY(@ids::int[])",
            new { ids = removals.Select(r => r.Id).ToArray() }, tx);

        foreach (var team in roster.RemovedTeams ?? [])
        {
            var people = await connection.ExecuteScalarAsync<int>("""
                SELECT count(*) FROM employees e
                  JOIN teams t ON t.id = e.team_id
                  JOIN departments d ON d.id = t.department_id
                 WHERE d.name = @Department AND t.name = @Name
                   AND e.archived_at IS NULL AND t.archived_at IS NULL AND d.archived_at IS NULL
                """, team, tx);
            if (people > 0)
                throw new ChangeRefusedException(
                    $"Team {team.Department} / {team.Name} has people now. Refresh and try again.");
            var archived = await connection.ExecuteAsync("""
                UPDATE teams t SET archived_at = now() FROM departments d
                 WHERE d.id = t.department_id AND d.name = @Department AND t.name = @Name
                   AND t.archived_at IS NULL AND d.archived_at IS NULL
                """, team, tx);
            if (archived == 0)
                throw new ChangeRefusedException($"Team {team.Department} / {team.Name} doesn't exist any more.");
        }

        foreach (var name in roster.RemovedDepartments ?? [])
        {
            var teams = await connection.ExecuteScalarAsync<int>("""
                SELECT count(*) FROM teams t JOIN departments d ON d.id = t.department_id
                 WHERE d.name = @name AND t.archived_at IS NULL AND d.archived_at IS NULL
                """, new { name }, tx);
            if (teams > 0) throw new ChangeRefusedException($"Department {name} still has teams.");
            var archived = await connection.ExecuteAsync(
                "UPDATE departments SET archived_at = now() WHERE name = @name AND archived_at IS NULL", new { name }, tx);
            if (archived == 0) throw new ChangeRefusedException($"Department {name} doesn't exist any more.");
        }
        return restores.Count + removals.Count;
    }
}

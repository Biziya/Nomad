using System.Globalization;
using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>Called under the roster lock, before and after applying the other team edits.</summary>
internal static class RosterOrderWriter
{
    private sealed record Department(int Id, string Name);
    private sealed record Team(int Id, string Department, string Name, Array Ids)
    {
        public int[] People => (int[])Ids;
    }

    private static async Task<(List<Department> Departments, List<Team> Teams)> ReadAsync(
        NpgsqlConnection connection, NpgsqlTransaction tx)
    {
        using var rows = await connection.QueryMultipleAsync("""
            SELECT id, name FROM departments WHERE archived_at IS NULL ORDER BY sort_order, id;
            SELECT t.id, d.name AS department, t.name,
                   ARRAY(SELECT e.id FROM employees e WHERE e.team_id = t.id AND e.archived_at IS NULL
                         ORDER BY e.sort_order, e.id) AS ids
              FROM teams t JOIN departments d ON t.department_id = d.id
             WHERE t.archived_at IS NULL AND d.archived_at IS NULL
             ORDER BY d.sort_order, d.id, t.sort_order, t.id;
            """, transaction: tx);
        return ((await rows.ReadAsync<Department>()).AsList(), (await rows.ReadAsync<Team>()).AsList());
    }

    public static async Task CheckAsync(NpgsqlConnection connection, NpgsqlTransaction tx, RosterOrder before)
    {
        var (departments, teams) = await ReadAsync(connection, tx);
        if (!departments.Select(d => d.Name).SequenceEqual(before.Departments) ||
            teams.Count != before.Teams.Length || teams.Zip(before.Teams).Any(pair =>
                pair.First.Department != pair.Second.Department || pair.First.Name != pair.Second.Name ||
                !pair.First.People.Select(id => id.ToString(CultureInfo.InvariantCulture)).SequenceEqual(pair.Second.People)))
            throw new ChangeRefusedException("The schedule order changed. Refresh and try again.");
    }

    public static async Task SaveAsync(NpgsqlConnection connection, NpgsqlTransaction tx, RosterOrder after,
        Dictionary<string, int> newIds)
    {
        var (departments, teams) = await ReadAsync(connection, tx);
        var byName = departments.ToDictionary(d => d.Name, d => d.Id);
        var byTeam = teams.ToDictionary(t => (t.Department, t.Name));
        var departmentIds = new List<int>();
        var teamIds = new List<int>();
        var employeeIds = new List<int>();
        const string error = "The order must include each department, team and worker once in their own group.";
        foreach (var name in after.Departments)
        {
            if (!byName.Remove(name, out var id)) throw new ChangeRefusedException(error);
            departmentIds.Add(id);
        }
        foreach (var group in after.Teams)
        {
            if (!byTeam.Remove((group.Department, group.Name), out var team))
                throw new ChangeRefusedException(error);
            teamIds.Add(team.Id);
            var remaining = team.People.ToHashSet();
            foreach (var key in group.People)
            {
                if (!newIds.TryGetValue(key, out var id))
                    _ = int.TryParse(key, NumberStyles.None, CultureInfo.InvariantCulture, out id);
                if (!remaining.Remove(id)) throw new ChangeRefusedException(error);
                employeeIds.Add(id);
            }
            if (remaining.Count != 0) throw new ChangeRefusedException(error);
        }
        if (byName.Count + byTeam.Count != 0) throw new ChangeRefusedException(error);
        await connection.ExecuteAsync("""
            UPDATE departments SET sort_order = p.pos FROM unnest(@deps::int[]) WITH ORDINALITY p(key, pos)
             WHERE id = p.key AND sort_order <> p.pos;
            UPDATE teams SET sort_order = p.pos FROM unnest(@units::int[]) WITH ORDINALITY p(key, pos)
             WHERE id = p.key AND sort_order <> p.pos;
            UPDATE employees SET sort_order = p.pos FROM unnest(@people::int[]) WITH ORDINALITY p(key, pos)
             WHERE id = p.key AND sort_order <> p.pos;
            """, new { deps = departmentIds.ToArray(), units = teamIds.ToArray(), people = employeeIds.ToArray() }, tx);
    }
}

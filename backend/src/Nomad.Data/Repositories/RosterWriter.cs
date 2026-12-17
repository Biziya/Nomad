using Dapper;
using Npgsql;

namespace Nomad.Data.Repositories;

/// <summary>
/// The team part of a Save, run inside ChangesRepository's transaction:
/// checks edited people against what the screen showed, then adds
/// departments, renames, adds teams, adds people and applies edits.
/// Every refusal says what is wrong in plain words; nothing is written.
/// </summary>
internal static class RosterWriter
{
    private sealed record Row(
        int Id, string Department, string Team, string Surname, string GivenName, string RegisterNo, string? WorkPhone)
    {
        public PersonValues Values => new(Department, Team, Surname, GivenName, RegisterNo, WorkPhone);
    }

    /// <summary>Returns the new people's ids by their screen key, and how many people changed.</summary>
    public static async Task<(IReadOnlyDictionary<string, int> NewIds, int People)> ApplyAsync(
        NpgsqlConnection connection, NpgsqlTransaction tx, RosterChanges? roster)
    {
        var newIds = new Dictionary<string, int>();
        if (roster is null || roster.IsEmpty) return (newIds, 0);
        // One team change at a time, so names can't clash between two saves.
        await connection.ExecuteAsync("LOCK TABLE departments, teams IN EXCLUSIVE MODE", transaction: tx);

        var edits = roster.EmployeeEdits ?? [];
        await CheckEditsAsync(connection, tx, edits);

        foreach (var name in roster.Departments ?? [])
        {
            await RefuseIfAsync(connection, tx, "SELECT EXISTS (SELECT 1 FROM departments WHERE upper(name) = upper(@name))",
                new { name }, $"Department {name} already exists.");
            await connection.ExecuteAsync("""
                INSERT INTO departments (name, sort_order)
                SELECT @name, coalesce(max(sort_order), 0) + 10 FROM departments
                """, new { name }, tx);
        }

        foreach (var r in roster.Renames ?? [])
        {
            var team = r.Kind == "team";
            var what = team ? $"Team {r.Department} / {r.From}" : $"Department {r.From}";
            await RefuseIfAsync(connection, tx, team
                    ? """
                      SELECT EXISTS (SELECT 1 FROM teams t JOIN departments d ON d.id = t.department_id
                                      WHERE d.name = @Department AND upper(t.name) = upper(@To) AND t.name <> @From)
                      """
                    : "SELECT EXISTS (SELECT 1 FROM departments WHERE upper(name) = upper(@To) AND name <> @From)",
                r, team ? $"Team {r.Department} / {r.To} already exists." : $"Department {r.To} already exists.");
            var renamed = await connection.ExecuteAsync(team
                ? """
                  UPDATE teams t SET name = @To FROM departments d
                   WHERE d.id = t.department_id AND d.name = @Department AND t.name = @From
                  """
                : "UPDATE departments SET name = @To WHERE name = @From", r, tx);
            if (renamed == 0) throw new ChangeRefusedException($"{what} doesn't exist any more. Refresh and try again.");
        }

        foreach (var t in roster.Teams ?? [])
        {
            await RefuseIfAsync(connection, tx, """
                SELECT EXISTS (SELECT 1 FROM teams t JOIN departments d ON d.id = t.department_id
                                WHERE d.name = @Department AND upper(t.name) = upper(@Name))
                """, t, $"Team {t.Department} / {t.Name} already exists.");
            var added = await connection.ExecuteAsync(
                "INSERT INTO teams (department_id, name) SELECT id, @Name FROM departments WHERE name = @Department", t, tx);
            if (added == 0) throw new ChangeRefusedException($"Department {t.Department} doesn't exist.");
        }

        foreach (var person in roster.NewEmployees ?? [])
        {
            var v = person.Values;
            await RefuseIfAsync(connection, tx, "SELECT EXISTS (SELECT 1 FROM employees WHERE register_no = @RegisterNo)",
                v, $"Register number {v.RegisterNo} is already used.");
            var id = await connection.ExecuteScalarAsync<int?>("""
                INSERT INTO employees (team_id, surname, given_name, register_no, work_phone)
                SELECT t.id, @Surname, @GivenName, @RegisterNo, NULLIF(btrim(@WorkPhone), '')
                  FROM teams t JOIN departments d ON d.id = t.department_id
                 WHERE d.name = @Department AND t.name = @Team
                RETURNING id
                """, v, tx);
            newIds[person.Key] = id ?? throw new ChangeRefusedException($"Team {v.Department} / {v.Team} doesn't exist.");
        }

        foreach (var edit in edits)
        {
            var v = edit.After;
            await RefuseIfAsync(connection, tx,
                "SELECT EXISTS (SELECT 1 FROM employees WHERE register_no = @RegisterNo AND id <> @Id)",
                new { v.RegisterNo, edit.Id }, $"Register number {v.RegisterNo} is already used.");
            var updated = await connection.ExecuteAsync("""
                UPDATE employees e
                   SET team_id = t.id, surname = @Surname, given_name = @GivenName, register_no = @RegisterNo,
                       work_phone = NULLIF(btrim(@WorkPhone), ''), updated_at = now()
                  FROM teams t JOIN departments d ON d.id = t.department_id
                 WHERE e.id = @Id AND d.name = @Department AND t.name = @Team
                """, new { edit.Id, v.Department, v.Team, v.Surname, v.GivenName, v.RegisterNo, v.WorkPhone }, tx);
            if (updated == 0) throw new ChangeRefusedException($"Team {v.Department} / {v.Team} doesn't exist.");
        }
        return (newIds, newIds.Count + edits.Count);
    }

    // Locks the edited people and compares them with what the screen showed.
    private static async Task CheckEditsAsync(NpgsqlConnection connection, NpgsqlTransaction tx, IReadOnlyList<EmployeeEdit> edits)
    {
        if (edits.Count == 0) return;
        var rows = (await connection.QueryAsync<Row>("""
            SELECT e.id, d.name AS department, t.name AS team, e.surname, e.given_name AS givenname,
                   e.register_no AS registerno, e.work_phone AS workphone
              FROM employees e
              JOIN teams t ON t.id = e.team_id
              JOIN departments d ON d.id = t.department_id
             WHERE e.id = ANY(@ids::int[]) AND e.archived_at IS NULL
             ORDER BY e.id
               FOR UPDATE OF e
            """, new { ids = edits.Select(e => e.Id).ToArray() }, tx)).ToDictionary(r => r.Id);

        if (edits.FirstOrDefault(e => !rows.ContainsKey(e.Id)) is { } gone)
            throw new ChangeRefusedException($"Employee {gone.Id} was removed or doesn't exist. Refresh and try again.");
        var stale = edits.Where(e => !Same(rows[e.Id].Values, e.Before)).Select(e => e.Id).ToList();
        if (stale.Count > 0) throw new ConflictException([], stale);
    }

    private static bool Same(PersonValues a, PersonValues b) =>
        a with { WorkPhone = Phone(a.WorkPhone) } == b with { WorkPhone = Phone(b.WorkPhone) };

    private static string Phone(string? phone) => phone?.Trim() ?? "";

    private static async Task RefuseIfAsync(
        NpgsqlConnection connection, NpgsqlTransaction tx, string sql, object args, string message)
    {
        if (await connection.ExecuteScalarAsync<bool>(sql, args, tx)) throw new ChangeRefusedException(message);
    }
}

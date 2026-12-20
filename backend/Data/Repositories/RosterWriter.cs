using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// The team part of a Save, run inside ChangesRepository's transaction:
/// checks edited people against what the screen showed, then adds
/// departments, renames, adds teams, adds people, applies edits, then
/// removals (RosterRemovals).
/// Every refusal says what is wrong in plain words; nothing is written.
/// </summary>
internal static class RosterWriter
{
    private sealed record Owner(string Name, bool Removed);

    private sealed record Row(
        int Id, string Department, string Team, string Surname, string GivenName, string? WorkerId, string? WorkPhone,
        string? Roster, string? CycleStart, string? JobTitle, string? RegisterNo)
    {
        public PersonValues Values =>
            new(Department, Team, Surname, GivenName, WorkerId, WorkPhone, Roster, CycleStart, JobTitle, RegisterNo);
    }

    /// <summary>Returns the new people's ids by their screen key, and how many people changed.</summary>
    public static async Task<(IReadOnlyDictionary<string, int> NewIds, int People)> ApplyAsync(
        NpgsqlConnection connection, NpgsqlTransaction tx, RosterChanges? roster)
    {
        var newIds = new Dictionary<string, int>();
        if (roster is null || roster.IsEmpty) return (newIds, 0);
        // One team change at a time, so names can't clash between two saves.
        await connection.ExecuteAsync("LOCK TABLE departments, teams IN EXCLUSIVE MODE", transaction: tx);

        if (roster.Order is { } order)
            await RosterOrderWriter.CheckAsync(connection, tx, order.Before);

        var edits = roster.EmployeeEdits ?? [];
        var removals = roster.RemovedEmployees ?? [];
        await CheckPeopleAsync(connection, tx,
            edits.Select(e => (e.Id, e.Before)).Concat(removals.Select(r => (r.Id, r.Before))).ToList());

        foreach (var name in roster.Departments ?? [])
        {
            await RefuseIfAsync(connection, tx, "SELECT EXISTS (SELECT 1 FROM departments WHERE upper(name) = upper(@name) AND archived_at IS NULL)",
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
                                      WHERE d.name = @Department AND upper(t.name) = upper(@To) AND t.name <> @From
                                        AND t.archived_at IS NULL AND d.archived_at IS NULL)
                      """
                    : "SELECT EXISTS (SELECT 1 FROM departments WHERE upper(name) = upper(@To) AND name <> @From AND archived_at IS NULL)",
                r, team ? $"Team {r.Department} / {r.To} already exists." : $"Department {r.To} already exists.");
            var renamed = await connection.ExecuteAsync(team
                ? """
                  UPDATE teams t SET name = @To FROM departments d
                   WHERE d.id = t.department_id AND d.name = @Department AND t.name = @From
                     AND t.archived_at IS NULL AND d.archived_at IS NULL
                  """
                : "UPDATE departments SET name = @To WHERE name = @From AND archived_at IS NULL", r, tx);
            if (renamed == 0) throw new ChangeRefusedException($"{what} doesn't exist any more. Refresh and try again.");
        }

        foreach (var t in roster.Teams ?? [])
        {
            await RefuseIfAsync(connection, tx, """
                SELECT EXISTS (SELECT 1 FROM teams t JOIN departments d ON d.id = t.department_id
                                WHERE d.name = @Department AND upper(t.name) = upper(@Name)
                                  AND t.archived_at IS NULL AND d.archived_at IS NULL)
                """, t, $"Team {t.Department} / {t.Name} already exists.");
            var added = await connection.ExecuteAsync(
                "INSERT INTO teams (department_id, name, sort_order) SELECT id, @Name, (SELECT coalesce(max(sort_order), 0) + 1 FROM teams) FROM departments WHERE name = @Department AND archived_at IS NULL", t, tx);
            if (added == 0) throw new ChangeRefusedException($"Department {t.Department} doesn't exist.");
        }

        foreach (var person in roster.NewEmployees ?? [])
        {
            var v = person.Values;
            await RefuseRegisterAsync(connection, tx, v.WorkerId, 0);
            await RefuseRegisterNoAsync(connection, tx, v.RegisterNo, 0);
            var id = await connection.ExecuteScalarAsync<int?>("""
                INSERT INTO employees (team_id, surname, given_name, worker_id, work_phone, roster, cycle_start, job_title, register_no, sort_order)
                SELECT t.id, @Surname, @GivenName, NULLIF(btrim(@WorkerId), ''), NULLIF(btrim(@WorkPhone), ''),
                       NULLIF(@Roster, ''), NULLIF(@CycleStart, '')::date, NULLIF(btrim(@JobTitle), ''),
                       NULLIF(upper(btrim(@RegisterNo)), ''),
                       (SELECT coalesce(max(sort_order), 0) + 1 FROM employees)
                  FROM teams t JOIN departments d ON d.id = t.department_id
                 WHERE d.name = @Department AND t.name = @Team AND t.archived_at IS NULL AND d.archived_at IS NULL
                RETURNING id
                """, v, tx);
            newIds[person.Key] = id ?? throw new ChangeRefusedException($"Team {v.Department} / {v.Team} doesn't exist.");
            await RosterPeriods.StartAsync(connection, tx, id.Value, v.Roster, v.CycleStart);
        }

        foreach (var edit in edits)
        {
            var v = edit.After;
            await RefuseRegisterAsync(connection, tx, v.WorkerId, edit.Id);
            await RefuseRegisterNoAsync(connection, tx, v.RegisterNo, edit.Id);
            var updated = await connection.ExecuteAsync("""
                UPDATE employees e
                   SET team_id = t.id, surname = @Surname, given_name = @GivenName, worker_id = NULLIF(btrim(@WorkerId), ''),
                       work_phone = NULLIF(btrim(@WorkPhone), ''), job_title = NULLIF(btrim(@JobTitle), ''),
                       register_no = NULLIF(upper(btrim(@RegisterNo)), ''),
                       roster = NULLIF(@Roster, ''), cycle_start = NULLIF(@CycleStart, '')::date, updated_at = now()
                  FROM teams t JOIN departments d ON d.id = t.department_id
                 WHERE e.id = @Id AND d.name = @Department AND t.name = @Team
                   AND t.archived_at IS NULL AND d.archived_at IS NULL
                """, new
            {
                edit.Id,
                v.Department,
                v.Team,
                v.Surname,
                v.GivenName,
                v.WorkerId,
                v.WorkPhone,
                v.Roster,
                v.CycleStart,
                v.JobTitle,
                v.RegisterNo
            }, tx);
            if (updated == 0) throw new ChangeRefusedException($"Team {v.Department} / {v.Team} doesn't exist.");
            if (Norm(v.Roster) != Norm(edit.Before.Roster) || Norm(v.CycleStart) != Norm(edit.Before.CycleStart))
                await RosterPeriods.StartAsync(connection, tx, edit.Id, v.Roster, v.CycleStart);
        }
        var removed = await RosterRemovals.ApplyAsync(connection, tx, roster);
        if (roster.Order is { } change)
            await RosterOrderWriter.SaveAsync(connection, tx, change.After, newIds);
        return (newIds, newIds.Count + edits.Count + removed);
    }

    private static string Norm(string? value) => value ?? "";

    // A worker ID can't be reused, not even one of a removed person.
    private static async Task RefuseRegisterAsync(NpgsqlConnection connection, NpgsqlTransaction tx, string? register, int id)
    {
        if (string.IsNullOrWhiteSpace(register)) return;
        register = register.Trim();
        var owner = await connection.QueryFirstOrDefaultAsync<Owner>("""
            SELECT surname || ' ' || given_name AS name, archived_at IS NOT NULL AS removed
              FROM employees WHERE worker_id = @register AND id <> @id
            """, new { register, id }, tx);
        if (owner is { } o)
            throw new ChangeRefusedException(o.Removed
                ? $"Worker ID {register} belongs to removed person {o.Name}. Restore them instead."
                : $"Worker ID {register} is already used.");
    }

    // A register number is unique too, removed people included; empty is fine.
    private static async Task RefuseRegisterNoAsync(NpgsqlConnection connection, NpgsqlTransaction tx, string? registerNo, int id)
    {
        var number = registerNo?.Trim().ToUpperInvariant() ?? "";
        if (number == "") return;
        var owner = await connection.QueryFirstOrDefaultAsync<Owner>("""
            SELECT btrim(surname || ' ' || given_name) AS name, archived_at IS NOT NULL AS removed
              FROM employees WHERE register_no = @number AND id <> @id
            """, new { number, id }, tx);
        if (owner is { } o)
            throw new ChangeRefusedException($"Register No {number} already belongs to {(o.Removed ? "removed person " : "")}{o.Name}.");
    }

    // Locks the edited or removed people and compares them with what the screen showed.
    private static async Task CheckPeopleAsync(
        NpgsqlConnection connection, NpgsqlTransaction tx, List<(int Id, PersonValues Before)> edits)
    {
        if (edits.Count == 0) return;
        var rows = (await connection.QueryAsync<Row>("""
            SELECT e.id, d.name AS department, t.name AS team, e.surname, e.given_name AS givenname,
                   e.worker_id AS workerid, e.work_phone AS workphone,
                   e.roster, to_char(e.cycle_start, 'YYYY-MM-DD') AS cyclestart, e.job_title AS jobtitle,
                   e.register_no AS registerno
              FROM employees e
              JOIN teams t ON t.id = e.team_id
              JOIN departments d ON d.id = t.department_id
             WHERE e.id = ANY(@ids::int[]) AND e.archived_at IS NULL
             ORDER BY e.id
               FOR UPDATE OF e
            """, new { ids = edits.Select(e => e.Id).ToArray() }, tx)).ToDictionary(r => r.Id);

        if (edits.Where(e => !rows.ContainsKey(e.Id)).Select(e => (int?)e.Id).FirstOrDefault() is { } gone)
            throw new ChangeRefusedException($"Employee {gone} was removed or doesn't exist. Refresh and try again.");
        var stale = edits.Where(e => !Same(rows[e.Id].Values, e.Before)).Select(e => e.Id).ToList();
        if (stale.Count > 0) throw new ConflictException([], stale);
    }

    // Empty and missing mean the same for the phone, roster, cycle start and job title.
    private static bool Same(PersonValues a, PersonValues b) => Plain(a) == Plain(b);

    private static PersonValues Plain(PersonValues v) =>
        v with { WorkerId = Text(v.WorkerId), WorkPhone = Text(v.WorkPhone), Roster = Text(v.Roster), CycleStart = Text(v.CycleStart), JobTitle = Text(v.JobTitle),
            RegisterNo = Text(v.RegisterNo).ToUpperInvariant() };

    private static string Text(string? value) => value?.Trim() ?? "";

    private static async Task RefuseIfAsync(
        NpgsqlConnection connection, NpgsqlTransaction tx, string sql, object args, string message)
    {
        if (await connection.ExecuteScalarAsync<bool>(sql, args, tx)) throw new ChangeRefusedException(message);
    }
}

using System.Text.Json;
using Dapper;
using Nomad.Api.Timesheet;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Previews and saves department timesheets. A save is one transaction:
/// codes from the legend, the department and its General team if missing,
/// new and updated people, every day of the file's range for every person in
/// it, and the import record with what it changed (TimesheetUndo). All of it
/// lands, or none of it. A day equal to the person's roster stores nothing;
/// any other value, an empty cell too, is stored as an exception.
/// </summary>
public sealed class TimesheetImportRepository(Database database, IReadOnlyList<AllowanceRule>? rules = null)
{
    private const string GeneralTeam = "General";
    private readonly IReadOnlyList<AllowanceRule> rules = rules ?? [];

    /// <summary>The preview of the file with the user's edits over it (by Excel row).</summary>
    public async Task<TimesheetPreview> PreviewAsync(TimesheetFile file, string? department,
        IReadOnlyDictionary<int, RowEdit>? edits, CancellationToken cancel = default)
    {
        file = TimesheetEdits.Apply(file, edits);
        await using var connection = await database.OpenAsync(cancel);
        return TimesheetCheck.Build(file, await LoadAsync(connection, null), rules, department);
    }

    public async Task<TimesheetSaveResult> SaveAsync(TimesheetFile file, string department,
        IReadOnlyDictionary<int, RowEdit>? edits, string savedBy, CancellationToken cancel = default)
    {
        file = TimesheetEdits.Apply(file, edits);
        if (file.HasErrors) throw new TimesheetRefusedException(Errors(file.Problems));
        await using var connection = await database.OpenAsync(cancel);
        await using var tx = await connection.BeginTransactionAsync(cancel);
        // One import or team change at a time; saves of the same people wait (they lock employee rows).
        await connection.ExecuteAsync("LOCK TABLE departments, teams, employees, shift_codes IN EXCLUSIVE MODE", transaction: tx);
        var check = TimesheetCheck.Build(file, await LoadAsync(connection, tx), rules, department);
        if (check.Counts.Errors > 0) throw new TimesheetRefusedException(Errors(check.Problems));
        if (check.Department is not { } chosen) throw new TimesheetRefusedException(
            [new(TimesheetProblem.Error, "Choose the department for new people.")]);

        var undo = new TimesheetUndo.Data([], [], [], [], null, null);
        await SaveCodesAsync(connection, tx, check.Codes, undo);
        var team = await TeamAsync(connection, tx, chosen, undo);
        var ids = await SavePeopleAsync(connection, tx, check.People, team, undo);
        await SaveDaysAsync(connection, tx, file, check.People.Where(p => p.Imported).ToList(), ids, savedBy, undo);

        var counts = check.Counts;
        var id = await connection.ExecuteScalarAsync<long>("""
            INSERT INTO timesheet_imports (file_name, sheet_name, department, first_day, last_day, imported_by,
                people_added, people_updated, people_unchanged, people_skipped, days_saved, warnings, undo)
            VALUES (@FileName, @Sheet, @chosen, @First::date, @Last::date, @savedBy,
                @New, @Update, @Same, @Skipped, @Days, @Warnings, @undo::jsonb)
            RETURNING id
            """, new
        {
            file.FileName, file.Sheet, chosen, First = check.First, Last = check.Last, savedBy,
            counts.New, counts.Update, counts.Same, counts.Skipped, counts.Days, counts.Warnings,
            undo = JsonSerializer.Serialize(undo),
        }, tx);
        await tx.CommitAsync(cancel);
        return new TimesheetSaveResult(id, check.First, check.Last, counts.New + counts.Update + counts.Same,
            counts.New, counts.Update, counts.Same, counts.Skipped, counts.Days, counts.Warnings);
    }

    /// <summary>The latest import, or null when there has been none.</summary>
    public async Task<TimesheetImportInfo?> LastAsync(CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        return await connection.QueryFirstOrDefaultAsync<TimesheetImportInfo>(new CommandDefinition("""
            SELECT id, file_name AS FileName, sheet_name AS Sheet, department, first_day::text AS First,
                   last_day::text AS Last, imported_by AS ImportedBy, imported_at AS ImportedAt,
                   people_added AS Added, people_updated AS Updated, people_unchanged AS Unchanged,
                   people_skipped AS Skipped, days_saved AS Days, warnings, undone_at IS NULL AS CanUndo
              FROM timesheet_imports ORDER BY id DESC LIMIT 1
            """, cancellationToken: cancel));
    }

    public Task UndoAsync(long id, string undoneBy, CancellationToken cancel = default) =>
        TimesheetUndo.RunAsync(database, id, undoneBy, cancel);

    private static List<TimesheetProblem> Errors(IEnumerable<TimesheetProblem> problems) =>
        problems.Where(p => p.Level == TimesheetProblem.Error).ToList();

    private static async Task<TimesheetDatabase> LoadAsync(NpgsqlConnection connection, NpgsqlTransaction? tx)
    {
        var people = await connection.QueryAsync<KnownPerson>("""
            SELECT e.id, e.worker_id AS RegisterNo, e.given_name AS GivenName, e.surname, e.job_title AS JobTitle,
                   d.name AS Department, t.name AS Team, e.archived_at IS NOT NULL AS Removed
              FROM employees e JOIN teams t ON t.id = e.team_id JOIN departments d ON d.id = t.department_id
             WHERE NULLIF(btrim(e.worker_id), '') IS NOT NULL
            """, transaction: tx);
        var codes = await connection.QueryAsync<KnownCode>(
            "SELECT code, name_mn AS NameMn, name_en AS NameEn, color FROM shift_codes ORDER BY sort_order, code", transaction: tx);
        var departments = await connection.QueryAsync<string>(
            "SELECT name FROM departments WHERE archived_at IS NULL ORDER BY sort_order, name", transaction: tx);
        return new TimesheetDatabase(people.AsList(), codes.AsList(), departments.AsList());
    }

    // New legend codes and unknown day codes are added after the others; changed legend texts replace the old ones.
    private static async Task SaveCodesAsync(NpgsqlConnection connection, NpgsqlTransaction tx,
        IReadOnlyList<PreviewCode> codes, TimesheetUndo.Data undo)
    {
        var old = (await connection.QueryAsync<KnownCode>(
            "SELECT code, name_mn AS NameMn, name_en AS NameEn, color FROM shift_codes", transaction: tx)).ToDictionary(c => c.Code);
        foreach (var code in codes.Where(c => c.Status is PreviewCode.New or PreviewCode.Unknown))
        {
            await connection.ExecuteAsync("""
                INSERT INTO shift_codes (code, name_mn, name_en, color, sort_order)
                SELECT @Code, @NameMn, @NameEn, @Color, coalesce(max(sort_order), 0) + 10 FROM shift_codes
                """, code, tx);
            undo.Codes.Add(new(code.Code, true, null, null, code.NameMn, code.NameEn));
        }
        foreach (var code in codes.Where(c => c.Status == PreviewCode.Updated))
        {
            await connection.ExecuteAsync("UPDATE shift_codes SET name_mn = @NameMn, name_en = @NameEn WHERE code = @Code", code, tx);
            undo.Codes.Add(new(code.Code, false, old[code.Code].NameMn, old[code.Code].NameEn, code.NameMn, code.NameEn));
        }
    }

    // The chosen department's General team, made if missing.
    private static async Task<int> TeamAsync(NpgsqlConnection connection, NpgsqlTransaction tx, string department,
        TimesheetUndo.Data undo)
    {
        var departmentId = await connection.QueryFirstOrDefaultAsync<int?>(
            "SELECT id FROM departments WHERE upper(name) = upper(@department) AND archived_at IS NULL", new { department }, tx);
        if (departmentId is null)
        {
            departmentId = await connection.ExecuteScalarAsync<int>("""
                INSERT INTO departments (name, sort_order)
                SELECT @department, coalesce(max(sort_order), 0) + 10 FROM departments RETURNING id
                """, new { department }, tx);
            undo.Department = departmentId;
        }
        var teamId = await connection.QueryFirstOrDefaultAsync<int?>(
            "SELECT id FROM teams WHERE department_id = @departmentId AND upper(name) = upper(@GeneralTeam) AND archived_at IS NULL",
            new { departmentId, GeneralTeam }, tx);
        if (teamId is { } existing) return existing;
        var made = await connection.ExecuteScalarAsync<int>(
            "INSERT INTO teams (department_id, name, sort_order) SELECT @departmentId, @GeneralTeam, coalesce(max(sort_order), 0) + 1 FROM teams RETURNING id", new { departmentId, GeneralTeam }, tx);
        undo.Team = made;
        return made;
    }

    // Returns each imported person's id by employee code.
    private static async Task<Dictionary<string, int>> SavePeopleAsync(NpgsqlConnection connection, NpgsqlTransaction tx,
        IReadOnlyList<PreviewPerson> people, int team, TimesheetUndo.Data undo)
    {
        var ids = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var p in people.Where(p => p.Imported))
        {
            var title = p.JobTitle == "" ? null : p.JobTitle;
            if (p.Status == PreviewPerson.New)
            {
                var id = await connection.ExecuteScalarAsync<int>("""
                    INSERT INTO employees (team_id, surname, given_name, worker_id, job_title, sort_order)
                    SELECT @team, @Surname, @GivenName, @EmployeeCode, @title, coalesce(max(sort_order), 0) + 1 FROM employees RETURNING id
                    """, new { team, p.Surname, p.GivenName, p.EmployeeCode, title }, tx);
                undo.Added.Add(id);
                ids[p.EmployeeCode] = id;
                continue;
            }
            ids[p.EmployeeCode] = p.Id!.Value;
            if (p.Status != PreviewPerson.Update) continue;
            var before = await connection.QueryFirstAsync<(string Given, string Surname, string? Title, string Code)>(
                "SELECT given_name, surname, job_title, worker_id FROM employees WHERE id = @Id", new { p.Id }, tx);
            var after = title ?? before.Title;
            // The code changes only when an intern's ID is replaced by a real employee code.
            await connection.ExecuteAsync("""
                UPDATE employees SET given_name = @GivenName, surname = @Surname, job_title = @after, worker_id = @EmployeeCode,
                       updated_at = now()
                 WHERE id = @Id
                """, new { p.GivenName, p.Surname, after, p.EmployeeCode, p.Id }, tx);
            undo.Updated.Add(new(p.Id.Value, before.Given, before.Surname, before.Title, p.GivenName, p.Surname, after,
                before.Code, p.EmployeeCode));
        }
        return ids;
    }

    private sealed record DayNow(int Id, string Day, bool Stored, string? Code, string Roster);

    // Every day of the range for every imported person; only real changes are written and kept for undo.
    private static async Task SaveDaysAsync(NpgsqlConnection connection, NpgsqlTransaction tx, TimesheetFile file,
        List<PreviewPerson> people, Dictionary<string, int> ids, string savedBy, TimesheetUndo.Data undo)
    {
        var wanted = people.SelectMany(p => file.Days.Select((d, i) => (Id: ids[p.EmployeeCode], Day: d.Date, Code: p.Codes[i]))).ToList();
        var now = (await connection.QueryAsync<DayNow>("""
            SELECT c.id, c.day::text AS Day, s.employee_id IS NOT NULL AS Stored, s.code,
                   coalesce(nomad_roster_code(c.id, c.day), '') AS Roster
              FROM unnest(@ids::int[], @days::date[]) AS c(id, day)
              LEFT JOIN schedule_entries s ON s.employee_id = c.id AND s.work_date = c.day
            """, new { ids = wanted.Select(w => w.Id).ToArray(), days = wanted.Select(w => w.Day).ToArray() }, tx))
            .ToDictionary(n => (n.Id, n.Day));

        var changes = new List<TimesheetUndo.Day>();
        foreach (var (id, day, code) in wanted)
        {
            var current = now[(id, day)];
            var before = current.Stored ? current.Code ?? "" : null;
            var after = code == current.Roster ? null : code;
            if (before != after) changes.Add(new(id, day, before, after));
        }
        undo.Days.AddRange(changes);
        var cleared = changes.Where(c => c.After is null).ToList();
        await connection.ExecuteAsync("""
            DELETE FROM schedule_entries s USING unnest(@ids::int[], @days::date[]) AS c(id, day)
             WHERE s.employee_id = c.id AND s.work_date = c.day
            """, new { ids = cleared.Select(c => c.Id).ToArray(), days = cleared.Select(c => c.Date).ToArray() }, tx);
        var stored = changes.Where(c => c.After is not null).ToList();
        await connection.ExecuteAsync("""
            INSERT INTO schedule_entries (employee_id, work_date, code, updated_by)
            SELECT c.id, c.day, NULLIF(c.code, ''), @savedBy
              FROM unnest(@ids::int[], @days::date[], @codes::text[]) AS c(id, day, code)
            ON CONFLICT (employee_id, work_date)
            DO UPDATE SET code = EXCLUDED.code, updated_at = now(), updated_by = EXCLUDED.updated_by
            """, new
        {
            savedBy,
            ids = stored.Select(c => c.Id).ToArray(),
            days = stored.Select(c => c.Date).ToArray(),
            codes = stored.Select(c => c.After).ToArray(),
        }, tx);
    }
}

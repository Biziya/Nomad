using System.Text.Json;
using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Puts back what the latest timesheet import changed: days, people, codes,
/// and the department or team it made. Refused when anything it wrote was
/// changed since, so nobody's later edit is lost; then nothing is touched.
/// </summary>
internal static class TimesheetUndo
{
    /// <summary>What an import changed; stored as JSON in timesheet_imports.undo.</summary>
    public sealed record Data(List<Person> Updated, List<int> Added, List<Day> Days, List<Code> Codes, int? Department, int? Team)
    {
        public int? Department { get; set; } = Department;

        public int? Team { get; set; } = Team;
    }

    /// <summary>A person before and after; the codes are null in imports saved before interns came in (code unchanged).</summary>
    public sealed record Person(int Id, string GivenName, string Surname, string? JobTitle, string NewGiven, string NewSurname,
        string? NewTitle, string? RegisterNo = null, string? NewRegisterNo = null);

    /// <summary>A day's stored value before and after: null is no stored row, "" a day left empty on purpose.</summary>
    public sealed record Day(int Id, string Date, string? Before, string? After);

    public sealed record Code(string Value, bool Added, string? NameMn, string? NameEn, string NewMn, string NewEn);

    private sealed record Import(string Undo, DateTime? UndoneAt, bool Latest, string First, string Last);

    public static async Task RunAsync(Database database, long id, string undoneBy, CancellationToken cancel)
    {
        await using var connection = await database.OpenAsync(cancel);
        await using var tx = await connection.BeginTransactionAsync(cancel);
        await connection.ExecuteAsync("LOCK TABLE departments, teams, employees, shift_codes IN EXCLUSIVE MODE", transaction: tx);
        var import = await connection.QueryFirstOrDefaultAsync<Import>("""
            SELECT undo::text AS Undo, undone_at AS UndoneAt,
                   NOT EXISTS (SELECT 1 FROM timesheet_imports l WHERE l.id > i.id AND l.undone_at IS NULL) AS Latest,
                   first_day::text AS First, last_day::text AS Last
              FROM timesheet_imports i WHERE id = @id
            """, new { id }, tx) ?? throw new ChangeRefusedException("That import doesn't exist.");
        if (import.UndoneAt is not null) throw new ChangeRefusedException("This import was already undone.");
        if (!import.Latest) throw new ChangeRefusedException("Only the latest import can be undone.");
        var data = JsonSerializer.Deserialize<Data>(import.Undo)!;

        await CheckUnchangedAsync(connection, tx, data, import);

        var restore = data.Days.Where(d => d.Before is not null).ToList();
        var remove = data.Days.Where(d => d.Before is null).ToList();
        await connection.ExecuteAsync("""
            DELETE FROM schedule_entries s USING unnest(@ids::int[], @days::date[]) AS c(id, day)
             WHERE s.employee_id = c.id AND s.work_date = c.day
            """, new { ids = remove.Select(d => d.Id).ToArray(), days = remove.Select(d => d.Date).ToArray() }, tx);
        await connection.ExecuteAsync("""
            INSERT INTO schedule_entries (employee_id, work_date, code, updated_by)
            SELECT c.id, c.day, NULLIF(c.code, ''), @undoneBy
              FROM unnest(@ids::int[], @days::date[], @codes::text[]) AS c(id, day, code)
            ON CONFLICT (employee_id, work_date)
            DO UPDATE SET code = EXCLUDED.code, updated_at = now(), updated_by = EXCLUDED.updated_by
            """, new
        {
            undoneBy,
            ids = restore.Select(d => d.Id).ToArray(),
            days = restore.Select(d => d.Date).ToArray(),
            codes = restore.Select(d => d.Before).ToArray(),
        }, tx);

        var added = data.Added.ToArray();
        await connection.ExecuteAsync("DELETE FROM schedule_entries WHERE employee_id = ANY(@added)", new { added }, tx);
        await connection.ExecuteAsync("DELETE FROM employees WHERE id = ANY(@added)", new { added }, tx);
        foreach (var p in data.Updated)
            await connection.ExecuteAsync("""
                UPDATE employees SET given_name = @GivenName, surname = @Surname, job_title = @JobTitle,
                       register_no = coalesce(@RegisterNo, register_no), updated_at = now()
                 WHERE id = @Id
                """, p, tx);

        foreach (var code in data.Codes.Where(c => !c.Added))
            await connection.ExecuteAsync("UPDATE shift_codes SET name_mn = @NameMn, name_en = @NameEn WHERE code = @Value", code, tx);
        // An added code goes again unless someone has used it since.
        foreach (var code in data.Codes.Where(c => c.Added))
            await connection.ExecuteAsync("""
                DELETE FROM shift_codes WHERE code = @Value
                   AND NOT EXISTS (SELECT 1 FROM schedule_entries WHERE code = @Value)
                """, code, tx);
        if (data.Team is { } team)
            await connection.ExecuteAsync(
                "DELETE FROM teams WHERE id = @team AND NOT EXISTS (SELECT 1 FROM employees WHERE team_id = @team)", new { team }, tx);
        if (data.Department is { } department)
            await connection.ExecuteAsync(
                "DELETE FROM departments WHERE id = @department AND NOT EXISTS (SELECT 1 FROM teams WHERE department_id = @department)",
                new { department }, tx);

        await connection.ExecuteAsync(
            "UPDATE timesheet_imports SET undone_at = now(), undone_by = @undoneBy WHERE id = @id", new { id, undoneBy }, tx);
        await tx.CommitAsync(cancel);
    }

    private sealed record StoredDay(int Id, string Day, bool Stored, string? Code);

    private static async Task CheckUnchangedAsync(NpgsqlConnection connection, NpgsqlTransaction tx, Data data, Import import)
    {
        var now = (await connection.QueryAsync<StoredDay>("""
            SELECT c.id, c.day::text AS Day, s.employee_id IS NOT NULL AS Stored, s.code
              FROM unnest(@ids::int[], @days::date[]) AS c(id, day)
              LEFT JOIN schedule_entries s ON s.employee_id = c.id AND s.work_date = c.day
            """, new { ids = data.Days.Select(d => d.Id).ToArray(), days = data.Days.Select(d => d.Date).ToArray() }, tx))
            .ToDictionary(d => (d.Id, d.Day));
        var edited = data.Days.Count(d => now[(d.Id, d.Date)] is var n && (n.Stored ? n.Code ?? "" : null) != d.After);
        if (edited > 0)
            throw new ChangeRefusedException(
                $"{edited} {(edited == 1 ? "day was" : "days were")} changed after this import, so it can't be undone.");

        foreach (var p in data.Updated)
        {
            var current = await connection.QueryFirstAsync<(string Given, string Surname, string? Title, string Code)>(
                "SELECT given_name, surname, job_title, register_no FROM employees WHERE id = @Id", p, tx);
            if (current != (p.NewGiven, p.NewSurname, p.NewTitle, p.NewRegisterNo ?? current.Code))
                throw new ChangeRefusedException($"{(p.NewGiven + " " + p.NewSurname).Trim()} was edited after this import, so it can't be undone.");
        }

        // People the import added may only hold days from the import itself.
        var added = data.Added.ToArray();
        var since = await connection.QueryFirstOrDefaultAsync<string>("""
            SELECT btrim(e.given_name || ' ' || e.surname) FROM employees e
             WHERE e.id = ANY(@added)
               AND (e.archived_at IS NOT NULL
                    OR EXISTS (SELECT 1 FROM roster_periods r WHERE r.employee_id = e.id)
                    OR EXISTS (SELECT 1 FROM schedule_entries s WHERE s.employee_id = e.id
                                AND (s.work_date < @First::date OR s.work_date > @Last::date)))
            """, new { added, import.First, import.Last }, tx);
        if (since is not null)
            throw new ChangeRefusedException($"{since} was edited after this import, so it can't be undone.");
    }
}

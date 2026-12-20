using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Saves one ChangeSet in one transaction: all of it lands, or none of it.
/// Team changes go first (RosterWriter), so cells can use people added in the same save.
/// Every cell carries the value the screen showed; if the database now holds
/// something else, someone saved first and the whole save is refused.
/// A day's value is its roster code (nomad_roster_code) unless an exception is
/// stored; a cell saved back to the roster's value drops its exception.
/// </summary>
public sealed class ChangesRepository(Database database)
{
    public async Task<SaveResult> SaveAsync(ChangeSet changes, string savedBy, CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        await using var tx = await connection.BeginTransactionAsync(cancel);

        var codes = await AddCodesAsync(connection, tx, changes.Codes ?? []);
        // Edits go before the cells, so cells can use a code renamed in the same save.
        var edited = await CodeEditor.EditAsync(connection, tx, changes.EditedCodes ?? []);
        var (newIds, people) = await RosterWriter.ApplyAsync(connection, tx, changes.Roster);
        var cells = (changes.Cells ?? []).Select(c => c.NewKey is { } key
                ? c with
                {
                    EmployeeId = newIds.TryGetValue(key, out var id) ? id
                    : throw new ChangeRefusedException("A cell names a new person who isn't in this save.")
                }
                : c)
            .ToList();
        var ids = cells.Select(c => c.EmployeeId).ToArray();
        var days = cells.Select(c => c.Day).ToArray();

        // Locking the employees makes two saves for the same people wait for each other,
        // so the before-check below can't race with another save.
        var active = (await connection.QueryAsync<int>("""
            SELECT id FROM employees
             WHERE id = ANY(@ids::int[]) AND archived_at IS NULL
             ORDER BY id FOR UPDATE
            """, new { ids = ids.Distinct().ToArray() }, tx)).ToHashSet();
        if (ids.Where(id => !active.Contains(id)).Select(id => (int?)id).FirstOrDefault() is { } missing)
            throw new ChangeRefusedException($"Employee {missing} was removed or doesn't exist. Refresh and try again.");

        var wanted = cells.Select(c => c.After).Where(c => c != "").Distinct().ToArray();
        var known = (await connection.QueryAsync<string>(
            "SELECT code FROM shift_codes WHERE code = ANY(@wanted::text[])", new { wanted }, tx)).ToHashSet();
        if (wanted.FirstOrDefault(c => !known.Contains(c)) is { } unknown)
            throw new ChangeRefusedException($"Code {unknown} doesn't exist.");

        var current = (await connection.QueryAsync<DayNow>("""
            SELECT c.id, c.day, s.employee_id IS NOT NULL AS stored, coalesce(s.code, '') AS code,
                   s.updated_by AS by, s.updated_at AS at,
                   coalesce(nomad_roster_code(c.id, make_date(@year, 1, 1) + c.day), '') AS roster
              FROM unnest(@ids::int[], @days::int[]) AS c(id, day)
              LEFT JOIN schedule_entries s
                ON s.employee_id = c.id AND s.work_date = make_date(@year, 1, 1) + c.day
            """, new { year = changes.Year, ids, days }, tx))
            .ToDictionary(c => (c.Id, c.Day));
        var conflicts = cells
            .Select(c => current[(c.EmployeeId, c.Day)] is var now && now.Stored
                ? new Conflict(c.EmployeeId, c.Day, c.Before, now.Code, now.By, now.At)
                : new Conflict(c.EmployeeId, c.Day, c.Before, now.Roster))
            .Where(c => c.Expected != c.Actual)
            .ToList();
        if (conflicts.Count > 0) throw new ConflictException(conflicts);

        // Back to the roster's value: no exception. Anything else is stored ("" as NULL, empty on purpose).
        var cleared = cells.Where(c => c.After == current[(c.EmployeeId, c.Day)].Roster).ToList();
        await connection.ExecuteAsync("""
            DELETE FROM schedule_entries s
             USING unnest(@ids::int[], @days::int[]) AS c(id, day)
             WHERE s.employee_id = c.id AND s.work_date = make_date(@year, 1, 1) + c.day
            """, new
        {
            year = changes.Year,
            ids = cleared.Select(c => c.EmployeeId).ToArray(),
            days = cleared.Select(c => c.Day).ToArray(),
        }, tx);

        var filled = cells.Where(c => c.After != current[(c.EmployeeId, c.Day)].Roster).ToList();
        await connection.ExecuteAsync("""
            INSERT INTO schedule_entries (employee_id, work_date, code, updated_by)
            SELECT c.id, make_date(@year, 1, 1) + c.day, NULLIF(c.code, ''), @by
              FROM unnest(@ids::int[], @days::int[], @codes::text[]) AS c(id, day, code)
            ON CONFLICT (employee_id, work_date)
            DO UPDATE SET code = EXCLUDED.code, updated_at = now(), updated_by = EXCLUDED.updated_by
            """, new
        {
            year = changes.Year,
            by = savedBy,
            ids = filled.Select(c => c.EmployeeId).ToArray(),
            days = filled.Select(c => c.Day).ToArray(),
            codes = filled.Select(c => c.After).ToArray(),
        }, tx);

        var removedCodes = await RemoveCodesAsync(connection, tx, changes.RemovedCodes ?? []);
        await tx.CommitAsync(cancel);
        return new SaveResult(cells.Count, codes, people, removedCodes, edited);
    }

    private sealed record DayNow(int Id, int Day, bool Stored, string Code, string? By, DateTime? At, string Roster);

    // Runs after the cells, so a save that clears a code's last days can also delete it.
    private static async Task<int> RemoveCodesAsync(NpgsqlConnection connection, NpgsqlTransaction tx, IReadOnlyList<string> codes)
    {
        if (codes.Count == 0) return 0;
        await connection.ExecuteAsync("LOCK TABLE shift_codes IN EXCLUSIVE MODE", transaction: tx);
        foreach (var code in codes)
        {
            var days = await connection.ExecuteScalarAsync<int>(
                "SELECT count(*) FROM schedule_entries WHERE code = @code", new { code }, tx);
            if (days > 0)
                throw new ChangeRefusedException(
                    $"Code {code} is used on {days} {(days == 1 ? "day" : "days")}, so it can't be deleted. Clear those days first.");
            if (await connection.ExecuteAsync("DELETE FROM shift_codes WHERE code = @code", new { code }, tx) == 0)
                throw new ChangeRefusedException($"Code {code} doesn't exist any more.");
        }
        return codes.Count;
    }

    // New codes go after the existing ones, in the order they were added.
    private static async Task<int> AddCodesAsync(NpgsqlConnection connection, NpgsqlTransaction tx, IReadOnlyList<ImportCode> codes)
    {
        if (codes.Count == 0) return 0;
        await connection.ExecuteAsync("LOCK TABLE shift_codes IN EXCLUSIVE MODE", transaction: tx);
        var names = codes.Select(c => c.Code).ToArray();
        var taken = await connection.QueryFirstOrDefaultAsync<string>(
            "SELECT code FROM shift_codes WHERE code = ANY(@names::text[]) ORDER BY code", new { names }, tx);
        if (taken is not null) throw new ChangeRefusedException($"Code {taken} already exists.");

        return await connection.ExecuteAsync("""
            INSERT INTO shift_codes (code, name_mn, name_en, color, sort_order)
            SELECT c.code, c.mn, c.en, c.color,
                   (SELECT coalesce(max(sort_order), 0) FROM shift_codes) + c.ord * 10
              FROM unnest(@code::text[], @mn::text[], @en::text[], @color::text[])
                   WITH ORDINALITY AS c(code, mn, en, color, ord)
            """, new
        {
            code = names,
            mn = codes.Select(c => c.NameMn).ToArray(),
            en = codes.Select(c => c.NameEn).ToArray(),
            color = codes.Select(c => c.Color).ToArray(),
        }, tx);
    }
}

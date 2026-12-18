using Dapper;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Recent saved changes, newest first. A month filter matches a cell's day,
/// or for other changes the day they were saved.
/// </summary>
public sealed class HistoryRepository(Database database)
{
    public async Task<IReadOnlyList<HistoryEntry>> ListAsync(int year, int? month, int? employeeId, int limit = 300,
        CancellationToken cancel = default)
    {
        var from = new DateTime(year, month ?? 1, 1);
        var to = month is null ? from.AddYears(1) : from.AddMonths(1);
        await using var connection = await database.OpenAsync(cancel);
        var rows = await connection.QueryAsync<HistoryEntry>(new CommandDefinition("""
            SELECT l.changed_at AS At, l.changed_by AS By, l.what AS What, l.employee_id AS EmployeeId,
                   coalesce(e.surname || CASE WHEN e.surname LIKE '%.' THEN '' ELSE ' ' END || e.given_name, '') AS Person,
                   to_char(l.work_date, 'YYYY-MM-DD') AS Day, l.before AS Before, l.after AS After, l.summary AS Summary
              FROM change_log l
              LEFT JOIN employees e ON e.id = l.employee_id
             WHERE coalesce(l.work_date, (l.changed_at AT TIME ZONE 'UTC')::date) >= @from
               AND coalesce(l.work_date, (l.changed_at AT TIME ZONE 'UTC')::date) < @to
               AND (@employeeId::int IS NULL OR l.employee_id = @employeeId)
             ORDER BY l.changed_at DESC, l.id DESC
             LIMIT @limit
            """, new { from, to, employeeId, limit }, cancellationToken: cancel));
        return rows.AsList();
    }
}

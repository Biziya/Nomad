using Dapper;

namespace Nomad.Api.Data.Repositories;

public sealed class ScheduleRepository(Database database)
{
    public static int DaysIn(int year) => DateTime.IsLeapYear(year) ? 366 : 365;

    /// <summary>
    /// Every active employee's codes for one year: the roster's S and R days
    /// (nomad_roster_code) with the stored exceptions on top. Employees with
    /// neither a roster nor exceptions that year are left out.
    /// </summary>
    public async Task<YearSchedule> GetYearAsync(int year, CancellationToken cancel = default)
    {
        var length = DaysIn(year);
        await using var connection = await database.OpenAsync(cancel);
        var rostered = await connection.QueryAsync<(int EmployeeId, int Day, string Code)>(new CommandDefinition("""
            SELECT id, day, code FROM (
                SELECT p.id, d.day, nomad_roster_code(p.id, make_date(@year, 1, 1) + d.day) AS code
                  FROM (SELECT DISTINCT r.employee_id AS id
                          FROM roster_periods r
                          JOIN employees e ON e.id = r.employee_id AND e.archived_at IS NULL
                         WHERE r.starts_on < make_date(@year + 1, 1, 1)) AS p
                 CROSS JOIN generate_series(0, @last) AS d(day)) AS c
             WHERE code IS NOT NULL
            """, new { year, last = length - 1 }, cancellationToken: cancel));
        var stored = await connection.QueryAsync<(int EmployeeId, int Day, string? Code)>(new CommandDefinition("""
            SELECT s.employee_id, s.work_date - make_date(@year, 1, 1), s.code
              FROM schedule_entries s
              JOIN employees e ON e.id = s.employee_id AND e.archived_at IS NULL
             WHERE s.work_date >= make_date(@year, 1, 1)
               AND s.work_date < make_date(@year + 1, 1, 1)
            """, new { year }, cancellationToken: cancel));

        var days = new Dictionary<int, string[]>();
        string[] Row(int id) => days.TryGetValue(id, out var row) ? row : days[id] = Enumerable.Repeat("", length).ToArray();
        foreach (var (id, day, code) in rostered) Row(id)[day] = code;

        var exceptions = new Dictionary<int, List<int>>();
        foreach (var (id, day, code) in stored)
        {
            var row = Row(id);
            var value = code ?? "";
            // A stored day equal to the roster is not an exception (compact-rosters removes those).
            if (row[day] != value)
            {
                if (!exceptions.TryGetValue(id, out var list)) exceptions[id] = list = [];
                list.Add(day);
            }
            row[day] = value;
        }
        // People whose only rows are blanks matching no roster show nothing; leave them out.
        foreach (var id in days.Where(d => d.Value.All(c => c == "")).Select(d => d.Key).ToList()) days.Remove(id);
        return new YearSchedule(year, days, exceptions.ToDictionary(e => e.Key, e => e.Value.Order().ToArray()));
    }
}

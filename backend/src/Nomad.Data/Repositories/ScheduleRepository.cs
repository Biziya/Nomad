using Dapper;

namespace Nomad.Data.Repositories;

public sealed class ScheduleRepository(Database database)
{
    public static int DaysIn(int year) => DateTime.IsLeapYear(year) ? 366 : 365;

    /// <summary>
    /// Every active employee's codes for one year, filled cells only; the
    /// rest of each array is "". Employees with no entries are left out.
    /// </summary>
    public async Task<YearSchedule> GetYearAsync(int year, CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        var cells = await connection.QueryAsync<(int EmployeeId, int Day, string Code)>(new CommandDefinition("""
            SELECT s.employee_id, s.work_date - make_date(@year, 1, 1), s.code
              FROM schedule_entries s
              JOIN employees e ON e.id = s.employee_id AND e.archived_at IS NULL
             WHERE s.work_date >= make_date(@year, 1, 1)
               AND s.work_date < make_date(@year + 1, 1, 1)
            """, new { year }, cancellationToken: cancel));

        var length = DaysIn(year);
        var days = new Dictionary<int, string[]>();
        foreach (var (employeeId, day, code) in cells)
        {
            if (!days.TryGetValue(employeeId, out var row))
                days[employeeId] = row = Enumerable.Repeat("", length).ToArray();
            row[day] = code;
        }
        return new YearSchedule(year, days);
    }
}

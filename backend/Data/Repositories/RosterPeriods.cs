using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Keeps roster_periods in step with a person's roster and cycle start. A
/// new start begins a period from that day and replaces any that start on
/// or after it; earlier periods stay, so days before it keep their codes.
/// Clearing the roster ends it from today.
/// </summary>
internal static class RosterPeriods
{
    public static async Task StartAsync(NpgsqlConnection connection, NpgsqlTransaction tx, int employeeId,
        string? roster, string? cycleStart)
    {
        var hasRoster = !string.IsNullOrEmpty(roster) && !string.IsNullOrEmpty(cycleStart);
        await connection.ExecuteAsync("""
            DELETE FROM roster_periods
             WHERE employee_id = @employeeId
               AND starts_on >= CASE WHEN @hasRoster THEN @cycleStart::date ELSE current_date END;
            INSERT INTO roster_periods (employee_id, starts_on, roster)
            SELECT @employeeId, CASE WHEN @hasRoster THEN @cycleStart::date ELSE current_date END,
                   CASE WHEN @hasRoster THEN @roster END
             WHERE @hasRoster OR EXISTS (SELECT 1 FROM roster_periods WHERE employee_id = @employeeId)
            """, new { employeeId, hasRoster, roster, cycleStart = hasRoster ? cycleStart : null }, tx);
    }
}

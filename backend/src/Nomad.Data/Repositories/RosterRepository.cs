using Dapper;

namespace Nomad.Data.Repositories;

/// <summary>Departments, teams and active (not archived) employees.</summary>
public sealed class RosterRepository(Database database)
{
    public async Task<Roster> GetAsync(CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        using var results = await connection.QueryMultipleAsync(new CommandDefinition("""
            SELECT id, name, sort_order AS SortOrder
              FROM departments ORDER BY sort_order, name;
            SELECT id, department_id AS DepartmentId, name
              FROM teams ORDER BY department_id, id;
            SELECT id, team_id AS TeamId, surname, given_name AS GivenName,
                   register_no AS RegisterNo, work_phone AS WorkPhone
              FROM employees WHERE archived_at IS NULL ORDER BY team_id, id;
            """, cancellationToken: cancel));
        return new Roster(
            (await results.ReadAsync<Department>()).AsList(),
            (await results.ReadAsync<Team>()).AsList(),
            (await results.ReadAsync<Employee>()).AsList());
    }
}

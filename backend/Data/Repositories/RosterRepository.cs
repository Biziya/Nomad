using Dapper;

namespace Nomad.Api.Data.Repositories;

/// <summary>Active (not archived) departments, teams and employees, and the archived people.</summary>
public sealed class RosterRepository(Database database)
{
    public async Task<Roster> GetAsync(CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        using var results = await connection.QueryMultipleAsync(new CommandDefinition("""
            SELECT id, name, sort_order AS SortOrder
              FROM departments WHERE archived_at IS NULL ORDER BY sort_order, id;
            SELECT id, department_id AS DepartmentId, name
              FROM teams WHERE archived_at IS NULL ORDER BY department_id, sort_order, id;
            SELECT id, team_id AS TeamId, surname, given_name AS GivenName,
                   worker_id AS WorkerId, work_phone AS WorkPhone,
                   roster, to_char(cycle_start, 'YYYY-MM-DD') AS CycleStart, job_title AS JobTitle,
                   register_no AS RegisterNo
              FROM employees WHERE archived_at IS NULL ORDER BY team_id, sort_order, id;
            """, cancellationToken: cancel));
        return new Roster(
            (await results.ReadAsync<Department>()).AsList(),
            (await results.ReadAsync<Team>()).AsList(),
            (await results.ReadAsync<Employee>()).AsList());
    }

    /// <summary>Archived people, newest first, with the team they were in when removed.</summary>
    public async Task<IReadOnlyList<RemovedEmployee>> GetRemovedAsync(CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        return (await connection.QueryAsync<RemovedEmployee>(new CommandDefinition("""
            SELECT e.id, e.surname, e.given_name AS givenname, e.worker_id AS workerid,
                   e.work_phone AS workphone, d.name AS department, t.name AS team,
                   t.archived_at IS NULL AND d.archived_at IS NULL AS teamactive, e.archived_at AS removedat,
                   e.job_title AS jobtitle, e.register_no AS registerno
              FROM employees e
              JOIN teams t ON t.id = e.team_id
              JOIN departments d ON d.id = t.department_id
             WHERE e.archived_at IS NOT NULL
             ORDER BY e.archived_at DESC, e.id
            """, cancellationToken: cancel))).AsList();
    }
}

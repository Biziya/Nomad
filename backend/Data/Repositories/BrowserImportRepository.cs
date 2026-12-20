using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Writes a browser's roster, custom codes and schedule into an empty
/// database in one transaction: all of it lands, or none of it.
/// </summary>
public sealed class BrowserImportRepository(Database database)
{
    public async Task<ImportResult> ImportAsync(BrowserImport data, string importedBy, CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        await using var tx = await connection.BeginTransactionAsync(cancel);
        // Blocks a second import running at the same moment until this one finishes.
        await connection.ExecuteAsync("LOCK TABLE departments, teams, employees IN EXCLUSIVE MODE", transaction: tx);
        if (await connection.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM departments) OR EXISTS (SELECT 1 FROM employees)", transaction: tx))
            throw new DatabaseNotEmptyException();

        var codes = await connection.ExecuteAsync("""
            INSERT INTO shift_codes (code, name_mn, name_en, color, sort_order)
            SELECT c.code, c.mn, c.en, c.color, 1000 + c.ord
              FROM unnest(@code::text[], @mn::text[], @en::text[], @color::text[])
                   WITH ORDINALITY AS c(code, mn, en, color, ord)
            ON CONFLICT (code) DO NOTHING
            """, new
        {
            code = data.Codes.Select(c => c.Code).ToArray(),
            mn = data.Codes.Select(c => c.NameMn).ToArray(),
            en = data.Codes.Select(c => c.NameEn).ToArray(),
            color = data.Codes.Select(c => c.Color).ToArray(),
        }, tx);

        await connection.ExecuteAsync("""
            INSERT INTO departments (name, sort_order)
            SELECT d.name, d.ord * 10 FROM unnest(@names::text[]) WITH ORDINALITY AS d(name, ord)
            """, new { names = data.Departments.ToArray() }, tx);

        await connection.ExecuteAsync("""
            INSERT INTO teams (department_id, name, sort_order)
            SELECT d.id, t.name, t.ord
              FROM unnest(@dept::text[], @name::text[]) WITH ORDINALITY AS t(dept, name, ord)
              JOIN departments d ON d.name = t.dept
             ORDER BY t.ord
            """, new
        {
            dept = data.Teams.Select(t => t.Department).ToArray(),
            name = data.Teams.Select(t => t.Name).ToArray(),
        }, tx);

        var people = data.Employees;
        var employees = await connection.ExecuteAsync("""
            INSERT INTO employees (team_id, surname, given_name, worker_id, work_phone, sort_order)
            SELECT t.id, e.surname, e.given, e.reg, NULLIF(btrim(e.phone), ''), e.ord
              FROM unnest(@dept::text[], @team::text[], @surname::text[], @given::text[],
                          @reg::text[], @phone::text[]) WITH ORDINALITY
                   AS e(dept, team, surname, given, reg, phone, ord)
              JOIN departments d ON d.name = e.dept
              JOIN teams t ON t.department_id = d.id AND t.name = e.team
             ORDER BY e.ord
            """, new
        {
            dept = people.Select(e => e.Department).ToArray(),
            team = people.Select(e => e.Team).ToArray(),
            surname = people.Select(e => e.Surname).ToArray(),
            given = people.Select(e => e.GivenName).ToArray(),
            reg = people.Select(e => e.RegisterNo).ToArray(),
            phone = people.Select(e => e.WorkPhone).ToArray(),
        }, tx);
        if (employees != people.Count)
            throw new InvalidOperationException("Some employees name a department or team that isn't in the import.");

        var cells = people.SelectMany(e => e.Days
                .Select((code, day) => (e.RegisterNo, Day: day, Code: code))
                .Where(c => c.Code != ""))
            .ToList();
        var days = await connection.ExecuteAsync("""
            INSERT INTO schedule_entries (employee_id, work_date, code, updated_by)
            SELECT e.id, make_date(@year, 1, 1) + c.day, c.code, @by
              FROM unnest(@reg::text[], @day::int[], @code::text[]) AS c(reg, day, code)
              JOIN employees e ON e.worker_id = c.reg
            """, new
        {
            year = data.Year,
            by = importedBy,
            reg = cells.Select(c => c.RegisterNo).ToArray(),
            day = cells.Select(c => c.Day).ToArray(),
            code = cells.Select(c => c.Code).ToArray(),
        }, tx);

        await tx.CommitAsync(cancel);
        return new ImportResult(data.Departments.Count, data.Teams.Count, employees, codes, days);
    }
}

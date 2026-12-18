using Dapper;
using Nomad.Api.Data;
using Npgsql;

namespace Nomad.Tests;

/// <summary>The tables themselves refuse bad data, whatever the API sends.</summary>
[Collection("database")]
public class SchemaTests
{
    private static async Task<NpgsqlConnection> SeededAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        var connection = await database.OpenAsync();
        await connection.ExecuteAsync("""
            INSERT INTO departments (name) VALUES ('GEOLOGY');
            INSERT INTO teams (department_id, name) VALUES (1, 'General');
            INSERT INTO employees (team_id, surname, given_name, register_no)
              VALUES (1, 'A.', 'Altan', 'DE26010001');
            """);
        return connection;
    }

    [DatabaseFact]
    public async Task Schedule_entry_saves_and_reads_back()
    {
        await using var connection = await SeededAsync();
        await connection.ExecuteAsync("""
            INSERT INTO schedule_entries (employee_id, work_date, code, updated_by)
            VALUES (1, '2026-12-16', 'S', 'test')
            """);
        Assert.Equal("S", await connection.ExecuteScalarAsync<string>(
            "SELECT code FROM schedule_entries WHERE employee_id = 1 AND work_date = '2026-12-16'"));
    }

    [DatabaseFact]
    public async Task Rejects_duplicate_register_number()
    {
        await using var connection = await SeededAsync();
        var error = await Assert.ThrowsAsync<PostgresException>(() => connection.ExecuteAsync("""
            INSERT INTO employees (team_id, surname, given_name, register_no)
            VALUES (1, 'B.', 'Bold', 'DE26010001')
            """));
        Assert.Equal(PostgresErrorCodes.UniqueViolation, error.SqlState);
    }

    [DatabaseFact]
    public async Task Rejects_unknown_shift_code()
    {
        await using var connection = await SeededAsync();
        var error = await Assert.ThrowsAsync<PostgresException>(() => connection.ExecuteAsync("""
            INSERT INTO schedule_entries (employee_id, work_date, code, updated_by)
            VALUES (1, '2026-12-16', 'NOPE', 'test')
            """));
        Assert.Equal(PostgresErrorCodes.ForeignKeyViolation, error.SqlState);
    }

    [DatabaseFact]
    public async Task Rejects_two_codes_on_one_day()
    {
        await using var connection = await SeededAsync();
        const string insert = """
            INSERT INTO schedule_entries (employee_id, work_date, code, updated_by)
            VALUES (1, '2026-12-16', @code, 'test')
            """;
        await connection.ExecuteAsync(insert, new { code = "S" });
        var error = await Assert.ThrowsAsync<PostgresException>(() =>
            connection.ExecuteAsync(insert, new { code = "R" }));
        Assert.Equal(PostgresErrorCodes.UniqueViolation, error.SqlState);
    }

    [DatabaseFact]
    public async Task Cannot_delete_a_team_that_has_employees()
    {
        await using var connection = await SeededAsync();
        var error = await Assert.ThrowsAsync<PostgresException>(() =>
            connection.ExecuteAsync("DELETE FROM teams WHERE id = 1"));
        Assert.Equal(PostgresErrorCodes.ForeignKeyViolation, error.SqlState);
    }
}

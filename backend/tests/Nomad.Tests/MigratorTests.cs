using Dapper;
using Nomad.Api.Data;
using Npgsql;

namespace Nomad.Tests;

[Collection("database")]
public class MigratorTests
{
    [Fact]
    public void Scripts_ship_in_name_order()
    {
        Assert.Equal(
            ["001_create_tables.sql", "002_seed_shift_codes.sql", "003_archive_teams.sql", "004_employee_rosters.sql",
             "005_app_users.sql", "006_change_log.sql", "007_roster_periods.sql",
             "008_timesheet_imports.sql", "009_empty_surname.sql", "010_worker_id.sql", "011_optional_worker_id.sql", "012_sort_order.sql"],
            Migrator.Scripts());
    }

    [Fact]
    public void Scripts_ship_inside_the_api()
    {
        Assert.Same(typeof(Program).Assembly, typeof(Migrator).Assembly);
    }

    [DatabaseFact]
    public async Task Migrate_creates_tables_once()
    {
        await using var database = await TestDatabase.ResetAsync();

        Assert.Equal(Migrator.Scripts(), await Migrator.MigrateAsync(database));
        Assert.Empty(await Migrator.MigrateAsync(database));

        await using var connection = await database.OpenAsync();
        var tables = await connection.QueryAsync<string>(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1");
        Assert.Equal(
            ["app_users", "change_log", "departments", "employees", "roster_periods", "schedule_entries", "schema_versions", "shift_codes", "teams", "timesheet_imports"],
            tables);
        Assert.Equal(28, await connection.ExecuteScalarAsync<int>("SELECT count(*) FROM shift_codes"));
    }

    [DatabaseFact]
    public async Task Database_is_reachable()
    {
        await using var database = new Database(TestDatabase.ConnectionString!);
        Assert.True(await database.IsReachableAsync());
    }

    [Fact]
    public async Task Unreachable_database_reports_false()
    {
        await using var database = new Database("Host=127.0.0.1;Port=1;Database=x;Username=x;Timeout=2");
        Assert.False(await database.IsReachableAsync());
    }
}

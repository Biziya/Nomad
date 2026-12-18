using Dapper;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

[Collection("database")]
public class RepositoryTests
{
    private static async Task<Database> EmptyAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        return database;
    }

    [DatabaseFact]
    public async Task Import_then_read_back_the_same_data()
    {
        await using var database = await EmptyAsync();
        var result = await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        Assert.Equal(new ImportResult(2, 3, 3, 1, 3), result);

        var roster = await new RosterRepository(database).GetAsync();
        Assert.Equal(["GEOLOGY", "GEOPHYSIC"], roster.Departments.Select(d => d.Name));
        Assert.Equal(3, roster.Teams.Count);
        var altan = Assert.Single(roster.Employees, e => e.RegisterNo == "DE26010001");
        Assert.Equal("99112233", altan.WorkPhone);
        Assert.Null(roster.Employees.Single(e => e.RegisterNo == "DE26010002").WorkPhone);

        var codes = await new CodeRepository(database).ListAsync();
        Assert.Equal(29, codes.Count);
        Assert.Equal("XX", codes[^1].Code);

        var schedule = await new ScheduleRepository(database).GetYearAsync(2026);
        var days = schedule.Days[altan.Id];
        Assert.Equal(365, days.Length);
        Assert.Equal("UB", days[0]);
        Assert.Equal("S", days[349]);
        Assert.Equal("", days[1]);
        Assert.Equal(2, schedule.Days.Count); // Chuluun has no entries
    }

    [DatabaseFact]
    public async Task Second_import_is_refused()
    {
        await using var database = await EmptyAsync();
        var import = new BrowserImportRepository(database);
        await import.ImportAsync(Sample.Import(), "test");
        await Assert.ThrowsAsync<DatabaseNotEmptyException>(() => import.ImportAsync(Sample.Import(), "test"));
    }

    [DatabaseFact]
    public async Task Failed_import_writes_nothing()
    {
        await using var database = await EmptyAsync();
        var bad = Sample.Import(new ImportEmployee(
            "GEOLOGY", "General", "D.", "Dorj", "DE26010004", null, Sample.Days((5, "NOPE"))));
        await Assert.ThrowsAsync<Npgsql.PostgresException>(() =>
            new BrowserImportRepository(database).ImportAsync(bad, "test"));

        await using var connection = await database.OpenAsync();
        Assert.Equal(0, await connection.ExecuteScalarAsync<int>("SELECT count(*) FROM employees"));
        Assert.Equal(0, await connection.ExecuteScalarAsync<int>("SELECT count(*) FROM departments"));
        Assert.Equal(28, await connection.ExecuteScalarAsync<int>("SELECT count(*) FROM shift_codes"));
    }

    [DatabaseFact]
    public async Task Empty_database_reads_as_empty()
    {
        await using var database = await EmptyAsync();
        Assert.Empty((await new RosterRepository(database).GetAsync()).Employees);
        Assert.Empty((await new ScheduleRepository(database).GetYearAsync(2026)).Days);
    }
}

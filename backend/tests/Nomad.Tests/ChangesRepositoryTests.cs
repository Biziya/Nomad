using Dapper;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

[Collection("database")]
public class ChangesRepositoryTests
{
    // Altan has UB on day 0 and S on day 349; Bold has XX on day 349.
    private static async Task<(Database Database, int Altan, int Bold)> ImportedAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        var roster = await new RosterRepository(database).GetAsync();
        int Id(string register) => roster.Employees.Single(e => e.RegisterNo == register).Id;
        return (database, Id("DE26010001"), Id("DE26010002"));
    }

    private static async Task<string[]> DaysAsync(Database database, int employee) =>
        (await new ScheduleRepository(database).GetYearAsync(2026)).Days.GetValueOrDefault(employee) ?? [];

    [DatabaseFact]
    public async Task Saves_cells_and_a_new_code_together()
    {
        var (database, altan, bold) = await ImportedAsync();
        await using var _ = database;
        var save = new ChangeSet(2026,
            [new(altan, 1, "", "YY"), new(altan, 0, "UB", "R"), new(bold, 349, "XX", "")],
            [new("YY", "Шинэ", "New", "#abcdef")]);

        Assert.Equal(new SaveResult(3, 1), await new ChangesRepository(database).SaveAsync(save, "tester"));

        var days = await DaysAsync(database, altan);
        Assert.Equal(["R", "YY"], days[..2]);
        Assert.Empty(await DaysAsync(database, bold)); // Bold's only cell was cleared
        var codes = await new CodeRepository(database).ListAsync();
        Assert.Equal("YY", codes[^1].Code);
        await using var connection = await database.OpenAsync();
        Assert.Equal("tester", await connection.ExecuteScalarAsync<string>(
            "SELECT updated_by FROM schedule_entries WHERE employee_id = @altan AND work_date = '2026-01-01'", new { altan }));
    }

    [DatabaseFact]
    public async Task Someone_else_saving_first_writes_nothing()
    {
        var (database, altan, _) = await ImportedAsync();
        await using var _db = database;
        var save = new ChangeSet(2026,
            [new(altan, 1, "", "S"), new(altan, 0, "S", "R")], // day 0 is really UB
            [new("YY", "Шинэ", "New", "#abcdef")]);

        var e = await Assert.ThrowsAsync<ConflictException>(() => new ChangesRepository(database).SaveAsync(save, "tester"));

        var conflict = Assert.Single(e.Conflicts);
        Assert.Equal((altan, 0, "S", "UB", "test"), (conflict.EmployeeId, conflict.Day, conflict.Expected, conflict.Actual, conflict.By));
        Assert.NotNull(conflict.At);
        Assert.Equal(["UB", ""], (await DaysAsync(database, altan))[..2]);
        Assert.DoesNotContain((await new CodeRepository(database).ListAsync()), c => c.Code == "YY");
    }

    [DatabaseFact]
    public async Task Unknown_code_and_employee_are_refused()
    {
        var (database, altan, _) = await ImportedAsync();
        await using var _db = database;
        var repository = new ChangesRepository(database);

        var code = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            repository.SaveAsync(new ChangeSet(2026, [new(altan, 1, "", "NOPE")], []), "tester"));
        Assert.Equal("Code NOPE doesn't exist.", code.Message);

        var person = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            repository.SaveAsync(new ChangeSet(2026, [new(999999, 1, "", "S")], []), "tester"));
        Assert.Contains("Employee 999999", person.Message);
    }

    [DatabaseFact]
    public async Task Adding_an_existing_code_is_refused()
    {
        var (database, _, _) = await ImportedAsync();
        await using var _db = database;
        var e = await Assert.ThrowsAsync<ChangeRefusedException>(() => new ChangesRepository(database)
            .SaveAsync(new ChangeSet(2026, [], [new("UB", "Давхар", "Twice", "#000000")]), "tester"));
        Assert.Equal("Code UB already exists.", e.Message);
    }
}

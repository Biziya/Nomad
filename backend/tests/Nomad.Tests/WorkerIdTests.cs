using Dapper;
using Nomad.Api.Changes;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

/// <summary>Worker ID (the old register_no), the new optional Register No, and Delete for good.</summary>
[Collection("database")]
public class WorkerIdTests
{
    // Sample: GEOLOGY (General: Altan, Drilling: Bold), GEOPHYSIC (General: Chuluun).
    private static readonly PersonValues Altan = new("GEOLOGY", "General", "A.", "Altan", "DE26010001", "99112233");
    private static readonly PersonValues Chuluun = new("GEOPHYSIC", "General", "C.", "Chuluun", "DE26010003", null);

    private static async Task<(Database Database, Roster Roster)> ImportedAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        return (database, await new RosterRepository(database).GetAsync());
    }

    private static int Id(Roster roster, string workerId) => roster.Employees.Single(e => e.WorkerId == workerId).Id;

    private static Task<SaveResult> SaveAsync(Database database, RosterChanges roster) =>
        new ChangesRepository(database).SaveAsync(new ChangeSet(2026, [], [], roster), "tester");

    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("УБ90010112", null)]
    [InlineData("уб90010112", null)]
    [InlineData("AB12345678", null)]
    [InlineData("ӨҮ12345678", null)]
    [InlineData("УБ9001011", "Register No УБ9001011 isn't 10 letters and digits.")]
    [InlineData("УБ900101123", "Register No УБ900101123 isn't 10 letters and digits.")]
    [InlineData("УБ 9001011", "Register No УБ 9001011 isn't 10 letters and digits.")]
    public void Register_no_is_empty_or_ten_capitals_and_digits(string? number, string? problem) =>
        Assert.Equal(problem, RosterCheck.RegisterNoProblem(number));

    [Fact]
    public void The_same_register_no_twice_in_one_save_is_refused()
    {
        var changes = new RosterChanges(NewEmployees:
        [
            new("a", Altan with { WorkerId = "N1", RegisterNo = "УБ90010112" }),
            new("b", Altan with { WorkerId = "N2", RegisterNo = "уб90010112" }),
        ]);
        Assert.Equal("Register No УБ90010112 is used twice.", RosterCheck.Problem(changes, []));
    }

    [DatabaseFact]
    public async Task Register_no_is_saved_in_capitals_and_must_be_unique()
    {
        var (database, roster) = await ImportedAsync();
        await using var _ = database;
        var altan = Id(roster, "DE26010001");
        var numbered = Altan with { RegisterNo = "уб90010112" };
        await SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan, Altan, numbered)]));
        var saved = (await new RosterRepository(database).GetAsync()).Employees.Single(e => e.Id == altan);
        Assert.Equal(("DE26010001", "УБ90010112"), (saved.WorkerId, saved.RegisterNo));

        var chuluun = Id(roster, "DE26010003");
        var taken = await Assert.ThrowsAsync<ChangeRefusedException>(() => SaveAsync(database,
            new RosterChanges(EmployeeEdits: [new(chuluun, Chuluun, Chuluun with { RegisterNo = "УБ90010112" })])));
        Assert.Equal("Register No УБ90010112 already belongs to A. Altan.", taken.Message);

        // Clearing it is fine, and the screen's lower-case copy still matches the saved capitals.
        await SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan, numbered, Altan)]));
        Assert.Null((await new RosterRepository(database).GetAsync()).Employees.Single(e => e.Id == altan).RegisterNo);
    }

    [DatabaseFact]
    public async Task Delete_for_good_takes_only_removed_people_and_their_schedule()
    {
        var (database, roster) = await ImportedAsync();
        await using var _ = database;
        var altan = Id(roster, "DE26010001");
        var chuluun = Id(roster, "DE26010003");
        var deletion = new PeopleDeletion(database);

        var active = await Assert.ThrowsAsync<ChangeRefusedException>(() => deletion.DeleteAsync([altan], "tester"));
        Assert.StartsWith("A. Altan isn't removed.", active.Message);

        await SaveAsync(database, new RosterChanges(RemovedEmployees: [new(altan, Altan), new(chuluun, Chuluun)]));
        Assert.Equal(1, await deletion.DeleteAsync([altan], "tester"));

        await using var connection = await database.OpenAsync();
        Assert.Equal(0, await connection.ExecuteScalarAsync<int>(
            "SELECT count(*) FROM schedule_entries WHERE employee_id = @altan", new { altan }));
        Assert.Equal(0, await connection.ExecuteScalarAsync<int>(
            "SELECT count(*) FROM roster_periods WHERE employee_id = @altan", new { altan }));
        Assert.Equal("Deleted for good: A. Altan (DE26010001)", await connection.ExecuteScalarAsync<string>(
            "SELECT summary FROM change_log WHERE what = 'person' AND changed_by = 'tester'"));
        var left = Assert.Single(await new RosterRepository(database).GetRemovedAsync());
        Assert.Equal(chuluun, left.Id);

        var gone = await Assert.ThrowsAsync<ChangeRefusedException>(() => deletion.DeleteAsync([altan], "tester"));
        Assert.Equal($"Employee {altan} doesn't exist any more. Refresh and try again.", gone.Message);
    }
}

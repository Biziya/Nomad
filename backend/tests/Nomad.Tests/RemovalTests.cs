using Dapper;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

[Collection("database")]
public class RemovalTests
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

    private static int Id(Roster roster, string register) => roster.Employees.Single(e => e.RegisterNo == register).Id;

    private static Task<SaveResult> SaveAsync(Database database, RosterChanges roster, IReadOnlyList<string>? codes = null) =>
        new ChangesRepository(database).SaveAsync(new ChangeSet(2026, [], [], roster, codes), "tester");

    [DatabaseFact]
    public async Task Removed_person_disappears_but_keeps_their_schedule()
    {
        var (database, roster) = await ImportedAsync();
        await using var _ = database;
        var altan = Id(roster, "DE26010001");
        await SaveAsync(database, new RosterChanges(RemovedEmployees: [new(altan, Altan)]));

        Assert.DoesNotContain((await new RosterRepository(database).GetAsync()).Employees, e => e.Id == altan);
        var removed = Assert.Single(await new RosterRepository(database).GetRemovedAsync());
        Assert.Equal(("A.", "General", true), (removed.Surname, removed.Team, removed.TeamActive));
        await using var connection = await database.OpenAsync();
        Assert.Equal(2, await connection.ExecuteScalarAsync<int>(
            "SELECT count(*) FROM schedule_entries WHERE employee_id = @altan", new { altan }));
    }

    [DatabaseFact]
    public async Task Empty_team_and_department_are_archived_and_names_can_be_reused()
    {
        var (database, roster) = await ImportedAsync();
        await using var _ = database;
        var chuluun = Id(roster, "DE26010003");
        await SaveAsync(database, new RosterChanges(
            RemovedEmployees: [new(chuluun, Chuluun)],
            RemovedTeams: [new("GEOPHYSIC", "General")],
            RemovedDepartments: ["GEOPHYSIC"]));

        var after = await new RosterRepository(database).GetAsync();
        Assert.Equal(["GEOLOGY"], after.Departments.Select(d => d.Name));
        Assert.Equal(2, after.Teams.Count);
        Assert.False(Assert.Single(await new RosterRepository(database).GetRemovedAsync()).TeamActive);

        await SaveAsync(database, new RosterChanges(["GEOPHYSIC"], [new("GEOPHYSIC", "General")]));
        Assert.Equal(2, (await new RosterRepository(database).GetAsync()).Departments.Count);
    }

    [DatabaseFact]
    public async Task Team_with_people_and_department_with_teams_are_refused()
    {
        var (database, _) = await ImportedAsync();
        await using var _db = database;
        var team = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            SaveAsync(database, new RosterChanges(RemovedTeams: [new("GEOLOGY", "General")])));
        Assert.Equal("Team GEOLOGY / General has people now. Refresh and try again.", team.Message);

        var department = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            SaveAsync(database, new RosterChanges(RemovedDepartments: ["GEOLOGY"])));
        Assert.Equal("Department GEOLOGY still has teams.", department.Message);
    }

    [DatabaseFact]
    public async Task Restore_brings_a_person_back_and_their_register_stays_theirs()
    {
        var (database, roster) = await ImportedAsync();
        await using var _ = database;
        var altan = Id(roster, "DE26010001");
        await SaveAsync(database, new RosterChanges(RemovedEmployees: [new(altan, Altan)]));

        var reuse = await Assert.ThrowsAsync<ChangeRefusedException>(() => SaveAsync(database,
            new RosterChanges(NewEmployees: [new("k", Altan with { Surname = "Z." })])));
        Assert.Equal("Register number DE26010001 belongs to removed person A. Altan. Restore them instead.", reuse.Message);

        await SaveAsync(database, new RosterChanges(RestoredEmployees: [new(altan, "GEOLOGY", "Drilling")]));
        var back = (await new RosterRepository(database).GetAsync()).Employees.Single(e => e.Id == altan);
        Assert.Empty(await new RosterRepository(database).GetRemovedAsync());
        Assert.Equal("UB", (await new ScheduleRepository(database).GetYearAsync(2026)).Days[back.Id][0]);
    }

    [DatabaseFact]
    public async Task Removing_someone_another_person_just_edited_writes_nothing()
    {
        var (database, roster) = await ImportedAsync();
        await using var _ = database;
        var altan = Id(roster, "DE26010001");
        var stale = Altan with { WorkPhone = "00000000" };
        var e = await Assert.ThrowsAsync<ConflictException>(() =>
            SaveAsync(database, new RosterChanges(RemovedEmployees: [new(altan, stale)])));
        Assert.Equal([altan], e.People);
        Assert.Contains((await new RosterRepository(database).GetAsync()).Employees, x => x.Id == altan);
    }

    [DatabaseFact]
    public async Task Only_unused_codes_can_be_deleted()
    {
        var (database, roster) = await ImportedAsync();
        await using var _ = database;
        var used = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            SaveAsync(database, new RosterChanges(), ["UB"]));
        Assert.Equal("Code UB is used on 1 day, so it can't be deleted. Clear those days first.", used.Message);

        // Clearing the last XX day and deleting XX in one save works.
        var bold = Id(roster, "DE26010002");
        await new ChangesRepository(database).SaveAsync(
            new ChangeSet(2026, [new(bold, 349, "XX", "")], [], null, ["XX", "R+T"]), "tester");
        var codes = (await new CodeRepository(database).ListAsync()).Select(c => c.Code).ToList();
        Assert.DoesNotContain("XX", codes);
        Assert.DoesNotContain("R+T", codes);
    }
}

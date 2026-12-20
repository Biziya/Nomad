using Dapper;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

[Collection("database")]
public class RosterChangesTests
{
    // Sample: GEOLOGY (General, Drilling), GEOPHYSIC (General); Altan in GEOLOGY / General.
    private static async Task<(Database Database, Employee Altan)> ImportedAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        var roster = await new RosterRepository(database).GetAsync();
        return (database, roster.Employees.Single(e => e.WorkerId == "DE26010001"));
    }

    private static readonly PersonValues Altan = new("GEOLOGY", "General", "A.", "Altan", "DE26010001", "99112233");

    private static Task<SaveResult> SaveAsync(Database database, RosterChanges roster, params CellChange[] cells) =>
        new ChangesRepository(database).SaveAsync(new ChangeSet(2026, cells, [], roster), "tester");

    private static async Task<List<string>> UnitsAsync(Database database)
    {
        await using var connection = await database.OpenAsync();
        return (await connection.QueryAsync<string>("""
            SELECT d.name || ' / ' || t.name FROM teams t JOIN departments d ON d.id = t.department_id ORDER BY 1
            """)).ToList();
    }

    [DatabaseFact]
    public async Task Order_saves_with_new_people_and_rejects_stale_or_duplicate_positions()
    {
        var (database, _) = await ImportedAsync();
        await using var _db = database;
        var before = new RosterOrder(["GEOLOGY", "GEOPHYSIC"],
            [new("GEOLOGY", "General", ["1"]), new("GEOLOGY", "Drilling", ["2"]), new("GEOPHYSIC", "General", ["3"])]);
        var after = new RosterOrder(["GEOPHYSIC", "GEOLOGY"],
            [before.Teams[2], before.Teams[1], new("GEOLOGY", "General", ["a", "1", "b"])]);
        var changes = new RosterChanges(NewEmployees:
            [new("a", Altan with { WorkerId = null }), new("b", Altan with { WorkerId = "" })],
            Order: new(before, after));
        var invalid = after with { Teams = [after.Teams[0], after.Teams[1], new("GEOLOGY", "General", ["1", "1"])] };
        await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            SaveAsync(database, changes with { Order = new(before, invalid) }));
        await SaveAsync(database, changes);
        var roster = await new RosterRepository(database).GetAsync();
        Assert.Equal("GEOPHYSIC", roster.Departments[0].Name);
        Assert.Equal("Drilling", roster.Teams.First(t => t.DepartmentId == 1).Name);
        Assert.Equal([null, "DE26010001", null], roster.Employees.Where(e => e.TeamId == 1).Select(e => e.WorkerId));
        await Assert.ThrowsAsync<ChangeRefusedException>(() => SaveAsync(database, changes));
    }

    [DatabaseFact]
    public async Task New_department_team_and_person_with_cells_save_together()
    {
        var (database, _) = await ImportedAsync();
        await using var _db = database;
        var dorj = new PersonValues("DRILLING", "Rig 1", "D.", "Dorj", "DE26010009", "");
        var result = await SaveAsync(database,
            new RosterChanges(["DRILLING"], [new("DRILLING", "Rig 1")], NewEmployees: [new("new-1", dorj)]),
            new CellChange(0, 4, "", "S", "new-1"));

        Assert.Equal(new SaveResult(1, 0, 1), result);
        Assert.Contains("DRILLING / Rig 1", await UnitsAsync(database));
        var saved = (await new RosterRepository(database).GetAsync()).Employees.Single(e => e.WorkerId == "DE26010009");
        Assert.Null(saved.WorkPhone);
        Assert.Equal("S", (await new ScheduleRepository(database).GetYearAsync(2026)).Days[saved.Id][4]);
    }

    [DatabaseFact]
    public async Task Edit_and_move_a_person()
    {
        var (database, altan) = await ImportedAsync();
        await using var _db = database;
        var after = Altan with { Team = "Drilling", WorkPhone = "88001122" };
        Assert.Equal(new SaveResult(0, 0, 1),
            await SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan.Id, Altan, after)])));

        var roster = await new RosterRepository(database).GetAsync();
        var moved = roster.Employees.Single(e => e.Id == altan.Id);
        Assert.Equal("88001122", moved.WorkPhone);
        Assert.Equal("Drilling", roster.Teams.Single(t => t.Id == moved.TeamId).Name);
        Assert.Equal("UB", (await new ScheduleRepository(database).GetYearAsync(2026)).Days[altan.Id][0]);
    }

    [DatabaseFact]
    public async Task Rename_a_department_then_one_of_its_teams()
    {
        var (database, altan) = await ImportedAsync();
        await using var _db = database;
        await SaveAsync(database, new RosterChanges(Renames:
            [new("department", "", "GEOLOGY", "GEO"), new("team", "GEO", "Drilling", "Rig")]));

        Assert.Equal(["GEO / General", "GEO / Rig", "GEOPHYSIC / General"], await UnitsAsync(database));
        var roster = await new RosterRepository(database).GetAsync();
        Assert.Contains(roster.Employees, e => e.Id == altan.Id); // people follow their team
    }

    [DatabaseFact]
    public async Task Clashing_names_and_registers_are_refused_and_write_nothing()
    {
        var (database, altan) = await ImportedAsync();
        await using var _db = database;

        var team = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            SaveAsync(database, new RosterChanges(["NEW"], [new("GEOLOGY", "drilling")])));
        Assert.Equal("Team GEOLOGY / drilling already exists.", team.Message);
        Assert.DoesNotContain("NEW / General", await UnitsAsync(database));

        var register = await Assert.ThrowsAsync<ChangeRefusedException>(() => SaveAsync(database,
            new RosterChanges(EmployeeEdits: [new(altan.Id, Altan, Altan with { WorkerId = "DE26010002" })])));
        Assert.Equal("Worker ID DE26010002 is already used.", register.Message);

        var rename = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            SaveAsync(database, new RosterChanges(Renames: [new("department", "", "GONE", "X")])));
        Assert.Equal("Department GONE doesn't exist any more. Refresh and try again.", rename.Message);
    }

    [DatabaseFact]
    public async Task Someone_else_editing_first_writes_nothing()
    {
        var (database, altan) = await ImportedAsync();
        await using var _db = database;
        var stale = Altan with { WorkPhone = "11111111" }; // the database has 99112233
        var e = await Assert.ThrowsAsync<ConflictException>(() => SaveAsync(database,
            new RosterChanges(["NEW"], [new("NEW", "General")],
                EmployeeEdits: [new(altan.Id, stale, stale with { Surname = "B." })])));

        Assert.Equal([altan.Id], e.People);
        Assert.DoesNotContain("NEW / General", await UnitsAsync(database));
        var roster = await new RosterRepository(database).GetAsync();
        Assert.Equal("A.", roster.Employees.Single(x => x.Id == altan.Id).Surname);
    }

    [DatabaseFact]
    public async Task Roster_and_cycle_start_are_saved_cleared_and_checked()
    {
        var (database, altan) = await ImportedAsync();
        await using var _db = database;
        var onRoster = Altan with { Roster = "5/4", CycleStart = "2027-01-16" };
        await SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan.Id, Altan, onRoster)]));
        var saved = (await new RosterRepository(database).GetAsync()).Employees.Single(e => e.Id == altan.Id);
        Assert.Equal(("5/4", "2027-01-16"), (saved.Roster, saved.CycleStart));

        // A screen that still shows Altan without a roster is out of date.
        var stale = await Assert.ThrowsAsync<ConflictException>(() => SaveAsync(database,
            new RosterChanges(EmployeeEdits: [new(altan.Id, Altan, Altan with { Roster = "14/14", CycleStart = "2027-02-01" })])));
        Assert.Equal([altan.Id], stale.People);

        await SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan.Id, onRoster, Altan)]));
        var cleared = (await new RosterRepository(database).GetAsync()).Employees.Single(e => e.Id == altan.Id);
        Assert.Equal((null, null), (cleared.Roster, cleared.CycleStart));
    }

    [DatabaseFact]
    public async Task Job_title_is_saved_and_cleared_with_an_edit()
    {
        var (database, altan) = await ImportedAsync();
        await using var _db = database;
        var titled = Altan with { JobTitle = "Chief geologist" };
        await SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan.Id, Altan, titled)]));
        Assert.Equal("Chief geologist", (await new RosterRepository(database).GetAsync()).Employees.Single(e => e.Id == altan.Id).JobTitle);

        // The screen showed no title, but there is one now: someone edited first.
        await Assert.ThrowsAsync<ConflictException>(() =>
            SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan.Id, Altan, Altan with { GivenName = "Alt" })])));

        await SaveAsync(database, new RosterChanges(EmployeeEdits: [new(altan.Id, titled, titled with { JobTitle = " " })]));
        Assert.Null((await new RosterRepository(database).GetAsync()).Employees.Single(e => e.Id == altan.Id).JobTitle);
    }

    [Theory]
    [InlineData("9911223", false)]
    [InlineData("991122334", false)]
    [InlineData("9911-223", false)]
    [InlineData("99112233", true)]
    [InlineData("", true)]
    [InlineData(null, true)]
    public void A_new_or_changed_phone_must_be_8_digits(string? phone, bool fine)
    {
        var person = Altan with { WorkPhone = phone };
        var problem = Nomad.Api.Changes.RosterCheck.Problem(new RosterChanges(NewEmployees: [new("n", person)]), []);
        Assert.Equal(fine, problem is null);
        if (!fine) Assert.Equal($"A. Altan: phone {phone} isn't 8 digits.", problem);
    }

    [Fact]
    public void An_older_phone_left_as_it_is_does_not_block_an_edit()
    {
        var old = Altan with { WorkPhone = "976-99112233" };
        Assert.Null(Nomad.Api.Changes.RosterCheck.Problem(
            new RosterChanges(EmployeeEdits: [new(1, old, old with { JobTitle = "Driller" })]), []));
        Assert.NotNull(Nomad.Api.Changes.RosterCheck.Problem(
            new RosterChanges(EmployeeEdits: [new(1, old, old with { WorkPhone = "976-9911" })]), []));
    }
}

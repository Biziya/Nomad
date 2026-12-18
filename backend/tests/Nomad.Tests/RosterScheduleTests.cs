using Dapper;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

/// <summary>The schedule is the roster with stored exceptions on top.</summary>
[Collection("database")]
public class RosterScheduleTests
{
    // Dorj works 14/14 from Monday 5 January 2026 (day 4): days 4–17 S, 18–31 R, 32–45 S...
    private static readonly PersonValues Dorj =
        new("GEOLOGY", "General", "D.", "Dorj", "DE26010009", null, "14/14", "2026-01-05");

    private static async Task<(Database Database, int Dorj)> StartAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        await Save(database, new ChangeSet(2026, [], [], new RosterChanges(NewEmployees: [new("new-1", Dorj)])));
        var roster = await new RosterRepository(database).GetAsync();
        return (database, roster.Employees.Single(e => e.RegisterNo == Dorj.RegisterNo).Id);
    }

    private static Task<SaveResult> Save(Database database, ChangeSet set) =>
        new ChangesRepository(database).SaveAsync(set, "tester");

    private static async Task<int> StoredAsync(Database database, int id)
    {
        await using var connection = await database.OpenAsync();
        return await connection.ExecuteScalarAsync<int>("SELECT count(*) FROM schedule_entries WHERE employee_id = @id", new { id });
    }

    [DatabaseFact]
    public async Task Roster_days_come_from_the_cycle_start_and_nothing_is_stored()
    {
        var (database, dorj) = await StartAsync();
        await using var _ = database;

        var year = await new ScheduleRepository(database).GetYearAsync(2026);

        var days = year.Days[dorj];
        Assert.Equal(["", "", "", "", "S"], days[..5]);
        Assert.Equal(("S", "R", "R", "S"), (days[17], days[18], days[31], days[32]));
        Assert.False(year.Exceptions.ContainsKey(dorj));
        Assert.Equal(0, await StoredAsync(database, dorj));
        // The cycle runs on into the next year: 1 January 2027 is day 361 of it, a rest day.
        Assert.Equal("R", (await new ScheduleRepository(database).GetYearAsync(2027)).Days[dorj][0]);
    }

    [DatabaseFact]
    public async Task A_different_code_is_an_exception_and_the_roster_value_removes_it()
    {
        var (database, dorj) = await StartAsync();
        await using var _ = database;
        var schedule = new ScheduleRepository(database);

        await Save(database, new ChangeSet(2026, [new(dorj, 10, "S", "UB"), new(dorj, 20, "R", "")], []));
        var year = await schedule.GetYearAsync(2026);
        Assert.Equal(("UB", ""), (year.Days[dorj][10], year.Days[dorj][20]));
        Assert.Equal([10, 20], year.Exceptions[dorj]);
        Assert.Equal(2, await StoredAsync(database, dorj));

        await Save(database, new ChangeSet(2026, [new(dorj, 10, "UB", "S"), new(dorj, 20, "", "R")], []));
        year = await schedule.GetYearAsync(2026);
        Assert.Equal(("S", "R"), (year.Days[dorj][10], year.Days[dorj][20]));
        Assert.Equal(0, await StoredAsync(database, dorj));
    }

    [DatabaseFact]
    public async Task A_stale_roster_value_is_a_conflict()
    {
        var (database, dorj) = await StartAsync();
        await using var _ = database;

        var e = await Assert.ThrowsAsync<ConflictException>(() =>
            Save(database, new ChangeSet(2026, [new(dorj, 10, "R", "UB")], [])));

        Assert.Equal("S", Assert.Single(e.Conflicts).Actual);
    }

    [DatabaseFact]
    public async Task Restarting_the_cycle_keeps_the_days_before_it()
    {
        var (database, dorj) = await StartAsync();
        await using var _ = database;
        var before = (await new ScheduleRepository(database).GetYearAsync(2026)).Days[dorj];

        // Back to site early: a new cycle from Sunday 1 March (day 59).
        await Save(database, new ChangeSet(2026, [], [],
            new RosterChanges(EmployeeEdits: [new(dorj, Dorj, Dorj with { CycleStart = "2026-03-01" })])));

        var after = (await new ScheduleRepository(database).GetYearAsync(2026)).Days[dorj];
        Assert.Equal(before[..59], after[..59]);
        Assert.Equal(Enumerable.Repeat("S", 14), after[59..73]);
        Assert.Equal("R", after[73]);
    }

    [DatabaseFact]
    public async Task Clearing_the_roster_ends_it_from_today()
    {
        var (database, dorj) = await StartAsync();
        await using var _ = database;

        await Save(database, new ChangeSet(2026, [], [],
            new RosterChanges(EmployeeEdits: [new(dorj, Dorj, Dorj with { Roster = null, CycleStart = null })])));

        await using var connection = await database.OpenAsync();
        var periods = (await connection.QueryAsync<(DateTime StartsOn, string? Roster)>(
            "SELECT starts_on, roster FROM roster_periods WHERE employee_id = @dorj ORDER BY starts_on", new { dorj })).ToList();
        Assert.Equal([(new DateTime(2026, 1, 5), (string?)"14/14"), (DateTime.Today, null)], periods);
    }
}

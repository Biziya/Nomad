using System.Net;
using System.Net.Http.Json;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

/// <summary>Every save is logged, and GET /api/history reads the log back.</summary>
[Collection("database")]
public class HistoryTests
{
    private static readonly PersonValues Altan = new("GEOLOGY", "General", "A.", "Altan", "DE26010001", "99112233");

    private static async Task<(Database Database, int Altan)> ImportedAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        var roster = await new RosterRepository(database).GetAsync();
        return (database, roster.Employees.Single(e => e.RegisterNo == "DE26010001").Id);
    }

    [DatabaseFact]
    public async Task A_save_logs_each_cell_person_and_code_with_who_saved_it()
    {
        var (database, altan) = await ImportedAsync();
        await using var _ = database;
        await new ChangesRepository(database).SaveAsync(new ChangeSet(2026,
            [new(altan, 1, "", "R"), new(altan, 0, "UB", "")],
            [new("YY", "Шинэ", "New", "#abcdef")],
            new RosterChanges(EmployeeEdits: [new(altan, Altan, Altan with { WorkPhone = "88001122" })])), @"CORP\boss");

        var history = new HistoryRepository(database);
        var log = await history.ListAsync(2026, 1, null);
        // A person edit is filed under the day it was saved.
        var saved = await history.ListAsync(DateTime.UtcNow.Year, DateTime.UtcNow.Month, null);

        Assert.All(log.Concat(saved), e => Assert.Equal(@"CORP\boss", e.By));
        var cells = log.Where(e => e.What == "cell").OrderBy(e => e.Day).ToList();
        Assert.Equal([("2026-01-01", "UB", ""), ("2026-01-02", "", "R")], cells.Select(c => (c.Day, c.Before, c.After)));
        Assert.All(cells, c => Assert.Equal("A.Altan", c.Person));
        var person = Assert.Single(saved, e => e.What == "person");
        Assert.Equal("Edited A.Altan: phone 99112233 → 88001122", person.Summary);
    }

    [DatabaseFact]
    public async Task History_filters_by_person_and_month_and_is_readable_by_a_guest()
    {
        var (database, altan) = await ImportedAsync();
        await using var _db = database;
        await new ChangesRepository(database).SaveAsync(
            new ChangeSet(2026, [new(altan, 40, "", "S"), new(altan, 1, "", "R")], []), "someone");
        using var api = new TestApi(database);
        var client = api.As(@"CORP\viewer");

        var february = await client.GetFromJsonAsync<List<HistoryEntry>>($"/api/history?year=2026&month=2&employee={altan}");
        var other = await client.GetFromJsonAsync<List<HistoryEntry>>($"/api/history?year=2026&employee={altan + 999}");

        Assert.Equal("2026-02-10", Assert.Single(february!).Day);
        Assert.Empty(other!);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/history?year=1990")).StatusCode);
    }
}

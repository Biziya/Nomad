using System.Net;
using System.Net.Http.Json;
using Dapper;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

/// <summary>Sign-in and roles through the real endpoints.</summary>
[Collection("database")]
public class AccessTests
{
    private const string Viewer = @"CORP\guest.person", Boss = @"CORP\Boss.Manager";

    private static async Task<(Database Database, TestApi Api, int Altan)> StartAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        var roster = await new RosterRepository(database).GetAsync();
        return (database, new TestApi(database), roster.Employees.Single(e => e.RegisterNo == "DE26010001").Id);
    }

    private static ChangeSet OneCell(int altan) => new(2026, [new(altan, 1, "", "R")], []);

    [DatabaseFact]
    public async Task Signed_out_requests_are_refused_except_health()
    {
        var (database, api, _) = await StartAsync();
        await using var _db = database;
        using var _api = api;
        var client = api.As(null);

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/roster")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/me")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.GetAsync("/api/health")).StatusCode);
    }

    [DatabaseFact]
    public async Task A_first_visit_signs_in_as_guest_who_can_read_but_not_save()
    {
        var (database, api, altan) = await StartAsync();
        await using var _db = database;
        using var _api = api;
        var client = api.As(Viewer);

        var me = await client.GetFromJsonAsync<Me>("/api/me");
        Assert.Equal(new Me("guest.person", Viewer, "CORP", "Guest"), me);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/roster")).StatusCode);

        var save = await client.PostAsJsonAsync("/api/changes", OneCell(altan));
        Assert.Equal(HttpStatusCode.Forbidden, save.StatusCode);
        var upload = await client.PostAsync("/api/import/excel/sheets", new MultipartFormDataContent());
        Assert.Equal(HttpStatusCode.Forbidden, upload.StatusCode);
        Assert.Equal("", (await new ScheduleRepository(database).GetYearAsync(2026)).Days[altan][1]);
    }

    [DatabaseFact]
    public async Task A_manager_saves_and_the_save_records_their_account()
    {
        var (database, api, altan) = await StartAsync();
        await using var _db = database;
        using var _api = api;
        // Set in a different case: Windows account names are not case-sensitive.
        await new UserRepository(database).SetRoleAsync(Boss.ToLowerInvariant(), AppUser.Manager);
        var client = api.As(Boss);

        Assert.Equal("Manager", (await client.GetFromJsonAsync<Me>("/api/me"))!.Role);
        var save = await client.PostAsJsonAsync("/api/changes", OneCell(altan));

        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        await using var connection = await database.OpenAsync();
        Assert.Equal(Boss, await connection.ExecuteScalarAsync<string>(
            "SELECT updated_by FROM schedule_entries WHERE employee_id = @altan AND work_date = '2026-01-02'", new { altan }));
    }

    [DatabaseFact]
    public async Task A_developer_may_save_too()
    {
        var (database, api, altan) = await StartAsync();
        await using var _db = database;
        using var _api = api;
        await new UserRepository(database).SetRoleAsync(@"CORP\dev", AppUser.Developer);

        var save = await api.As(@"CORP\dev").PostAsJsonAsync("/api/changes", OneCell(altan));

        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
    }

    private sealed record Me(string Name, string Account, string Domain, string Role);
}

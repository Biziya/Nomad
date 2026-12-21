using ClosedXML.Excel;
using Nomad.Api.Endpoints;
using System.Net;
using System.Net.Http.Json;
using Dapper;
using Nomad.Api.Auth;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

/// <summary>
/// The decision table in backend/Auth/README.md, row by row, through the real
/// endpoints. Roles and access come from the AD groups each request carries.
/// </summary>
[Collection("database")]
public class AccessTests
{
    private const string Users = @"CORP\Nomad_Users", Devs = @"CORP\Nomad_Developers", Bosses = @"CORP\Nomad_Managers";
    private const string Outsider = @"CORP\Someone_Else";
    private const string Person = @"CORP\Boss.Manager";

    private static readonly AuthGroups GroupsSet = new([Users], [Devs], [Bosses]);
    private static readonly AuthGroups AccessOff = new([], [Devs], [Bosses]);

    private static async Task<(Database Database, TestApi Api, int Altan)> StartAsync(AuthGroups groups)
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        var roster = await new RosterRepository(database).GetAsync();
        return (database, new TestApi(database, groups), roster.Employees.Single(e => e.WorkerId == "DE26010001").Id);
    }

    [DatabaseFact]
    public async Task Only_managers_can_submit_an_order()
    {
        var (database, api, _) = await StartAsync(GroupsSet);
        await using var _db = database;
        using var _api = api;
        var order = new RosterOrder([], []);
        var change = new ChangeSet(2026, [], [], new RosterChanges(Order: new(order, order)));
        using var response = await api.As(Person, [Devs]).PostAsJsonAsync("/api/changes", change);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [DatabaseFact]
    public async Task A_manager_also_in_the_developer_group_can_save_and_reload_schedule_order()
    {
        var (database, api, _) = await StartAsync(GroupsSet);
        await using var _db = database;
        using var _api = api;
        using var client = api.As(Person, Devs, Bosses);
        Assert.Equal("Manager", (await client.GetFromJsonAsync<Me>("/api/me"))!.Role);

        var before = new RosterOrder(["GEOLOGY", "GEOPHYSIC"],
            [new("GEOLOGY", "General", ["1"]), new("GEOLOGY", "Drilling", ["2"]), new("GEOPHYSIC", "General", ["3"])]);
        var after = before with { Teams = [before.Teams[1], before.Teams[0], before.Teams[2]] };
        var change = new ChangeSet(2026, [], [], new RosterChanges(Order: new(before, after)));
        using var response = await client.PostAsJsonAsync("/api/changes", change);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var roster = await new RosterRepository(database).GetAsync();
        Assert.Equal("Drilling", roster.Teams.First(t => t.DepartmentId == 1).Name);
    }

    [DatabaseFact]
    public async Task Guest_can_export_screen_values_with_merged_groups_and_colours()
    {
        var (database, api, _) = await StartAsync(GroupsSet);
        await using var _db = database;
        using var _api = api;
        var days = Enumerable.Repeat("", 31).ToArray();
        days[0] = "XX";
        days[1] = "NEW";
        var row = new ScheduleRow("new", "Ops", "East", "Surveyor", "T.One", "—", "01234567", days);
        var export = new ScheduleExport(2026, 12, [row, row with { Id = "2" }, row with { Id = "3", Department = "Field" }],
            new() { ["NEW"] = "#987654" });
        using var response = await api.As(Person, [Users]).PostAsJsonAsync("/api/schedule/export", export);
        response.EnsureSuccessStatusCode();
        Assert.Contains("Nomad-Schedule-2026-12.xlsx", response.Content.Headers.ContentDisposition!.FileName);
        using var book = new XLWorkbook(await response.Content.ReadAsStreamAsync());
        var sheet = book.Worksheet(1);
        Assert.InRange(sheet.Column(2).Width, 8, 10);
        Assert.Equal(0, sheet.Cell("B1").Style.Alignment.TextRotation);
        Assert.Equal(90, sheet.Cell("B4").Style.Alignment.TextRotation);
        Assert.True(sheet.Cell("D4").Style.Alignment.WrapText);
        Assert.InRange(sheet.Column(6).Width, 10, 12);
        Assert.Equal("01234567", sheet.Cell("F4").GetString());
        Assert.Equal("Tu", sheet.Cell("G2").GetString());
        Assert.Equal(XLColor.FromHtml("#123456"), sheet.Cell("G4").Style.Fill.BackgroundColor);
        Assert.Equal(XLColor.FromHtml("#987654"), sheet.Cell("H4").Style.Fill.BackgroundColor);
        Assert.NotEqual(sheet.Cell("K4").Style.Fill.BackgroundColor, sheet.Cell("J4").Style.Fill.BackgroundColor);
        Assert.True(sheet.Cell("A5").IsMerged());
        Assert.True(sheet.Cell("B5").IsMerged());
        Assert.False(sheet.Cell("B6").IsMerged());
        Assert.Equal(3, sheet.SheetView.SplitRow);
        Assert.Equal(6, sheet.SheetView.SplitColumn);
    }

    // Request, account (null = anonymous), the groups it carries, then the answer with AccessGroups empty and set.
    private static readonly (string Request, string? Account, string Groups, int Off, int On)[] Table =
    [
        ("GET /api/health", null, "", 204, 204),
        ("GET /api/me", null, "", 401, 401),
        ("GET /api/me", Person, Users, 200, 200),
        ("GET /api/me", Person, Outsider, 200, 200),
        ("GET /api/roster", null, "", 401, 401),
        ("GET /api/roster", Person, Users, 200, 200),
        ("GET /api/roster", Person, Devs, 200, 200),
        ("GET /api/roster", Person, Bosses, 200, 200),
        ("GET /api/roster", Person, Outsider, 200, 403),
        ("POST /api/changes", Person, Users, 403, 403),
        ("POST /api/changes", Person, Devs, 200, 200),
        ("POST /api/changes", Person, Bosses, 200, 200),
        ("POST /api/changes", Person, Outsider, 403, 403),
        ("POST /api/import/timesheet/preview", Person, Users, 403, 403),
        ("POST /api/import/timesheet/preview", Person, Outsider, 403, 403),
    ];

    [DatabaseFact]
    public Task Decision_table_with_no_access_groups() => CheckTable(AccessOff, on: false);

    [DatabaseFact]
    public Task Decision_table_with_access_groups_set() => CheckTable(GroupsSet, on: true);

    private static async Task CheckTable(AuthGroups groups, bool on)
    {
        var (database, api, altan) = await StartAsync(groups);
        await using var _db = database;
        using var _api = api;
        var wrong = new List<string>();
        var day = 0;
        foreach (var (request, account, carried, off, set) in Table)
        {
            var client = api.As(account, carried.Length == 0 ? [] : [carried]);
            var (method, path) = (request.Split(' ')[0], request.Split(' ')[1]);
            using var response = method == "GET"
                ? await client.GetAsync(path)
                : path == "/api/changes"
                    ? await client.PostAsJsonAsync(path, OneCell(altan, ++day))
                    : await client.PostAsync(path, new MultipartFormDataContent());
            var expected = on ? set : off;
            // An Excel upload with no file is a 400 once past the access check.
            var actual = (int)response.StatusCode == 400 && expected == 200 ? 200 : (int)response.StatusCode;
            if (actual != expected) wrong.Add($"{request} as {account ?? "anonymous"} in [{carried}]: {actual}, expected {expected}");
        }
        Assert.Empty(wrong);
    }

    [DatabaseFact]
    public async Task A_non_member_learns_who_they_are_but_is_not_recorded()
    {
        var (database, api, _) = await StartAsync(GroupsSet);
        await using var _db = database;
        using var _api = api;

        var me = await api.As(Person, Outsider).GetFromJsonAsync<Me>("/api/me");

        Assert.Equal(new Me("Boss.Manager", Person, "CORP", "", false), me);
        // The warning window names the group to ask for.
        var body = await api.As(Person, Outsider).GetStringAsync("/api/me");
        Assert.Contains("\"accessGroup\":\"CORP\\\\Nomad_Users\"", body, StringComparison.Ordinal);
        Assert.Equal(0, await CountUsers(database));
    }

    [DatabaseFact]
    public async Task A_member_is_recorded_once_and_last_seen_moves_on()
    {
        var (database, api, _) = await StartAsync(GroupsSet);
        await using var _db = database;
        using var _api = api;
        var client = api.As(Person, Users);

        Assert.Equal(new Me("Boss.Manager", Person, "CORP", "Guest", true), await client.GetFromJsonAsync<Me>("/api/me"));
        var first = await LastSeen(database);
        await client.GetAsync("/api/roster");
        Assert.Equal(first, await LastSeen(database));
        await Task.Delay(20);
        await client.GetAsync("/api/me");

        Assert.Equal(1, await CountUsers(database));
        Assert.True(await LastSeen(database) > first);
    }

    [DatabaseFact]
    public async Task With_no_access_groups_everyone_signed_in_is_authorized_as_Guest()
    {
        var (database, api, _) = await StartAsync(AccessOff);
        await using var _db = database;
        using var _api = api;

        var me = await api.As(Person).GetFromJsonAsync<Me>("/api/me");

        Assert.Equal(new Me("Boss.Manager", Person, "CORP", "Guest", true), me);
    }

    [DatabaseFact]
    public async Task A_manager_saves_and_the_save_records_their_account()
    {
        var (database, api, altan) = await StartAsync(GroupsSet);
        await using var _db = database;
        using var _api = api;
        var client = api.As(Person, Bosses);

        Assert.Equal("Manager", (await client.GetFromJsonAsync<Me>("/api/me"))!.Role);
        var save = await client.PostAsJsonAsync("/api/changes", OneCell(altan, 1));

        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        await using var connection = await database.OpenAsync();
        Assert.Equal(Person, await connection.ExecuteScalarAsync<string>(
            "SELECT updated_by FROM schedule_entries WHERE employee_id = @altan AND work_date = '2026-01-02'", new { altan }));
    }

    private static ChangeSet OneCell(int altan, int day) => new(2026, [new(altan, day, "", "R")], []);

    private static async Task<long> CountUsers(Database database)
    {
        await using var connection = await database.OpenAsync();
        return await connection.ExecuteScalarAsync<long>("SELECT count(*) FROM app_users");
    }

    private static async Task<DateTime> LastSeen(Database database)
    {
        await using var connection = await database.OpenAsync();
        return await connection.ExecuteScalarAsync<DateTime>("SELECT last_seen FROM app_users");
    }

    private sealed record Me(string Name, string Account, string Domain, string Role, bool IsAuthorized);
}

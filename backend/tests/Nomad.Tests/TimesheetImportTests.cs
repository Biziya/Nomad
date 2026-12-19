using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Dapper;
using Nomad.Api.Auth;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;
using Nomad.Api.Timesheet;

namespace Nomad.Tests;

/// <summary>Saving a timesheet: people, every day of its range, codes and the import record, in one transaction.</summary>
[Collection("database")]
public class TimesheetImportTests
{
    // Day of 2026 (0 = 1 January) for a date in the sample's range.
    private static int Day(int month, int day) => new DateOnly(2026, month, day).DayOfYear - 1;

    private static async Task<Database> StartAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        return database;
    }

    private static TimesheetFile Fixed(Action<List<TimesheetSample.Person>>? change = null)
    {
        var people = TimesheetSample.People(duplicate: false);
        change?.Invoke(people);
        using var book = TimesheetSample.Book(people);
        return TimesheetReaderTests.Read(book);
    }

    private static Task<TimesheetSaveResult> Save(Database database, TimesheetFile file,
        IReadOnlyDictionary<int, RowEdit>? edits = null) =>
        new TimesheetImportRepository(database).SaveAsync(file, "GEOS", edits, "tester");

    private static async Task<Dictionary<string, (int Id, string Surname, string Given, string? Title, string Department, string Team)>> People(Database database)
    {
        await using var connection = await database.OpenAsync();
        return (await connection.QueryAsync<(string, int, string, string, string?, string, string)>("""
            SELECT e.register_no, e.id, e.surname, e.given_name, e.job_title, d.name, t.name
              FROM employees e JOIN teams t ON t.id = e.team_id JOIN departments d ON d.id = t.department_id
            """)).ToDictionary(p => p.Item1, p => (p.Item2, p.Item3, p.Item4, p.Item5, p.Item6, p.Item7));
    }

    private static async Task<string[]> Year(Database database, int id) =>
        (await new ScheduleRepository(database).GetYearAsync(2026)).Days.TryGetValue(id, out var days) ? days : [];

    [DatabaseFact]
    public async Task Saving_writes_people_days_codes_and_an_import_record()
    {
        await using var database = await StartAsync();

        var result = await Save(database, Fixed());

        Assert.Equal((6, 0, 0, 6 * 41), (result.Added, result.Updated, result.Skipped, result.Days));
        var people = await People(database);
        var chief = people["AMNS062"];
        Assert.Equal(("BATBAATAR", "Munkh-Erdene", "Chief geologist", "GEOS", "General"),
            (chief.Surname, chief.Given, chief.Title, chief.Department, chief.Team));
        var days = await Year(database, chief.Id);
        Assert.Equal(("S", "S+T", "AL", ""), (days[Day(11, 21)], days[Day(11, 23)], days[Day(12, 21)], days[Day(11, 26)]));
        Assert.Equal("XYZ", (await Year(database, people["AMNS070"].Id))[Day(11, 26)]);
        Assert.Equal(("Ganjiguur", "AMARSAIKHAN", "Intern"), (people["INTERN-0001"].Given, people["INTERN-0001"].Surname, people["INTERN-0001"].Title));
        Assert.Equal("S", (await Year(database, people["INTERN-0001"].Id))[Day(11, 21)]);
        // Taken as written: no capitals to split on, so the whole name is the given name.
        Assert.Equal(("Nurbolat.S", ""), (people["AMNS070"].Given, people["AMNS070"].Surname));

        var codes = (await new CodeRepository(database).ListAsync()).ToDictionary(c => c.Code);
        Assert.Equal("Worked days at site", codes["S"].NameEn);
        Assert.Equal("Geology field day", codes["GEO"].NameEn);
        Assert.True(codes.ContainsKey("TL"));
        Assert.Equal(TimesheetCheck.UnknownName, codes["XYZ"].NameEn);

        var last = await new TimesheetImportRepository(database).LastAsync();
        Assert.Equal((TimesheetSample.FileName, "Nov-Dec", "GEOS", "2026-11-21", "2026-12-31", "tester", true),
            (last!.FileName, last.Sheet, last.Department, last.First, last.Last, last.ImportedBy, last.CanUndo));
        Assert.Equal((6, 0, 0, 246), (last.Added, last.Updated, last.Skipped, last.Days));
    }

    [DatabaseFact]
    public async Task Errors_block_the_save_and_nothing_is_written()
    {
        await using var database = await StartAsync();
        using var book = TimesheetSample.Book();

        var refused = await Assert.ThrowsAsync<TimesheetRefusedException>(() => Save(database, TimesheetReaderTests.Read(book)));

        Assert.Contains(refused.Problems, p => p.Message.Contains("AMNS146 is also used on row 13", StringComparison.Ordinal));
        Assert.DoesNotContain("AMNS062", (await People(database)).Keys);
        Assert.Null(await new TimesheetImportRepository(database).LastAsync());
    }

    [DatabaseFact]
    public async Task Saving_the_same_file_again_gives_the_same_result()
    {
        await using var database = await StartAsync();
        await Save(database, Fixed());
        var before = await People(database);
        var days = await Year(database, before["AMNS062"].Id);

        var again = await Save(database, Fixed());

        Assert.Equal((0, 0, 6), (again.Added, again.Updated, again.Unchanged));
        Assert.Equal(before, await People(database));
        Assert.Equal(days, await Year(database, before["AMNS062"].Id));
    }

    [DatabaseFact]
    public async Task An_existing_person_is_updated_keeps_their_team_and_only_the_range_changes()
    {
        await using var database = await StartAsync();
        var start = await People(database);

        var result = await Save(database, Fixed(p => p.Add(new("7", "Altan ALTANGEREL", "Geologist", "de26010001", [(0, "UB")]))));

        Assert.Equal(1, result.Updated);
        var altan = (await People(database))["DE26010001"];
        Assert.Equal(("ALTANGEREL", "Altan", "Geologist", "GEOLOGY", "General"),
            (altan.Surname, altan.Given, altan.Title, altan.Department, altan.Team));
        var days = await Year(database, altan.Id);
        Assert.Equal(("UB", "UB", ""), (days[0], days[Day(11, 21)], days[Day(12, 16)]));
        // Bold is not in the file: his 16 December stays.
        Assert.Equal("XX", (await Year(database, start["DE26010002"].Id))[Day(12, 16)]);
    }

    [DatabaseFact]
    public async Task Preview_counts_people_and_says_what_will_change()
    {
        await using var database = await StartAsync();
        var file = Fixed(p => p.Add(new("7", "Altan ALTANGEREL", "Geologist", "DE26010001", [])));

        var preview = await new TimesheetImportRepository(database).PreviewAsync(file, null, null);

        Assert.Equal((7, 6, 1, 0, 0), (preview.Counts.People, preview.Counts.New, preview.Counts.Update, preview.Counts.Skipped, preview.Counts.Errors));
        Assert.Equal("GEOS", preview.Department);
        Assert.Contains("GEOLOGY", preview.Departments);
        var altan = preview.People.Single(p => p.EmployeeCode == "DE26010001");
        Assert.Equal(["Name will be updated from Altan A. to Altan ALTANGEREL.", "Job title will be set to Geologist."], altan.Changes);
        Assert.Contains(preview.Problems, p => p.Message.Contains("code XYZ isn't in the code list", StringComparison.Ordinal));
        Assert.Equal("new", preview.Codes.Single(c => c.Code == "GEO").Status);
        Assert.Equal("unknown", preview.Codes.Single(c => c.Code == "XYZ").Status);
    }

    [DatabaseFact]
    public async Task Edits_from_the_preview_are_saved_and_fix_errors()
    {
        await using var database = await StartAsync();
        using var book = TimesheetSample.Book();

        await Save(database, TimesheetReaderTests.Read(book), new Dictionary<int, RowEdit>
        {
            [17] = new(EmployeeCode: "AMNS147"),
            [15] = new(Name: "Nurbolat SERIK", Days: new() { ["G"] = "UB" }),
        });

        var people = await People(database);
        Assert.Equal(("Nurbolat", "SERIK"), (people["AMNS070"].Given, people["AMNS070"].Surname));
        Assert.Equal("UB", (await Year(database, people["AMNS070"].Id))[Day(11, 21)]);
        Assert.Equal("Sarankhuu", people["AMNS147"].Given);
    }

    [DatabaseFact]
    public async Task An_intern_is_matched_by_name_and_takes_a_real_code_later()
    {
        await using var database = await StartAsync();
        await Save(database, Fixed());
        var intern = (await People(database))["INTERN-0001"].Id;

        var again = await Save(database, Fixed());
        Assert.Equal((0, 0, 6), (again.Added, again.Updated, again.Unchanged));

        var preview = await new TimesheetImportRepository(database).PreviewAsync(Fixed(), null,
            new Dictionary<int, RowEdit> { [16] = new(EmployeeCode: "AMNS300") });
        var row = preview.People.Single(p => p.Row == 16);
        Assert.Equal(("update", intern), (row.Status, row.Id!.Value));
        Assert.Equal(["Employee code will be set from INTERN-0001 to AMNS300."], row.Changes);

        var saved = await Save(database, Fixed(), new Dictionary<int, RowEdit> { [16] = new(EmployeeCode: "AMNS300") });
        var people = await People(database);
        Assert.Equal(intern, people["AMNS300"].Id);
        Assert.DoesNotContain("INTERN-0001", people.Keys);

        await new TimesheetImportRepository(database).UndoAsync(saved.Id, "tester");
        Assert.Equal(intern, (await People(database))["INTERN-0001"].Id);
    }

    [DatabaseFact]
    public async Task Days_that_match_the_roster_store_nothing()
    {
        await using var database = await StartAsync();
        await new ChangesRepository(database).SaveAsync(new ChangeSet(2026, [], [], new RosterChanges(NewEmployees:
            [new("n", new PersonValues("GEOLOGY", "General", "DORJ", "Dorj", "AMNS200", null, "14/14", "2026-11-21"))])), "t");
        // The roster gives S for 21 Nov – 4 Dec, R for 5–18 Dec, S again from 19 Dec; the file leaves 21 Nov empty.
        var codes = Enumerable.Range(1, 40).Select(d => (d, d < 14 || d >= 28 ? "S" : "R")).ToArray();

        await Save(database, Fixed(p => p.Add(new("8", "Dorj DORJ", "Driller", "AMNS200", codes))));

        var dorj = (await People(database))["AMNS200"].Id;
        await using var connection = await database.OpenAsync();
        Assert.Equal(1, await connection.ExecuteScalarAsync<int>("SELECT count(*) FROM schedule_entries WHERE employee_id = @dorj", new { dorj }));
        Assert.Equal(("", "S", "R"), ((await Year(database, dorj))[Day(11, 21)], (await Year(database, dorj))[Day(11, 22)], (await Year(database, dorj))[Day(12, 5)]));
    }

    [DatabaseFact]
    public async Task Undo_puts_back_people_days_and_codes()
    {
        await using var database = await StartAsync();
        var start = await People(database);
        var altanDays = await Year(database, start["DE26010001"].Id);
        var codes = await new CodeRepository(database).ListAsync();
        var repository = new TimesheetImportRepository(database);
        var saved = await Save(database, Fixed(p => p.Add(new("7", "Altan ALTANGEREL", "Geologist", "DE26010001", [(0, "UB")]))));

        await repository.UndoAsync(saved.Id, "tester");

        Assert.Equal(start, await People(database));
        Assert.Equal(altanDays, await Year(database, start["DE26010001"].Id));
        Assert.Equal(codes, await new CodeRepository(database).ListAsync());
        Assert.False((await repository.LastAsync())!.CanUndo);
        await Assert.ThrowsAsync<ChangeRefusedException>(() => repository.UndoAsync(saved.Id, "tester"));
    }

    [DatabaseFact]
    public async Task Undo_is_refused_once_an_imported_day_was_edited()
    {
        await using var database = await StartAsync();
        var saved = await Save(database, Fixed());
        var chief = (await People(database))["AMNS062"].Id;
        await new ChangesRepository(database).SaveAsync(new ChangeSet(2026, [new(chief, Day(11, 21), "S", "R")], []), "someone");

        var refused = await Assert.ThrowsAsync<ChangeRefusedException>(() => new TimesheetImportRepository(database).UndoAsync(saved.Id, "tester"));

        Assert.Equal("1 day was changed after this import, so it can't be undone.", refused.Message);
    }

    [DatabaseFact]
    public async Task The_API_previews_and_saves_for_editors_only()
    {
        await using var database = await StartAsync();
        var groups = new AuthGroups([], [@"CORP\Devs"], [@"CORP\Bosses"]);
        using var api = new TestApi(database, groups);
        var boss = api.As(@"CORP\Boss", @"CORP\Bosses");

        using var preview = await boss.PostAsync("/api/import/timesheet/preview", Upload(fixedCopy: true));
        Assert.Equal(HttpStatusCode.OK, preview.StatusCode);
        Assert.Contains("\"sheet\":\"Nov-Dec\"", await preview.Content.ReadAsStringAsync(), StringComparison.Ordinal);

        using var guest = await api.As(@"CORP\Guest").PostAsync("/api/import/timesheet/preview", Upload(fixedCopy: true));
        Assert.Equal(HttpStatusCode.Forbidden, guest.StatusCode);

        var pdf = new MultipartFormDataContent { { new ByteArrayContent([37, 80, 68, 70]), "file", "timesheet.pdf" } };
        using var wrong = await boss.PostAsync("/api/import/timesheet/preview", pdf);
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        Assert.Contains("This doesn't look like a timesheet.", await wrong.Content.ReadAsStringAsync(), StringComparison.Ordinal);

        var form = Upload(fixedCopy: true);
        form.Add(new StringContent("GEOS"), "department");
        using var save = await boss.PostAsync("/api/import/timesheet", form);
        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        var result = await save.Content.ReadFromJsonAsync<TimesheetSaveResult>();
        Assert.Equal((6, 246), (result!.Added, result.Days));

        var edited = WithDepartment(Upload(fixedCopy: false));
        edited.Add(new StringContent("{\"17\":{\"employeeCode\":\"AMNS148\"}}"), "edits");
        using var fixedByEdit = await boss.PostAsync("/api/import/timesheet/preview", edited);
        Assert.Contains("\"errors\":0", await fixedByEdit.Content.ReadAsStringAsync(), StringComparison.Ordinal);

        var bad = Upload(fixedCopy: true);
        bad.Add(new StringContent("not json"), "edits");
        using var refusedEdits = await boss.PostAsync("/api/import/timesheet/preview", bad);
        Assert.Equal(HttpStatusCode.BadRequest, refusedEdits.StatusCode);

        using var blocked = await boss.PostAsync("/api/import/timesheet", WithDepartment(Upload(fixedCopy: false)));
        Assert.Equal(HttpStatusCode.BadRequest, blocked.StatusCode);
    }

    private static MultipartFormDataContent WithDepartment(MultipartFormDataContent form)
    {
        form.Add(new StringContent("GEOS"), "department");
        return form;
    }

    private static MultipartFormDataContent Upload(bool fixedCopy)
    {
        using var book = TimesheetSample.Book(TimesheetSample.People(duplicate: !fixedCopy));
        var file = new ByteArrayContent(TimesheetSample.Save(book).ToArray());
        file.Headers.ContentType = new MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        return new MultipartFormDataContent { { file, "file", TimesheetSample.FileName } };
    }
}

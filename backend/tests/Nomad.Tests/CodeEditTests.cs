using Nomad.Api.Changes;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Tests;

/// <summary>Editing existing codes on the Settings page, and the usage counts it relies on.</summary>
[Collection("database")]
public class CodeEditTests
{
    // Sample: Altan has UB on day 0 and S on day 349; Bold has XX on day 349.
    private static async Task<Database> ImportedAsync()
    {
        var database = await TestDatabase.ResetAsync();
        await Migrator.MigrateAsync(database);
        await new BrowserImportRepository(database).ImportAsync(Sample.Import(), "test");
        return database;
    }

    private static ChangeSet Edit(params EditedCode[] codes) => new(2026, [], [], EditedCodes: codes);

    [DatabaseFact]
    public async Task Codes_list_how_many_saved_days_use_them()
    {
        await using var database = await ImportedAsync();
        var codes = (await new CodeRepository(database).ListAsync()).ToDictionary(c => c.Code);
        Assert.Equal(1, codes["UB"].Uses);
        Assert.Equal(1, codes["XX"].Uses);
        Assert.Equal(0, codes["OTH"].Uses);
    }

    [DatabaseFact]
    public async Task An_unused_code_can_be_renamed_and_described()
    {
        await using var database = await ImportedAsync();
        var result = await new ChangesRepository(database)
            .SaveAsync(Edit(new EditedCode("OTH", "OTX", "Бусад", "Other work", "#abcdef")), "tester");

        Assert.Equal(1, result.Edited);
        var codes = await new CodeRepository(database).ListAsync();
        Assert.DoesNotContain(codes, c => c.Code == "OTH");
        var renamed = Assert.Single(codes, c => c.Code == "OTX");
        Assert.Equal(("Бусад", "Other work", "#abcdef"), (renamed.NameMn, renamed.NameEn, renamed.Color));
    }

    [DatabaseFact]
    public async Task A_used_code_keeps_its_name_but_takes_new_descriptions()
    {
        await using var database = await ImportedAsync();
        var repository = new ChangesRepository(database);

        var rename = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            repository.SaveAsync(Edit(new EditedCode("UB", "UBX", "А", "B", "#000000")), "tester"));
        Assert.Equal("Code UB is used on 1 schedule day, so it can't be renamed.", rename.Message);

        var roster = await Assert.ThrowsAsync<ChangeRefusedException>(() =>
            repository.SaveAsync(Edit(new EditedCode("R", "RR", "А", "B", "#000000")), "tester"));
        Assert.Equal("Code R is used by rosters, so it can't be renamed.", roster.Message);

        await repository.SaveAsync(Edit(new EditedCode("UB", "UB", "Шинэ утга", "New text", "#112233")), "tester");
        var ub = Assert.Single(await new CodeRepository(database).ListAsync(), c => c.Code == "UB");
        Assert.Equal(("Шинэ утга", "New text", 1), (ub.NameMn, ub.NameEn, ub.Uses));
    }

    [DatabaseFact]
    public async Task Renaming_to_a_taken_code_is_refused()
    {
        await using var database = await ImportedAsync();
        var e = await Assert.ThrowsAsync<ChangeRefusedException>(() => new ChangesRepository(database)
            .SaveAsync(Edit(new EditedCode("OTH", "UB", "А", "B", "#000000")), "tester"));
        Assert.Equal("Code UB already exists.", e.Message);
    }

    [Fact]
    public void Edits_are_checked_before_saving()
    {
        Assert.Null(ChangeCheck.Problem(Edit(new EditedCode("OTH", "OTX", "А", "B", "#000000"))));
        Assert.Equal("Code otx must be upper case with no spaces around it.",
            ChangeCheck.Problem(Edit(new EditedCode("OTH", "otx", "А", "B", "#000000"))));
        Assert.Equal("Code OTH needs both descriptions.",
            ChangeCheck.Problem(Edit(new EditedCode("OTH", "OTH", " ", "B", "#000000"))));
        Assert.Equal("Two codes are renamed to ZZ.", ChangeCheck.Problem(Edit(
            new EditedCode("OTH", "ZZ", "А", "B", "#000000"), new EditedCode("V", "ZZ", "А", "B", "#000000"))));
        Assert.Equal("Code V is both edited and deleted.", ChangeCheck.Problem(
            new ChangeSet(2026, [], [], RemovedCodes: ["V"], EditedCodes: [new("V", "V", "А", "B", "#000000")])));
    }
}

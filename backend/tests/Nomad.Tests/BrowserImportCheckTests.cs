using Nomad.Api.Data;
using Nomad.Api.Import;

namespace Nomad.Tests;

public class BrowserImportCheckTests
{
    [Fact]
    public void Sample_is_valid() => Assert.Null(BrowserImportCheck.Problem(Sample.Import()));

    [Fact]
    public void Duplicate_register_is_named()
    {
        var twin = new ImportEmployee("GEOLOGY", "General", "Z.", "Zaya", "DE26010001", null, Sample.Days());
        Assert.Equal("Register number DE26010001 is used twice.", BrowserImportCheck.Problem(Sample.Import(twin)));
    }

    [Fact]
    public void Wrong_day_count_is_named()
    {
        var shortYear = new ImportEmployee("GEOLOGY", "General", "Z.", "Zaya", "DE9", null, ["S"]);
        Assert.Equal("Z. Zaya has 1 days; 2026 has 365.", BrowserImportCheck.Problem(Sample.Import(shortYear)));
    }

    [Fact]
    public void Unknown_team_is_named()
    {
        var lost = new ImportEmployee("GEOLOGY", "Ghost", "Z.", "Zaya", "DE9", null, Sample.Days());
        Assert.Equal("Z. Zaya is in unknown team \"GEOLOGY / Ghost\".", BrowserImportCheck.Problem(Sample.Import(lost)));
    }

    [Fact]
    public void Bad_colour_is_named()
    {
        var data = Sample.Import() with { Codes = [new ImportCode("YY", "a", "b", "red")] };
        Assert.Equal("Code YY has colour \"red\"; use #rrggbb.", BrowserImportCheck.Problem(data));
    }
}

using Nomad.Api.Changes;
using Nomad.Api.Data;

namespace Nomad.Tests;

public class ChangeCheckTests
{
    private static ChangeSet Save(params CellChange[] cells) => new(2026, cells, []);

    [Fact]
    public void A_normal_save_is_fine() =>
        Assert.Null(ChangeCheck.Problem(Save(new CellChange(1, 0, "", "UB"), new CellChange(1, 1, "S", ""))));

    [Fact]
    public void Empty_save_is_refused() =>
        Assert.Equal("There is nothing to save.", ChangeCheck.Problem(Save()));

    [Fact]
    public void Day_outside_the_year_is_named() =>
        Assert.Equal("Day 365 is outside 2026.", ChangeCheck.Problem(Save(new CellChange(1, 365, "", "S"))));

    [Fact]
    public void Same_cell_twice_is_named() =>
        Assert.Equal("Employee 1, day 3 is changed twice.",
            ChangeCheck.Problem(Save(new CellChange(1, 2, "", "S"), new CellChange(1, 2, "", "R"))));

    [Fact]
    public void No_op_cell_is_named() =>
        Assert.Equal("Employee 1, day 1: nothing changes.", ChangeCheck.Problem(Save(new CellChange(1, 0, "S", "S"))));

    [Fact]
    public void Bad_colour_is_named() =>
        Assert.Equal("Code YY has colour \"red\"; use #rrggbb.",
            ChangeCheck.Problem(new ChangeSet(2026, [], [new("YY", "Ю", "Why", "red")])));

    [Fact]
    public void Code_without_descriptions_is_named() =>
        Assert.Equal("Code YY needs both descriptions.",
            ChangeCheck.Problem(new ChangeSet(2026, [], [new("YY", "", "Why", "#123456")])));
}

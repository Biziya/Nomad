using Nomad.Api.Changes;
using Nomad.Api.Data;

namespace Nomad.Tests;

public class RosterCheckTests
{
    private static readonly PersonValues Zaya = new("GEOLOGY", "General", "Z.", "Zaya", "DE9", null);

    private static string? Problem(RosterChanges roster, params CellChange[] cells) =>
        ChangeCheck.Problem(new ChangeSet(2026, cells, [], roster));

    [Fact]
    public void Team_only_save_is_fine() =>
        Assert.Null(Problem(new RosterChanges(NewEmployees: [new("k1", Zaya)]), new CellChange(0, 3, "", "S", "k1")));

    [Fact]
    public void Cell_for_an_unknown_new_person_is_named() =>
        Assert.Equal("A cell names new person \"k2\", who isn't in this save.",
            Problem(new RosterChanges(NewEmployees: [new("k1", Zaya)]), new CellChange(0, 3, "", "S", "k2")));

    [Fact]
    public void Same_register_twice_is_named() =>
        Assert.Equal("Register number DE9 is used twice.",
            Problem(new RosterChanges(NewEmployees: [new("k1", Zaya), new("k2", Zaya with { Surname = "Y." })])));

    [Fact]
    public void Person_without_a_team_is_named() =>
        Assert.Equal("Z. Zaya needs a team.", Problem(new RosterChanges(NewEmployees: [new("k1", Zaya with { Team = "" })])));

    [Fact]
    public void Unknown_rename_kind_is_named() =>
        Assert.Equal("Unknown rename \"office\".", Problem(new RosterChanges(Renames: [new("office", "", "A", "B")])));

    [Fact]
    public void Edit_that_changes_nothing_is_named() =>
        Assert.Equal("Z. Zaya: nothing changes.", Problem(new RosterChanges(EmployeeEdits: [new(5, Zaya, Zaya)])));

    [Theory]
    [InlineData("14/14", "2027-01-16", null)]
    [InlineData("5/4", "2027-01-16", null)]
    [InlineData(null, null, null)]
    [InlineData("7/7", "2027-01-16", "Z. Zaya: roster 7/7 isn't 14/14 or 5/4.")]
    [InlineData("14/14", null, "Z. Zaya: a roster needs a cycle start date.")]
    [InlineData(null, "2027-01-16", "Z. Zaya: a cycle start needs a roster.")]
    [InlineData("5/4", "16.01.2027", "Z. Zaya: cycle start 16.01.2027 isn't a date like 2027-01-16.")]
    public void Roster_needs_a_known_kind_and_a_start_date(string? roster, string? start, string? problem) =>
        Assert.Equal(problem, Problem(new RosterChanges(
            NewEmployees: [new("k1", Zaya with { Roster = roster, CycleStart = start })])));
}

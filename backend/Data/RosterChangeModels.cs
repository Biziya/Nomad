namespace Nomad.Api.Data;

/// <summary>
/// The team part of a Save: new departments and teams, renames, new people
/// and edited people. All names are as they will be after the save.
/// </summary>
public sealed record RosterChanges(
    IReadOnlyList<string>? Departments = null,
    IReadOnlyList<ImportTeam>? Teams = null,
    IReadOnlyList<Rename>? Renames = null,
    IReadOnlyList<NewEmployee>? NewEmployees = null,
    IReadOnlyList<EmployeeEdit>? EmployeeEdits = null,
    IReadOnlyList<EmployeeRemoval>? RemovedEmployees = null,
    IReadOnlyList<EmployeeRestore>? RestoredEmployees = null,
    IReadOnlyList<ImportTeam>? RemovedTeams = null,
    IReadOnlyList<string>? RemovedDepartments = null,
    OrderChange? Order = null)
{
    public bool IsEmpty => Order is null &&
        (Departments?.Count ?? 0) + (Teams?.Count ?? 0) + (Renames?.Count ?? 0)
        + (NewEmployees?.Count ?? 0) + (EmployeeEdits?.Count ?? 0)
        + (RemovedEmployees?.Count ?? 0) + (RestoredEmployees?.Count ?? 0)
        + (RemovedTeams?.Count ?? 0) + (RemovedDepartments?.Count ?? 0) == 0;
}

public sealed record OrderChange(RosterOrder Before, RosterOrder After);
public sealed record RosterOrder(string[] Departments, OrderedTeam[] Teams);
public sealed record OrderedTeam(string Department, string Name, string[] People);

/// <summary>
/// Kind is "department" or "team". For a team, Department is its department's
/// name after any department renames in the same save.
/// </summary>
public sealed record Rename(string Kind, string Department, string From, string To);

/// <summary>
/// Everything about a person that a manager can edit. Roster and CycleStart
/// ("yyyy-MM-dd") are both set or both empty. WorkPhone, when set, is 8 digits;
/// RegisterNo, when set, is 10 capitals and digits (RosterCheck).
/// </summary>
public sealed record PersonValues(
    string Department, string Team, string Surname, string GivenName, string? WorkerId, string? WorkPhone,
    string? Roster = null, string? CycleStart = null, string? JobTitle = null, string? RegisterNo = null);

/// <summary>Key is the screen's temporary id; cells for this person use it as NewKey.</summary>
public sealed record NewEmployee(string Key, PersonValues Values);

/// <summary>Before is what the screen showed; if the database differs, someone edited first.</summary>
public sealed record EmployeeEdit(int Id, PersonValues Before, PersonValues After);

/// <summary>Archives a person; Before works as for an edit. Their schedule stays.</summary>
public sealed record EmployeeRemoval(int Id, PersonValues Before);

/// <summary>Brings an archived person back into an active team.</summary>
public sealed record EmployeeRestore(int Id, string Department, string Team);

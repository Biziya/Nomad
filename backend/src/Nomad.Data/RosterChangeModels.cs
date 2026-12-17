namespace Nomad.Data;

/// <summary>
/// The team part of a Save: new departments and teams, renames, new people
/// and edited people. All names are as they will be after the save.
/// </summary>
public sealed record RosterChanges(
    IReadOnlyList<string>? Departments = null,
    IReadOnlyList<ImportTeam>? Teams = null,
    IReadOnlyList<Rename>? Renames = null,
    IReadOnlyList<NewEmployee>? NewEmployees = null,
    IReadOnlyList<EmployeeEdit>? EmployeeEdits = null)
{
    public bool IsEmpty =>
        (Departments?.Count ?? 0) + (Teams?.Count ?? 0) + (Renames?.Count ?? 0)
        + (NewEmployees?.Count ?? 0) + (EmployeeEdits?.Count ?? 0) == 0;
}

/// <summary>
/// Kind is "department" or "team". For a team, Department is its department's
/// name after any department renames in the same save.
/// </summary>
public sealed record Rename(string Kind, string Department, string From, string To);

/// <summary>Everything about a person that a manager can edit.</summary>
public sealed record PersonValues(
    string Department, string Team, string Surname, string GivenName, string RegisterNo, string? WorkPhone);

/// <summary>Key is the screen's temporary id; cells for this person use it as NewKey.</summary>
public sealed record NewEmployee(string Key, PersonValues Values);

/// <summary>Before is what the screen showed; if the database differs, someone edited first.</summary>
public sealed record EmployeeEdit(int Id, PersonValues Before, PersonValues After);

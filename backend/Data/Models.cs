namespace Nomad.Api.Data;

public sealed record Department(int Id, string Name, int SortOrder);

public sealed record Team(int Id, int DepartmentId, string Name);

/// <summary>
/// Roster is "14/14", "5/4" or null; CycleStart ("2027-01-16") is the first
/// site day the rotation counts from, set exactly when Roster is.
/// </summary>
public sealed record Employee(
    int Id, int TeamId, string Surname, string GivenName, string RegisterNo, string? WorkPhone,
    string? Roster = null, string? CycleStart = null);

/// <summary>The rosters a person can follow, and their site and rest days.</summary>
public static class Rosters
{
    public static readonly IReadOnlyDictionary<string, (int SiteDays, int RestDays)> Kinds =
        new Dictionary<string, (int, int)> { ["14/14"] = (14, 14), ["5/4"] = (35, 28) };
}

/// <summary>A removed person; TeamActive is false when their team was removed too.</summary>
public sealed record RemovedEmployee(
    int Id, string Surname, string GivenName, string RegisterNo, string? WorkPhone,
    string Department, string Team, bool TeamActive, DateTime RemovedAt);

public sealed record ShiftCode(string Code, string NameMn, string NameEn, string Color, int SortOrder);

public sealed record Roster(
    IReadOnlyList<Department> Departments, IReadOnlyList<Team> Teams, IReadOnlyList<Employee> Employees);

/// <summary>
/// One year of codes per employee: Days[0] is 1 January, "" is an empty cell.
/// Days are the roster with exceptions on top; Exceptions lists, per employee,
/// the day numbers that differ from the roster (the ones stored).
/// </summary>
public sealed record YearSchedule(
    int Year, IReadOnlyDictionary<int, string[]> Days, IReadOnlyDictionary<int, int[]> Exceptions);

/// <summary>A signed-in person: DOMAIN\name, a name to show, and Guest, Developer or Manager.</summary>
public sealed record AppUser(string Account, string DisplayName, string Role)
{
    public const string Guest = "Guest", Developer = "Developer", Manager = "Manager";
}

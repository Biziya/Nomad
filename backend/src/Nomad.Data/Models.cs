namespace Nomad.Data;

public sealed record Department(int Id, string Name, int SortOrder);

public sealed record Team(int Id, int DepartmentId, string Name);

public sealed record Employee(
    int Id, int TeamId, string Surname, string GivenName, string RegisterNo, string? WorkPhone);

public sealed record ShiftCode(string Code, string NameMn, string NameEn, string Color, int SortOrder);

public sealed record Roster(
    IReadOnlyList<Department> Departments, IReadOnlyList<Team> Teams, IReadOnlyList<Employee> Employees);

/// <summary>One year of codes per employee: Days[0] is 1 January, "" is an empty cell.</summary>
public sealed record YearSchedule(int Year, IReadOnlyDictionary<int, string[]> Days);

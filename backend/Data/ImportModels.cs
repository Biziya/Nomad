namespace Nomad.Api.Data;

/// <summary>Everything one browser holds, sent once to fill an empty database.</summary>
public sealed record BrowserImport(
    int Year,
    IReadOnlyList<string> Departments,
    IReadOnlyList<ImportTeam> Teams,
    IReadOnlyList<ImportEmployee> Employees,
    IReadOnlyList<ImportCode> Codes);

public sealed record ImportTeam(string Department, string Name);

/// <summary>Days holds one code per day of Year ("" for empty), as shown on screen.</summary>
public sealed record ImportEmployee(
    string Department, string Team, string Surname, string GivenName,
    string RegisterNo, string? WorkPhone, IReadOnlyList<string> Days);

public sealed record ImportCode(string Code, string NameMn, string NameEn, string Color);

public sealed record ImportResult(int Departments, int Teams, int Employees, int Codes, int Days);

/// <summary>The database already holds a roster, so an import could duplicate it.</summary>
public sealed class DatabaseNotEmptyException()
    : InvalidOperationException("The database already has data, so nothing was imported.");

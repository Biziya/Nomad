using System.Text.RegularExpressions;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Api.Import;

/// <summary>Checks a browser import before any of it reaches the database.</summary>
public static partial class BrowserImportCheck
{
    /// <summary>The first problem found, in plain words, or null when it is fine.</summary>
    public static string? Problem(BrowserImport? data)
    {
        if (data is null) return "The import is empty.";
        if (data.Year is < 2000 or > 2100) return "Year must be between 2000 and 2100.";
        if (data.Employees.Count == 0) return "There are no employees to import.";

        if (data.Departments.Any(string.IsNullOrWhiteSpace)) return "A department has no name.";
        if (Duplicate(data.Departments) is { } dept) return $"Department \"{dept}\" is listed twice.";

        var departments = data.Departments.ToHashSet();
        foreach (var team in data.Teams)
        {
            if (string.IsNullOrWhiteSpace(team.Name)) return $"A team in {team.Department} has no name.";
            if (!departments.Contains(team.Department)) return $"Team \"{team.Name}\" names unknown department \"{team.Department}\".";
        }
        if (Duplicate(data.Teams.Select(t => t.Department + " / " + t.Name)) is { } unit)
            return $"Team \"{unit}\" is listed twice.";

        var teams = data.Teams.Select(t => (t.Department, t.Name)).ToHashSet();
        var length = ScheduleRepository.DaysIn(data.Year);
        foreach (var e in data.Employees)
        {
            var who = $"{e.Surname} {e.GivenName}".Trim();
            if (string.IsNullOrWhiteSpace(e.Surname) || string.IsNullOrWhiteSpace(e.GivenName))
                return $"Employee {e.RegisterNo} needs a surname and given name.";
            if (string.IsNullOrWhiteSpace(e.RegisterNo)) return $"{who} has no register number.";
            if (!teams.Contains((e.Department, e.Team))) return $"{who} is in unknown team \"{e.Department} / {e.Team}\".";
            if (e.Days.Count != length) return $"{who} has {e.Days.Count} days; {data.Year} has {length}.";
        }
        if (Duplicate(data.Employees.Select(e => e.RegisterNo)) is { } register)
            return $"Register number {register} is used twice.";

        foreach (var code in data.Codes)
        {
            if (string.IsNullOrWhiteSpace(code.Code)) return "A custom code is blank.";
            if (!Color().IsMatch(code.Color)) return $"Code {code.Code} has colour \"{code.Color}\"; use #rrggbb.";
        }
        return null;
    }

    private static string? Duplicate(IEnumerable<string> values) =>
        values.GroupBy(v => v).FirstOrDefault(g => g.Count() > 1)?.Key;

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex Color();
}

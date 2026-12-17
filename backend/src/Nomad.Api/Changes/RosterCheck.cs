using Nomad.Data;

namespace Nomad.Api.Changes;

/// <summary>Checks the team part of a Save before it reaches the database.</summary>
public static class RosterCheck
{
    /// <summary>The first problem found, in plain words, or null when it is fine.</summary>
    public static string? Problem(RosterChanges roster, IReadOnlyList<CellChange> cells)
    {
        if ((roster.Departments ?? []).Any(string.IsNullOrWhiteSpace)) return "A new department has no name.";
        foreach (var t in roster.Teams ?? [])
            if (string.IsNullOrWhiteSpace(t.Department) || string.IsNullOrWhiteSpace(t.Name))
                return "A new team needs a department and a name.";

        foreach (var r in roster.Renames ?? [])
        {
            if (r.Kind is not ("department" or "team")) return $"Unknown rename \"{r.Kind}\".";
            if (string.IsNullOrWhiteSpace(r.From) || string.IsNullOrWhiteSpace(r.To)) return "A rename needs both names.";
            if (r.Kind == "team" && string.IsNullOrWhiteSpace(r.Department)) return $"Team {r.From} needs its department.";
            if (r.From == r.To) return $"Renaming {r.From} to the same name changes nothing.";
        }

        var people = (roster.NewEmployees ?? []).Select(p => p.Values)
            .Concat((roster.EmployeeEdits ?? []).Select(e => e.After)).ToList();
        foreach (var p in people)
        {
            var who = $"{p.Surname} {p.GivenName}".Trim();
            if (string.IsNullOrWhiteSpace(p.Surname) || string.IsNullOrWhiteSpace(p.GivenName))
                return $"Person {p.RegisterNo} needs a surname and given name.";
            if (string.IsNullOrWhiteSpace(p.RegisterNo)) return $"{who} has no register number.";
            if (string.IsNullOrWhiteSpace(p.Department) || string.IsNullOrWhiteSpace(p.Team)) return $"{who} needs a team.";
        }
        if (people.GroupBy(p => p.RegisterNo).FirstOrDefault(g => g.Count() > 1) is { } twice)
            return $"Register number {twice.Key} is used twice.";

        var edits = roster.EmployeeEdits ?? [];
        if (edits.FirstOrDefault(e => e.Before == e.After) is { } same)
            return $"{same.After.Surname} {same.After.GivenName}: nothing changes.";
        if (edits.GroupBy(e => e.Id).FirstOrDefault(g => g.Count() > 1) is { } edited)
            return $"Employee {edited.Key} is edited twice.";

        var removed = (roster.RemovedEmployees ?? []).Select(r => r.Id).ToList();
        var restored = (roster.RestoredEmployees ?? []).Select(r => r.Id).ToList();
        var touched = edits.Select(e => e.Id).Concat(removed).Concat(restored).ToList();
        if (touched.GroupBy(id => id).FirstOrDefault(g => g.Count() > 1) is { } twiceTouched)
            return $"Employee {twiceTouched.Key} is changed in two ways at once.";
        if ((roster.RestoredEmployees ?? []).Any(r => string.IsNullOrWhiteSpace(r.Department) || string.IsNullOrWhiteSpace(r.Team)))
            return "A restored person needs a team.";
        if ((roster.RemovedTeams ?? []).Any(t => string.IsNullOrWhiteSpace(t.Department) || string.IsNullOrWhiteSpace(t.Name))
            || (roster.RemovedDepartments ?? []).Any(string.IsNullOrWhiteSpace))
            return "A team or department to delete has no name.";
        if (cells.FirstOrDefault(c => removed.Contains(c.EmployeeId)) is { } gone)
            return $"Employee {gone.EmployeeId} is removed, so their cells can't change in the same save.";

        var keys = (roster.NewEmployees ?? []).Select(p => p.Key).ToList();
        if (keys.Any(string.IsNullOrWhiteSpace) || keys.Distinct().Count() != keys.Count)
            return "Each new person needs a different key.";
        var known = keys.ToHashSet();
        if (cells.FirstOrDefault(c => c.NewKey is { } k && !known.Contains(k)) is { } orphan)
            return $"A cell names new person \"{orphan.NewKey}\", who isn't in this save.";
        return null;
    }
}

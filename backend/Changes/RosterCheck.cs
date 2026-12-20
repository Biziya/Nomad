using Nomad.Api.Data;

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

        // A timesheet may bring a name with no surname (TimesheetNames); an edit may keep it that way.
        // A phone is checked when it is new or changed, so older numbers can stay until someone edits them.
        var people = (roster.NewEmployees ?? []).Select(p => (Values: p.Values, NoSurname: false, Phone: true))
            .Concat((roster.EmployeeEdits ?? []).Select(e => (Values: e.After, NoSurname: string.IsNullOrWhiteSpace(e.Before.Surname),
                Phone: (e.Before.WorkPhone ?? "").Trim() != (e.After.WorkPhone ?? "").Trim())))
            .ToList();
        foreach (var (p, noSurname, phone) in people)
        {
            var who = $"{p.Surname} {p.GivenName}".Trim();
            if ((string.IsNullOrWhiteSpace(p.Surname) && !noSurname) || string.IsNullOrWhiteSpace(p.GivenName))
                return $"Person {p.WorkerId} needs a surname and given name.";
            if (string.IsNullOrWhiteSpace(p.Department) || string.IsNullOrWhiteSpace(p.Team)) return $"{who} needs a team.";
            if (RosterProblem(p.Roster, p.CycleStart) is { } problem) return $"{who}: {problem}";
            if (phone && PhoneProblem(p.WorkPhone) is { } wrong) return $"{who}: {wrong}";
            if (RegisterNoProblem(p.RegisterNo) is { } bad) return $"{who}: {bad}";
        }
        if (people.Select(p => p.Values.WorkerId?.Trim()).Where(id => !string.IsNullOrEmpty(id))
                .GroupBy(id => id).FirstOrDefault(g => g.Count() > 1) is { } twice)
            return $"Worker ID {twice.Key} is used twice.";
        if (people.Select(p => p.Values.RegisterNo?.Trim().ToUpperInvariant() ?? "").Where(n => n != "")
                .GroupBy(n => n).FirstOrDefault(g => g.Count() > 1) is { } sameNumber)
            return $"Register No {sameNumber.Key} is used twice.";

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
        if (roster.Order is { } order && (!Valid(order.Before) || !Valid(order.After)))
            return "The schedule order is incomplete. Refresh and try again.";
        var known = keys.ToHashSet();
        if (cells.FirstOrDefault(c => c.NewKey is { } k && !known.Contains(k)) is { } orphan)
            return $"A cell names new person \"{orphan.NewKey}\", who isn't in this save.";
        return null;
    }

    private static bool Valid(RosterOrder? order) =>
        order is { Departments: not null, Teams: not null } &&
        !order.Departments.Any(string.IsNullOrWhiteSpace) &&
        order.Teams.All(t => t is { People: not null } && !string.IsNullOrWhiteSpace(t.Department)
            && !string.IsNullOrWhiteSpace(t.Name) && !t.People.Any(string.IsNullOrWhiteSpace));

    /// <summary>A work phone is empty or exactly 8 digits.</summary>
    public static string? PhoneProblem(string? phone)
    {
        var text = phone?.Trim() ?? "";
        return text == "" || (text.Length == 8 && text.All(char.IsAsciiDigit))
            ? null
            : $"phone {text} isn't 8 digits.";
    }

    /// <summary>A register number is empty or 10 capitals and digits (Latin or Mongolian Cyrillic).</summary>
    public static string? RegisterNoProblem(string? registerNo)
    {
        var text = registerNo?.Trim().ToUpperInvariant() ?? "";
        return text == "" || (text.Length == 10 && text.All(c => char.IsAsciiDigit(c) || char.IsAsciiLetterUpper(c) || Cyrillic.Contains(c)))
            ? null
            : $"Register No {text} isn't 10 letters and digits.";
    }

    // The capitals the register number may use besides A–Z (matches 010_worker_id.sql).
    private const string Cyrillic = "АБВГДЕЁЖЗИЙКЛМНОӨПРСТУҮФХЦЧШЩЪЫЬЭЮЯ";

    /// <summary>A roster is 14/14 or 5/4 with a cycle start date; no roster has no date.</summary>
    public static string? RosterProblem(string? roster, string? cycleStart)
    {
        var hasRoster = !string.IsNullOrWhiteSpace(roster);
        var hasStart = !string.IsNullOrWhiteSpace(cycleStart);
        if (hasRoster && !Rosters.Kinds.ContainsKey(roster!))
            return $"roster {roster} isn't 14/14 or 5/4.";
        if (hasRoster != hasStart)
            return hasRoster ? "a roster needs a cycle start date." : "a cycle start needs a roster.";
        if (hasStart && !DateOnly.TryParseExact(cycleStart, "yyyy-MM-dd", out _))
            return $"cycle start {cycleStart} isn't a date like 2027-01-16.";
        return null;
    }
}

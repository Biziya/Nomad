namespace Nomad.Api.Timesheet;

/// <summary>
/// Who each staff row is in the database: found by employee code, or for a
/// row with no code (an intern) by name among the interns, else given the
/// next internal ID (INTERN-0001). An intern who later appears with a real
/// code is found by name, and their ID is replaced by that code.
/// </summary>
internal sealed class TimesheetPeople
{
    public const string InternPrefix = "INTERN-";

    private readonly Dictionary<string, KnownPerson> byCode;
    private readonly List<KnownPerson> interns;
    private readonly HashSet<int> taken = [];
    private int next;

    public TimesheetPeople(IReadOnlyList<KnownPerson> people)
    {
        byCode = people.ToDictionary(p => p.RegisterNo.ToUpperInvariant(), StringComparer.Ordinal);
        interns = people.Where(p => !p.Removed && IsIntern(p.RegisterNo)).ToList();
        next = people.Select(p => IsIntern(p.RegisterNo) && int.TryParse(p.RegisterNo[InternPrefix.Length..], out var n) ? n : 0)
            .DefaultIfEmpty(0).Max() + 1;
    }

    public static bool IsIntern(string code) => code.StartsWith(InternPrefix, StringComparison.OrdinalIgnoreCase);

    /// <summary>The code to save under, the person it is (null for someone new), and the intern whose ID a real code replaces.</summary>
    public (string Code, KnownPerson? Person, KnownPerson? Replaces) Find(TimesheetRow row)
    {
        if (row.EmployeeCode != "")
        {
            if (byCode.GetValueOrDefault(row.EmployeeCode) is { } known) return (row.EmployeeCode, known, null);
            return Intern(row.FullName) is { } former ? (row.EmployeeCode, former, former) : (row.EmployeeCode, null, null);
        }
        if (Intern(row.FullName) is { } intern) return (intern.RegisterNo, intern, null);
        return ($"{InternPrefix}{next++:D4}", null, null);
    }

    // An intern not yet matched in this file whose name is the row's name, either way round.
    private KnownPerson? Intern(string fullName)
    {
        var match = interns.FirstOrDefault(p => !taken.Contains(p.Id) && (Same(TimesheetNames.Full(p.GivenName, p.Surname), fullName)
            || Same(TimesheetNames.Full(p.Surname, p.GivenName), fullName)));
        if (match is not null) taken.Add(match.Id);
        return match;
    }

    public static bool Same(string a, string b) =>
        string.Equals(TimesheetText.Clean(a), TimesheetText.Clean(b), StringComparison.OrdinalIgnoreCase);
}

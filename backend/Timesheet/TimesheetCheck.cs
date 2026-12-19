namespace Nomad.Api.Timesheet;

/// <summary>
/// Compares a read timesheet with the database and builds the preview: who
/// is new, updated, unchanged or skipped, which codes the legend adds or
/// updates, and every problem. The save runs the same check inside its
/// transaction, so what is saved is what was checked.
/// </summary>
public static class TimesheetCheck
{
    public const string UnknownName = "Unknown code from a timesheet";
    public const string UnknownNameMn = "Цагийн бүртгэлээс ирсэн тодорхойгүй код";

    private static readonly Dictionary<string, string> Colors = new(StringComparer.Ordinal)
    {
        ["work"] = "#ffe0a1", ["site"] = "#bcf0cf", ["leave"] = "#fff2a5", ["sick"] = "#dae594",
        ["travel"] = "#ffd8a8", ["unknown"] = "#d9d9d9",
    };

    /// <summary>The kind of day a code means, for colours: work, site, leave, sick or travel.</summary>
    public static string TypeOf(string code) => code switch
    {
        _ when code.EndsWith("+T", StringComparison.Ordinal) => "travel",
        "CT" or "TL" or "TS" or "V" => "travel",
        "SL" => "sick",
        "AL" or "PL" or "UPL" or "R" => "leave",
        "S" or "NS" or "SSH" or "OA" or "M" => "site",
        _ => "work",
    };

    public static string ColorOf(string type) => Colors.TryGetValue(type, out var color) ? color : Colors["unknown"];

    public static TimesheetPreview Build(TimesheetFile file, TimesheetDatabase db, IReadOnlyList<AllowanceRule> rules,
        IReadOnlyDictionary<string, NameFix>? names, string? department)
    {
        var problems = new List<TimesheetProblem>(file.Problems);
        var known = db.People.ToDictionary(p => p.RegisterNo.ToUpperInvariant(), StringComparer.Ordinal);
        var dbCodes = db.Codes.ToDictionary(c => c.Code.ToUpperInvariant(), StringComparer.Ordinal);
        var legend = (file.Legend ?? []).ToDictionary(c => c.Code, StringComparer.Ordinal);
        var unknown = new List<string>();
        var people = new List<PreviewPerson>();

        foreach (var row in file.Rows)
        {
            var who = $"Row {row.Row} ({row.FullName})";
            var (given, surname, check) = (row.GivenName, row.Surname, row.CheckName);
            var person = row.EmployeeCode == "" ? null : known.GetValueOrDefault(row.EmployeeCode);
            if (names?.GetValueOrDefault(row.EmployeeCode) is { } fix)
                (given, surname, check) = (TimesheetText.Clean(fix.GivenName), TimesheetText.Clean(fix.Surname), false);
            else if (check && person is not null && (Same(person.GivenName + " " + person.Surname, row.FullName)
                || (Same(person.GivenName, given) && Same(person.Surname, surname))))
                (given, surname, check) = (person.GivenName, person.Surname, false);

            var status = file.Problems.Any(p => p.Level == TimesheetProblem.Error && (p.Row == row.Row || p.OtherRow == row.Row))
                ? PreviewPerson.Error
                : row.EmployeeCode == "" ? PreviewPerson.Skip
                : person is null ? PreviewPerson.New
                : PreviewPerson.Same;
            var changes = new List<string>();
            if (status == PreviewPerson.Same && person!.Removed)
            {
                status = PreviewPerson.Error;
                problems.Add(new(TimesheetProblem.Error,
                    $"{who}: employee code {row.EmployeeCode} belongs to removed person {person.GivenName} {person.Surname}. " +
                    "Restore them on People & teams first.", file.Sheet, row.Row, Value: row.EmployeeCode));
            }
            else if (status == PreviewPerson.Same)
            {
                if (person!.GivenName != given || person.Surname != surname)
                    changes.Add($"Name will be updated from {person.GivenName} {person.Surname} to {given} {surname}.");
                if (row.JobTitle != "" && (person.JobTitle ?? "") != row.JobTitle)
                    changes.Add(string.IsNullOrEmpty(person.JobTitle)
                        ? $"Job title will be set to {row.JobTitle}."
                        : $"Job title will be updated from {person.JobTitle} to {row.JobTitle}.");
                if (changes.Count > 0) status = PreviewPerson.Update;
                foreach (var change in changes.Where(c => !c.StartsWith("Job title will be set", StringComparison.Ordinal)))
                    problems.Add(new(TimesheetProblem.Warning, $"{who}: {change}", file.Sheet, row.Row));
            }

            if (status is not (PreviewPerson.Skip or PreviewPerson.Error))
            {
                if (given == "" || surname == "")
                {
                    status = PreviewPerson.Error;
                    problems.Add(new(TimesheetProblem.Error, $"{who}: enter both a given name and a surname.", file.Sheet, row.Row));
                }
                else if (check)
                {
                    problems.Add(new(TimesheetProblem.Warning,
                        $"{who}: check the name. It will be saved as given name {given}, surname {surname}.", file.Sheet, row.Row));
                }
            }

            var app = Allowances.Count(rules, row.Codes, file.CountedDays);
            for (var i = 0; i < rules.Count && i < row.FileTotals.Length; i++)
                if (row.FileTotals[i] is { } said && said != app[i])
                    problems.Add(new(TimesheetProblem.Warning,
                        $"{who}: {rules[i].Name} allowance: the file says {said}, the app counts {app[i]}.", file.Sheet, row.Row));

            for (var d = 0; d < row.Codes.Length; d++)
            {
                var code = row.Codes[d];
                if (code == "" || dbCodes.ContainsKey(code) || legend.ContainsKey(code)) continue;
                if (!unknown.Contains(code)) unknown.Add(code);
                problems.Add(new(TimesheetProblem.Warning,
                    $"{who}, {TimesheetText.Show(DateOnly.Parse(file.Days[d].Date, System.Globalization.CultureInfo.InvariantCulture))}: " +
                    $"code {code} isn't in the code list. It will be saved as an unknown code.",
                    file.Sheet, row.Row, file.Days[d].Column, file.Days[d].Date, code));
            }

            people.Add(new PreviewPerson(row.Row, row.EmployeeCode, row.FullName, given, surname, check, row.JobTitle,
                status, person?.Id, changes, row.Codes, app, row.FileTotals, person?.Department, person?.Team));
        }

        var chosen = Department(department ?? file.Department, db.Departments);
        var imported = people.Count(p => p.Imported);
        var counts = new PreviewCounts(people.Count, people.Count(p => p.Status == PreviewPerson.New),
            people.Count(p => p.Status == PreviewPerson.Update), people.Count(p => p.Status == PreviewPerson.Same),
            people.Count(p => p.Status == PreviewPerson.Skip), problems.Count(p => p.Level == TimesheetProblem.Error),
            problems.Count(p => p.Level == TimesheetProblem.Warning), imported * file.Days.Count);
        return new TimesheetPreview(file.FileName, file.Sheet, TimesheetText.Iso(file.First), TimesheetText.Iso(file.Last),
            TimesheetText.Iso(file.CountedLast), chosen, db.Departments, file.Days, people,
            Codes(file.Legend ?? [], db.Codes, unknown), rules.Select(r => r.Name).ToList(), problems, counts);
    }

    private static bool Same(string a, string b) =>
        string.Equals(TimesheetText.Clean(a), TimesheetText.Clean(b), StringComparison.OrdinalIgnoreCase);

    // An existing department with the same name in any case wins, so GEOS and Geos don't both exist.
    private static string? Department(string? wanted, IReadOnlyList<string> departments)
    {
        if (string.IsNullOrWhiteSpace(wanted)) return null;
        var clean = TimesheetText.Clean(wanted);
        return departments.FirstOrDefault(d => Same(d, clean)) ?? clean;
    }

    private static List<PreviewCode> Codes(IReadOnlyList<LegendCode> legend, IReadOnlyList<KnownCode> codes, List<string> unknown)
    {
        var byCode = codes.ToDictionary(c => c.Code.ToUpperInvariant(), StringComparer.Ordinal);
        var list = legend.Select(l =>
        {
            var type = TypeOf(l.Code);
            if (!byCode.TryGetValue(l.Code, out var db))
                return new PreviewCode(l.Code, l.NameMn, l.NameEn, type, PreviewCode.New, ColorOf(type));
            var changed = (l.NameMn != "" && l.NameMn != db.NameMn) || (l.NameEn != "" && l.NameEn != db.NameEn);
            return new PreviewCode(db.Code, l.NameMn == "" ? db.NameMn : l.NameMn, l.NameEn == "" ? db.NameEn : l.NameEn,
                type, changed ? PreviewCode.Updated : PreviewCode.Same, ColorOf(type));
        }).ToList();
        var inLegend = legend.Select(l => l.Code).ToHashSet(StringComparer.Ordinal);
        list.AddRange(codes.Where(c => !inLegend.Contains(c.Code.ToUpperInvariant()))
            .Select(c => new PreviewCode(c.Code, c.NameMn, c.NameEn, TypeOf(c.Code), PreviewCode.Kept, ColorOf(TypeOf(c.Code)))));
        list.AddRange(unknown.Select(c => new PreviewCode(c, UnknownNameMn, UnknownName, "unknown", PreviewCode.Unknown, ColorOf("unknown"))));
        return list;
    }
}

namespace Nomad.Api.Timesheet;

/// <summary>
/// Compares a read timesheet with the database and builds the preview: who
/// is new, updated or unchanged (people without a code come in as interns), which codes the legend adds or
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
        string? department)
    {
        var problems = new List<TimesheetProblem>(file.Problems);
        var dbCodes = db.Codes.ToDictionary(c => c.Code.ToUpperInvariant(), StringComparer.Ordinal);
        var legend = (file.Legend ?? []).ToDictionary(c => c.Code, StringComparer.Ordinal);
        var unknown = new List<string>();
        var people = new List<PreviewPerson>();
        var known = new TimesheetPeople(db.People);
        var twice = Duplicates(file, problems);

        foreach (var row in file.Rows)
        {
            var who = $"Row {row.Row} ({row.FullName})";
            var (code, person, replaces) = known.Find(row);
            var (given, surname) = (row.GivenName, row.Surname);
            // The database's own split wins while the name reads the same.
            if (person is not null && (TimesheetPeople.Same(TimesheetNames.Full(person.GivenName, person.Surname), row.FullName)
                || TimesheetPeople.Same(TimesheetNames.Full(person.Surname, person.GivenName), row.FullName)))
                (given, surname) = (person.GivenName, person.Surname);

            var status = twice.Contains(row.Row)
                || file.Problems.Any(p => p.Level == TimesheetProblem.Error && (p.Row == row.Row || p.OtherRow == row.Row))
                ? PreviewPerson.Error
                : person is null ? PreviewPerson.New
                : PreviewPerson.Same;
            var changes = new List<string>();
            if (row.FullName == "")
            {
                status = PreviewPerson.Error;
                problems.Add(new(TimesheetProblem.Error, $"Row {row.Row}: enter a name.", file.Sheet, row.Row));
            }
            else if (status == PreviewPerson.Same && person!.Removed)
            {
                status = PreviewPerson.Error;
                problems.Add(new(TimesheetProblem.Error,
                    $"{who}: employee code {code} belongs to removed person {TimesheetNames.Full(person.GivenName, person.Surname)}. " +
                    "Restore them on People & teams first.", file.Sheet, row.Row, file.CodeColumn, Value: code));
            }
            else if (status == PreviewPerson.Same)
            {
                if (replaces is not null)
                    changes.Add($"Employee code will be set from {replaces.RegisterNo} to {code}.");
                if (person!.GivenName != given || person.Surname != surname)
                    changes.Add($"Name will be updated from {TimesheetNames.Full(person.GivenName, person.Surname)} to {row.FullName}.");
                if (row.JobTitle != "" && (person.JobTitle ?? "") != row.JobTitle)
                {
                    var had = string.IsNullOrEmpty(person.JobTitle);
                    changes.Add(had ? $"Job title will be set to {row.JobTitle}."
                        : $"Job title will be updated from {person.JobTitle} to {row.JobTitle}.");
                    if (!had) problems.Add(new(TimesheetProblem.Warning, $"{who}: {changes[^1]}", file.Sheet, row.Row));
                }
                if (changes.Count > 0) status = PreviewPerson.Update;
            }

            var app = Allowances.Count(rules, row.Codes, file.CountedDays);
            for (var i = 0; i < rules.Count && i < row.FileTotals.Length; i++)
                if (row.FileTotals[i] is { } said && said != app[i])
                    problems.Add(new(TimesheetProblem.Warning,
                        $"{who}: {rules[i].Name} allowance: the file says {said}, the app counts {app[i]}.", file.Sheet, row.Row));

            for (var d = 0; d < row.Codes.Length; d++)
            {
                var day = row.Codes[d];
                if (day == "" || dbCodes.ContainsKey(day) || legend.ContainsKey(day)) continue;
                if (!unknown.Contains(day)) unknown.Add(day);
                problems.Add(new(TimesheetProblem.Warning,
                    $"{who}, {TimesheetText.Show(DateOnly.Parse(file.Days[d].Date, System.Globalization.CultureInfo.InvariantCulture))}: " +
                    $"code {day} isn't in the code list. It will be saved as an unknown code.",
                    file.Sheet, row.Row, file.Days[d].Column, file.Days[d].Date, day));
            }

            people.Add(new PreviewPerson(row.Row, row.Number, code, row.EmployeeCode == "", row.FullName, given, surname,
                row.JobTitle, status, person?.Id, changes, row.Codes, app, row.FileTotals, person?.Department, person?.Team));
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

    // Rows whose employee code is also used on an earlier row: an error on each later row, naming the first.
    private static HashSet<int> Duplicates(TimesheetFile file, List<TimesheetProblem> problems)
    {
        var rows = new HashSet<int>();
        foreach (var group in file.Rows.Where(r => r.EmployeeCode != "").GroupBy(r => r.EmployeeCode).Where(g => g.Count() > 1))
        {
            var first = group.First();
            rows.Add(first.Row);
            foreach (var row in group.Skip(1))
            {
                rows.Add(row.Row);
                problems.Add(new(TimesheetProblem.Error,
                    $"Row {row.Row} ({row.FullName}): employee code {row.EmployeeCode} is also used on row {first.Row}.",
                    file.Sheet, row.Row, file.CodeColumn, Value: row.EmployeeCode, OtherRow: first.Row));
            }
        }
        return rows;
    }

    // An existing department with the same name in any case wins, so GEOS and Geos don't both exist.
    private static string? Department(string? wanted, IReadOnlyList<string> departments)
    {
        if (string.IsNullOrWhiteSpace(wanted)) return null;
        var clean = TimesheetText.Clean(wanted);
        return departments.FirstOrDefault(d => TimesheetPeople.Same(d, clean)) ?? clean;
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

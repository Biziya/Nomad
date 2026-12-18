using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Writes one change_log row per saved change, inside the save's transaction,
/// so the log always matches what was written.
/// </summary>
internal static class ChangeLog
{
    private sealed record Entry(string What, int? EmployeeId = null, DateTime? WorkDate = null,
        string Before = "", string After = "", string Summary = "");

    public static async Task WriteAsync(NpgsqlConnection connection, NpgsqlTransaction tx, string by, int year,
        IReadOnlyList<CellChange> cells, IReadOnlyList<ImportCode> addedCodes, IReadOnlyList<string> removedCodes,
        RosterChanges? roster, IReadOnlyDictionary<string, int> newIds)
    {
        var start = new DateTime(year, 1, 1);
        var rows = new List<Entry>();
        rows.AddRange(addedCodes.Select(c => new Entry("code", Summary: $"Added code {c.Code} ({c.NameEn})")));
        if (roster is not null) rows.AddRange(Roster(roster, newIds));
        rows.AddRange(cells.Select(c => new Entry("cell", c.EmployeeId, start.AddDays(c.Day), c.Before, c.After)));
        rows.AddRange(removedCodes.Select(code => new Entry("code", Summary: $"Deleted code {code}")));
        if (rows.Count == 0) return;

        await connection.ExecuteAsync("""
            INSERT INTO change_log (changed_by, what, employee_id, work_date, before, after, summary)
            SELECT @by, r.what, r.employee_id, r.work_date, r.before, r.after, r.summary
              FROM unnest(@what::text[], @ids::int[], @dates::date[], @befores::text[], @afters::text[], @summaries::text[])
                   AS r(what, employee_id, work_date, before, after, summary)
            """, new
        {
            by,
            what = rows.Select(r => r.What).ToArray(),
            ids = rows.Select(r => r.EmployeeId).ToArray(),
            dates = rows.Select(r => r.WorkDate).ToArray(),
            befores = rows.Select(r => r.Before).ToArray(),
            afters = rows.Select(r => r.After).ToArray(),
            summaries = rows.Select(r => r.Summary).ToArray(),
        }, tx);
    }

    private static string Name(PersonValues p) => p.Surname + (p.Surname.EndsWith('.') ? "" : " ") + p.GivenName;

    private static IEnumerable<Entry> Roster(RosterChanges r, IReadOnlyDictionary<string, int> newIds)
    {
        foreach (var d in r.Departments ?? []) yield return new("department", Summary: $"Added department {d}");
        foreach (var n in r.Renames ?? [])
            yield return n.Kind == "team"
                ? new("team", Summary: $"Renamed team {n.Department} / {n.From} to {n.To}")
                : new("department", Summary: $"Renamed department {n.From} to {n.To}");
        foreach (var t in r.Teams ?? []) yield return new("team", Summary: $"Added team {t.Department} / {t.Name}");
        foreach (var p in r.NewEmployees ?? [])
            yield return new("person", newIds.TryGetValue(p.Key, out var id) ? id : null,
                Summary: $"Added {Name(p.Values)} ({p.Values.RegisterNo}) to {p.Values.Department} / {p.Values.Team}");
        foreach (var e in r.EmployeeEdits ?? [])
            yield return new("person", e.Id, Summary: $"Edited {Name(e.After)}: {Differences(e.Before, e.After)}");
        foreach (var x in r.RemovedEmployees ?? [])
            yield return new("person", x.Id, Summary: $"Removed {Name(x.Before)} ({x.Before.RegisterNo})");
        foreach (var x in r.RestoredEmployees ?? [])
            yield return new("person", x.Id, Summary: $"Restored to {x.Department} / {x.Team}");
        foreach (var t in r.RemovedTeams ?? []) yield return new("team", Summary: $"Deleted team {t.Department} / {t.Name}");
        foreach (var d in r.RemovedDepartments ?? []) yield return new("department", Summary: $"Deleted department {d}");
    }

    /// <summary>"team General → Drilling; phone — → 99112233".</summary>
    private static string Differences(PersonValues a, PersonValues b)
    {
        static string Show(string? v) => string.IsNullOrEmpty(v) ? "—" : v;
        var parts = new List<string>();
        void Add(string label, string? before, string? after)
        {
            if (Show(before) != Show(after)) parts.Add($"{label} {Show(before)} → {Show(after)}");
        }
        Add("department", a.Department, b.Department);
        Add("team", a.Team, b.Team);
        Add("surname", a.Surname, b.Surname);
        Add("given name", a.GivenName, b.GivenName);
        Add("register no.", a.RegisterNo, b.RegisterNo);
        Add("phone", a.WorkPhone, b.WorkPhone);
        Add("roster", a.Roster, b.Roster);
        Add("cycle start", a.CycleStart, b.CycleStart);
        return parts.Count > 0 ? string.Join("; ", parts) : "no visible change";
    }
}

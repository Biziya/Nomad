using Nomad.Api.Data;

namespace Nomad.Tests;

/// <summary>A small, valid browser import for 2026 (365 days).</summary>
public static class Sample
{
    public static string[] Days(params (int Day, string Code)[] cells)
    {
        var days = Enumerable.Repeat("", 365).ToArray();
        foreach (var (day, code) in cells) days[day] = code;
        return days;
    }

    public static BrowserImport Import(params ImportEmployee[] extra) => new(
        2026,
        ["GEOLOGY", "GEOPHYSIC"],
        [new("GEOLOGY", "General"), new("GEOLOGY", "Drilling"), new("GEOPHYSIC", "General")],
        [
            new("GEOLOGY", "General", "A.", "Altan", "DE26010001", "99112233", Days((0, "UB"), (349, "S"))),
            new("GEOLOGY", "Drilling", "B.", "Bold", "DE26010002", "", Days((349, "XX"))),
            new("GEOPHYSIC", "General", "C.", "Chuluun", "DE26010003", null, Days()),
            .. extra,
        ],
        [new("XX", "Туршилт", "Trial", "#123456")]);
}

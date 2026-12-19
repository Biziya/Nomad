namespace Nomad.Api.Timesheet;

/// <summary>
/// The Timesheet section of appsettings.json. Each allowance rule counts the
/// days whose code is in Codes, over the counted part of the period, as the
/// COUNTIF formulas in the department files do.
/// </summary>
public sealed class TimesheetOptions
{
    public const string Section = "Timesheet";

    public List<AllowanceRule> Allowances { get; set; } = [];
}

/// <summary>
/// Name is shown in the preview. Header lists words that all appear in the
/// file's column header ("Travel meal", "Dornogobi"), so the file's own value
/// can be shown next to the app's. Codes are the day codes the rule counts.
/// </summary>
public sealed class AllowanceRule
{
    public string Name { get; set; } = "";

    public List<string> Header { get; set; } = [];

    public List<string> Codes { get; set; } = [];

    /// <summary>True when every Header word is in the column header (letters and digits only, any case).</summary>
    public bool Matches(string header)
    {
        var key = TimesheetText.Key(header);
        return Header.Count > 0 && Header.All(word => key.Contains(TimesheetText.Key(word), StringComparison.Ordinal));
    }
}

public static class Allowances
{
    /// <summary>For each rule, how many of the first countedDays codes it counts.</summary>
    public static int[] Count(IReadOnlyList<AllowanceRule> rules, IReadOnlyList<string> codes, int countedDays)
    {
        var counted = codes.Take(countedDays).ToList();
        return rules.Select(rule =>
        {
            var wanted = rule.Codes.Select(TimesheetText.Code).ToHashSet(StringComparer.Ordinal);
            return counted.Count(wanted.Contains);
        }).ToArray();
    }
}

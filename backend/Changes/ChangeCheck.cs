using System.Globalization;
using System.Text.RegularExpressions;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Api.Changes;

/// <summary>Checks a Save before any of it reaches the database.</summary>
public static partial class ChangeCheck
{
    public const int MaxCells = 50_000;

    /// <summary>The first problem found, in plain words, or null when it is fine.</summary>
    public static string? Problem(ChangeSet? changes)
    {
        if (changes is null) return "There is nothing to save.";
        if (changes.Year is < 2000 or > 2100) return "Year must be between 2000 and 2100.";
        var cells = changes.Cells ?? [];
        var codes = changes.Codes ?? [];
        var roster = changes.Roster ?? new RosterChanges();
        var removedCodes = changes.RemovedCodes ?? [];
        if (cells.Count == 0 && codes.Count == 0 && roster.IsEmpty && removedCodes.Count == 0)
            return "There is nothing to save.";
        if (removedCodes.Any(string.IsNullOrWhiteSpace)) return "A code to delete is blank.";
        if (removedCodes.FirstOrDefault(c => codes.Any(n => n.Code == c)) is { } both)
            return $"Code {both} is both added and deleted.";
        if (cells.Count > MaxCells) return $"A save can change at most {MaxCells:N0} cells.";

        var length = ScheduleRepository.DaysIn(changes.Year);
        foreach (var c in cells)
        {
            if (c.EmployeeId <= 0 && c.NewKey is null) return "A cell doesn't say whose it is.";
            if (c.Day < 0 || c.Day >= length) return $"Day {c.Day} is outside {changes.Year}.";
            if (c.Before is null || c.After is null) return "Every cell needs a before and after value.";
            if (c.Before == c.After) return $"Employee {c.EmployeeId}, day {c.Day + 1}: nothing changes.";
        }
        if (cells.GroupBy(c => (c.EmployeeId, c.NewKey, c.Day)).FirstOrDefault(g => g.Count() > 1) is { } twice)
            return $"Employee {twice.Key.NewKey ?? twice.Key.EmployeeId.ToString(CultureInfo.InvariantCulture)}, day {twice.Key.Day + 1} is changed twice.";

        foreach (var code in codes)
        {
            if (string.IsNullOrWhiteSpace(code.Code)) return "A new code is blank.";
            if (string.IsNullOrWhiteSpace(code.NameMn) || string.IsNullOrWhiteSpace(code.NameEn))
                return $"Code {code.Code} needs both descriptions.";
            if (!Color().IsMatch(code.Color ?? "")) return $"Code {code.Code} has colour \"{code.Color}\"; use #rrggbb.";
        }
        if (codes.GroupBy(c => c.Code).FirstOrDefault(g => g.Count() > 1) is { } dup)
            return $"Code {dup.Key} is added twice.";
        return RosterCheck.Problem(roster, cells);
    }

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex Color();
}

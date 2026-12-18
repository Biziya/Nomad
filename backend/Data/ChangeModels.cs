namespace Nomad.Api.Data;

/// <summary>
/// Everything one Save sends: schedule cells, new codes and team changes,
/// written together in one transaction. Day is 0-based within Year (0 = 1 January).
/// </summary>
public sealed record ChangeSet(
    int Year, IReadOnlyList<CellChange> Cells, IReadOnlyList<ImportCode> Codes, RosterChanges? Roster = null,
    IReadOnlyList<string>? RemovedCodes = null);

/// <summary>
/// Before is what the screen showed when loaded; "" means an empty cell.
/// For a person added in the same save, EmployeeId is 0 and NewKey names them.
/// </summary>
public sealed record CellChange(int EmployeeId, int Day, string Before, string After, string? NewKey = null);

/// <summary>
/// A cell someone else changed since the screen loaded it. By and At say who
/// saved the value now there, and when (empty when they cleared the cell).
/// </summary>
public sealed record Conflict(int EmployeeId, int Day, string Expected, string Actual, string? By = null, DateTime? At = null);

public sealed record SaveResult(int Cells, int Codes, int People = 0, int Removed = 0);

/// <summary>Someone else saved some of the same cells or people first; nothing was written.</summary>
public sealed class ConflictException(IReadOnlyList<Conflict> conflicts, IReadOnlyList<int>? people = null)
    : InvalidOperationException("Someone else changed some of the same data, so nothing was saved. Refresh to see their changes.")
{
    public IReadOnlyList<Conflict> Conflicts { get; } = conflicts;

    /// <summary>Ids of people someone else edited since the screen loaded them.</summary>
    public IReadOnlyList<int> People { get; } = people ?? [];
}

/// <summary>The database can't take the change as sent; nothing was written.</summary>
public sealed class ChangeRefusedException(string message) : InvalidOperationException(message);

/// <summary>
/// One History line. What is cell, person, team, department or code. A cell has
/// Day ("yyyy-MM-dd") with Before and After; the others have a Summary.
/// </summary>
public sealed record HistoryEntry(DateTime At, string By, string What, int? EmployeeId, string Person,
    string? Day, string Before, string After, string Summary);

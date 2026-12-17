namespace Nomad.Data;

/// <summary>
/// Everything one Save sends: schedule cells and new codes, written together
/// in one transaction. Day is 0-based within Year (0 = 1 January).
/// </summary>
public sealed record ChangeSet(int Year, IReadOnlyList<CellChange> Cells, IReadOnlyList<ImportCode> Codes);

/// <summary>Before is what the screen showed when loaded; "" means an empty cell.</summary>
public sealed record CellChange(int EmployeeId, int Day, string Before, string After);

/// <summary>A cell someone else changed since the screen loaded it.</summary>
public sealed record Conflict(int EmployeeId, int Day, string Expected, string Actual);

public sealed record SaveResult(int Cells, int Codes);

/// <summary>Someone else saved some of the same cells first; nothing was written.</summary>
public sealed class ConflictException(IReadOnlyList<Conflict> conflicts)
    : InvalidOperationException("Someone else changed some of these cells, so nothing was saved. Refresh to see their changes.")
{
    public IReadOnlyList<Conflict> Conflicts { get; } = conflicts;
}

/// <summary>The database can't take the change as sent; nothing was written.</summary>
public sealed class ChangeRefusedException(string message) : InvalidOperationException(message);

namespace Nomad.Api.Timesheet;

/// <summary>What the database holds that a timesheet is checked against (people archived or not, codes, departments).</summary>
public sealed record TimesheetDatabase(
    IReadOnlyList<KnownPerson> People, IReadOnlyList<KnownCode> Codes, IReadOnlyList<string> Departments);

public sealed record KnownPerson(
    int Id, string RegisterNo, string GivenName, string Surname, string? JobTitle, string Department, string Team, bool Removed);

public sealed record KnownCode(string Code, string NameMn, string NameEn, string Color);

/// <summary>
/// One person in the preview. Status: new, update, same or error (skip is no
/// longer given: people without a code are imported as interns). Intern means
/// the file has no employee code, so EmployeeCode is the internal ID
/// (INTERN-0001). Changes says in words what an update changes. AppTotals are
/// the app's allowance counts; FileTotals the file's own (null if absent).
/// </summary>
public sealed record PreviewPerson(
    int Row, string Number, string EmployeeCode, bool Intern, string FullName, string GivenName, string Surname, string JobTitle,
    string Status, int? Id, IReadOnlyList<string> Changes, string[] Codes, int[] AppTotals, int?[] FileTotals,
    string? Department, string? Team)
{
    public const string New = "new", Update = "update", Same = "same", Skip = "skip", Error = "error";

    public bool Imported => Status is New or Update or Same;
}

/// <summary>
/// A code the preview knows: from the legend (new, updated, same), only in
/// the app (kept), or only in the day cells (unknown). Type is one of work,
/// site, leave, sick, travel or unknown; Color is that type's colour, for the
/// preview grid and for codes the import adds (Settings colours stay as they are).
/// </summary>
public sealed record PreviewCode(string Code, string NameMn, string NameEn, string Type, string Status, string Color)
{
    public const string New = "new", Updated = "updated", Same = "same", Kept = "kept", Unknown = "unknown";
}

/// <summary>Days is how many day entries a save writes: imported people × days in the file.</summary>
public sealed record PreviewCounts(int People, int New, int Update, int Same, int Skipped, int Errors, int Warnings, int Days);

/// <summary>Everything the Import page shows before Save to database.</summary>
public sealed record TimesheetPreview(
    string FileName, string Sheet, string First, string Last, string CountedLast, string? Department,
    IReadOnlyList<string> Departments, IReadOnlyList<TimesheetDay> Days, IReadOnlyList<PreviewPerson> People,
    IReadOnlyList<PreviewCode> Codes, IReadOnlyList<string> Allowances, IReadOnlyList<TimesheetProblem> Problems,
    PreviewCounts Counts);

/// <summary>What a save did; Days counts every day entry written or confirmed (people × days).</summary>
public sealed record TimesheetSaveResult(
    long Id, string First, string Last, int People, int Added, int Updated, int Unchanged, int Skipped, int Days,
    int Warnings);

/// <summary>The latest saved import, for the Import page; CanUndo is false once undone.</summary>
public sealed record TimesheetImportInfo(
    long Id, string FileName, string Sheet, string Department, string First, string Last, string ImportedBy,
    DateTime ImportedAt, int Added, int Updated, int Unchanged, int Skipped, int Days, int Warnings, bool CanUndo);

/// <summary>The timesheet has errors, so nothing was saved.</summary>
public sealed class TimesheetRefusedException(IReadOnlyList<TimesheetProblem> problems)
    : InvalidOperationException("The timesheet has errors, so nothing was saved. Fix them in the preview, or in the file and upload it again.")
{
    public IReadOnlyList<TimesheetProblem> Problems { get; } = problems;
}

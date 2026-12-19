namespace Nomad.Api.Timesheet;

/// <summary>
/// One problem for the preview: where it is (sheet, Excel row, column letter,
/// date, cell value) and a plain message. Errors block the save; warnings don't.
/// OtherRow is the second row of a pair, such as the first use of a duplicate code.
/// </summary>
public sealed record TimesheetProblem(
    string Level, string Message, string Sheet = "", int? Row = null, string? Column = null, string? Date = null,
    string? Value = null, int? OtherRow = null)
{
    public const string Error = "error", Warning = "warning";
}

/// <summary>A day column: its date (yyyy-MM-dd), weekday letters (SA), Excel column (G), and whether allowances count it.</summary>
public sealed record TimesheetDay(string Date, string Weekday, string Column, bool Weekend, bool Counted);

/// <summary>
/// One staff row as written, cleaned: trimmed values, codes upper case without
/// spaces (one per day, "" for an empty cell). EmployeeCode "" means none (an
/// intern). Number is the file's № value. FileTotals are the file's own
/// allowance values, in the order of the rules (null if absent).
/// </summary>
public sealed record TimesheetRow(
    int Row, string Number, string EmployeeCode, string FullName, string GivenName, string Surname,
    string JobTitle, string[] Codes, int?[] FileTotals);

/// <summary>One code from the legend sheet (Тайлбар).</summary>
public sealed record LegendCode(string Code, string NameMn, string NameEn);

/// <summary>
/// Everything read from one workbook, before the database is asked anything.
/// Legend is null when the workbook has no legend sheet. CountedLast is the
/// last day the allowance columns count (21 Nov – 20 Dec in the example).
/// CodeColumn is the Employee Code column's letter, for problems about it.
/// </summary>
public sealed record TimesheetFile(
    string FileName, string Sheet, DateOnly First, DateOnly Last, DateOnly CountedLast,
    IReadOnlyList<TimesheetDay> Days, IReadOnlyList<TimesheetRow> Rows, IReadOnlyList<LegendCode>? Legend,
    string? Department, List<TimesheetProblem> Problems, string CodeColumn = "")
{
    public bool HasErrors => Problems.Any(p => p.Level == TimesheetProblem.Error);

    /// <summary>How many days the allowance columns count, from the first day.</summary>
    public int CountedDays => Days.Count(d => d.Counted);
}

/// <summary>
/// What the user changed in one preview row, by Excel row: any of the
/// employee code, the full name, the job title, and day codes by column
/// letter. Null leaves the file's value; the uploaded file is never changed.
/// </summary>
public sealed record RowEdit(
    string? EmployeeCode = null, string? Name = null, string? JobTitle = null, Dictionary<string, string>? Days = null);

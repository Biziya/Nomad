using ClosedXML.Excel;

namespace Nomad.Api.Excel;

/// <summary>One person from a roster workbook; a new or existing register number.</summary>
/// Roster ("14/14" or "5/4") and CycleStart ("2027-01-16") are null when the
/// file leaves them out, so the person keeps theirs.
public sealed record RosterRow(
    int Row, string Department, string Team, string Surname, string GivenName, string RegisterNo, string WorkPhone,
    string? Roster = null, string? CycleStart = null);

/// <summary>
/// Reads the first sheet of a roster workbook: Department, Surname, Given
/// name, Register no., Work phone (optional), Team (optional, "General"),
/// Roster and Cycle start (optional; both or neither).
/// Headers may be in any order. Problems name the row, in plain words.
/// </summary>
public static class RosterSheet
{
    private const string DefaultTeam = "General";

    public static (List<RosterRow> Rows, List<string> Problems) Read(XLWorkbook book)
    {
        var rows = new List<RosterRow>();
        var problems = new List<string>();
        var sheet = book.Worksheets.FirstOrDefault();
        var used = sheet?.RangeUsed();
        if (sheet is null || used is null) return (rows, ["The workbook is empty."]);

        var header = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var cell in used.FirstRow().Cells())
            header.TryAdd(ExcelText.Normalize(ExcelText.Text(cell)), cell.Address.ColumnNumber);
        int? Column(params string[] names) =>
            names.Select(n => header.TryGetValue(n, out var col) ? col : (int?)null).FirstOrDefault(c => c is not null);

        var department = Column("DEPARTMENT");
        var surname = Column("SURNAME", "PARENTNAME");
        var givenName = Column("GIVENNAME");
        var register = Column("REGISTERNO", "REGISTER");
        var phone = Column("WORKPHONE", "PHONE", "PHONENUMBER", "WORKPHONENUMBER");
        var team = Column("TEAM");
        var roster = Column("ROSTER");
        var start = Column("CYCLESTART", "ROTATIONSTART");
        foreach (var (name, col) in new[] { ("Department", department), ("Surname", surname), ("Given name", givenName), ("Register no.", register) })
            if (col is null) problems.Add($"Add a column named \"{name}\" to the first row.");
        if (problems.Count > 0) return (rows, problems);

        var seen = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var line in used.RowsUsed().Skip(1))
        {
            var at = line.RowNumber();
            string Get(int? col) => col is { } c ? ExcelText.Text(sheet.Cell(at, c)) : "";
            var values = (Dept: Get(department), Surname: Get(surname), Given: Get(givenName),
                Register: Get(register).ToUpperInvariant(), Phone: Get(phone), Team: Get(team));
            var rosterText = Get(roster);
            var startText = start is { } sc ? ExcelText.Text(sheet.Cell(at, sc)) : "";
            if (values is { Dept: "", Surname: "", Given: "", Register: "", Phone: "", Team: "" }
                && rosterText == "" && startText == "") continue;
            var kind = ExcelText.Roster(rosterText);
            var day = start is { } col ? ExcelText.Date(sheet.Cell(at, col)) : "";

            string? problem =
                values.Dept == "" ? "enter a department." :
                values.Surname == "" || values.Given == "" || values.Register == "" ? "enter a surname, given name and register number." :
                seen.TryGetValue(values.Register, out var first) ? $"register number {values.Register} is also on row {first}." :
                kind is null ? $"roster {rosterText} isn't 14/14 or 5/4." :
                day is null ? $"cycle start {startText} isn't a date like 2027-01-16." :
                Changes.RosterCheck.RosterProblem(kind, day);
            if (problem is not null)
            {
                if (problems.Count < ExcelText.MaxProblems) problems.Add($"Row {at}: {problem}");
                continue;
            }
            seen[values.Register] = at;
            rows.Add(new RosterRow(at, values.Dept, values.Team == "" ? DefaultTeam : values.Team,
                values.Surname, values.Given, values.Register, values.Phone,
                kind == "" ? null : kind, day == "" ? null : day));
        }
        if (rows.Count == 0 && problems.Count == 0) problems.Add("No people found below the header row.");
        return (rows, problems);
    }
}

namespace Nomad.Api.Timesheet;

/// <summary>
/// Splits a full name as written in the timesheet: the part in CAPITALS is
/// the surname ("Munkh-Erdene BATBAATAR"). When that isn't clear, the split
/// is a best guess and Check is true, so the preview asks the user to look.
/// </summary>
public static class TimesheetNames
{
    public static (string GivenName, string Surname, bool Check) Split(string fullName)
    {
        var words = TimesheetText.Clean(fullName).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (words.Length == 0) return ("", "", true);
        var capitals = words.Select(Capitals).ToArray();
        var count = capitals.Count(c => c);
        if (count > 0 && count < words.Length)
        {
            var surname = string.Join(' ', words.Where((_, i) => capitals[i]));
            var given = string.Join(' ', words.Where((_, i) => !capitals[i]));
            // Clear only when the capitals are together at the start or the end.
            var together = capitals.Take(count).All(c => c) || capitals.Skip(words.Length - count).All(c => c);
            return (given, surname, !together);
        }
        if (words.Length > 1) return (words[0], string.Join(' ', words[1..]), true);
        var parts = words[0].Split('.', 2, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        return parts.Length == 2 ? (parts[0], parts[1], true) : (words[0], "", true);
    }

    // Two or more letters, none of them lower case: BATBAATAR, ЭНХ-АМАР.
    private static bool Capitals(string word) =>
        word.Count(char.IsLetter) >= 2 && !word.Any(char.IsLower);
}

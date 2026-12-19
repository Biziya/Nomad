namespace Nomad.Api.Timesheet;

/// <summary>
/// Splits a full name as written in the timesheet: the part in CAPITALS is
/// the surname ("Munkh-Erdene BATBAATAR"). When that isn't clear, the whole
/// name is kept as the given name and the surname stays empty. Names are
/// taken as written; nothing here warns.
/// </summary>
public static class TimesheetNames
{
    public static (string GivenName, string Surname) Split(string fullName)
    {
        var clean = TimesheetText.Clean(fullName);
        var words = clean.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var capitals = words.Select(Capitals).ToArray();
        var count = capitals.Count(c => c);
        // Clear only when some, not all, words are capitals and they sit together at the start or the end.
        if (count == 0 || count == words.Length
            || !(capitals.Take(count).All(c => c) || capitals.Skip(words.Length - count).All(c => c)))
            return (clean, "");
        return (string.Join(' ', words.Where((_, i) => !capitals[i])), string.Join(' ', words.Where((_, i) => capitals[i])));
    }

    /// <summary>A person's name for messages and matching: given name, then surname when there is one.</summary>
    public static string Full(string givenName, string surname) => TimesheetText.Clean(givenName + " " + surname);

    // Two or more letters, none of them lower case: BATBAATAR, ЭНХ-АМАР.
    private static bool Capitals(string word) =>
        word.Count(char.IsLetter) >= 2 && !word.Any(char.IsLower);
}

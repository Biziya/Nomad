using Dapper;
using Npgsql;

namespace Nomad.Api.Data.Repositories;

/// <summary>
/// Saves edits to existing codes: descriptions and colour always, the code
/// itself only while nothing uses it. S and R come from the roster formula
/// (nomad_roster_code), so they are always in use.
/// </summary>
public static class CodeEditor
{
    public static readonly string[] RosterCodes = ["S", "R"];

    public static async Task<int> EditAsync(NpgsqlConnection connection, NpgsqlTransaction tx, IReadOnlyList<EditedCode> codes)
    {
        if (codes.Count == 0) return 0;
        await connection.ExecuteAsync("LOCK TABLE shift_codes IN EXCLUSIVE MODE", transaction: tx);
        foreach (var code in codes)
        {
            if (code.NewCode != code.Code)
            {
                if (RosterCodes.Contains(code.Code))
                    throw new ChangeRefusedException($"Code {code.Code} is used by rosters, so it can't be renamed.");
                var days = await connection.ExecuteScalarAsync<int>(
                    "SELECT count(*) FROM schedule_entries WHERE code = @code", new { code = code.Code }, tx);
                if (days > 0)
                    throw new ChangeRefusedException(
                        $"Code {code.Code} is used on {days} schedule {(days == 1 ? "day" : "days")}, so it can't be renamed.");
                if (await connection.ExecuteScalarAsync<bool>(
                        "SELECT EXISTS (SELECT 1 FROM shift_codes WHERE code = @code)", new { code = code.NewCode }, tx))
                    throw new ChangeRefusedException($"Code {code.NewCode} already exists.");
            }
            var changed = await connection.ExecuteAsync("""
                UPDATE shift_codes SET code = @NewCode, name_mn = @NameMn, name_en = @NameEn, color = @Color
                 WHERE code = @Code
                """, code, tx);
            if (changed == 0) throw new ChangeRefusedException($"Code {code.Code} doesn't exist any more.");
        }
        return codes.Count;
    }
}

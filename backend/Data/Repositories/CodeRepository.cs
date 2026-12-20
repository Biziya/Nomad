using Dapper;

namespace Nomad.Api.Data.Repositories;

public sealed class CodeRepository(Database database)
{
    /// <summary>Every code in display order, with how many saved schedule days use it.</summary>
    public async Task<IReadOnlyList<ShiftCode>> ListAsync(CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        var codes = await connection.QueryAsync<ShiftCode>(new CommandDefinition("""
            SELECT c.code, c.name_mn AS NameMn, c.name_en AS NameEn, c.color, c.sort_order AS SortOrder,
                   coalesce(u.uses, 0)::int AS Uses
              FROM shift_codes c
              LEFT JOIN (SELECT code, count(*) AS uses FROM schedule_entries GROUP BY code) u ON u.code = c.code
             ORDER BY c.sort_order, c.code
            """, cancellationToken: cancel));
        return codes.AsList();
    }
}

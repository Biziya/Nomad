using Dapper;

namespace Nomad.Api.Data.Repositories;

public sealed class CodeRepository(Database database)
{
    public async Task<IReadOnlyList<ShiftCode>> ListAsync(CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        var codes = await connection.QueryAsync<ShiftCode>(new CommandDefinition("""
            SELECT code, name_mn AS NameMn, name_en AS NameEn, color, sort_order AS SortOrder
              FROM shift_codes ORDER BY sort_order, code
            """, cancellationToken: cancel));
        return codes.AsList();
    }
}

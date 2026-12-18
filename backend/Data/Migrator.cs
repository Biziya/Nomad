using System.Reflection;
using Dapper;

namespace Nomad.Api.Data;

/// <summary>
/// Runs database/0*.sql in name order, each once, each in its own
/// transaction. schema_versions records what has run.
/// </summary>
public static class Migrator
{
    private const string Prefix = "Migrations.";

    // Any constant works; it stops two API instances migrating at once.
    private const long LockKey = 0x4E6F6D6164; // "Nomad"

    public static IReadOnlyList<string> Scripts() =>
        typeof(Migrator).Assembly.GetManifestResourceNames()
            .Where(name => name.StartsWith(Prefix, StringComparison.Ordinal))
            .Select(name => name[Prefix.Length..])
            .Order(StringComparer.Ordinal)
            .ToList();

    /// <summary>Applies pending scripts and returns their names.</summary>
    public static async Task<IReadOnlyList<string>> MigrateAsync(Database database, CancellationToken cancel = default)
    {
        await using var connection = await database.OpenAsync(cancel);
        await connection.ExecuteAsync("""
            CREATE TABLE IF NOT EXISTS schema_versions (
              script      text        PRIMARY KEY,
              applied_at  timestamptz NOT NULL DEFAULT now()
            )
            """);

        var applied = new List<string>();
        foreach (var script in Scripts())
        {
            await using var transaction = await connection.BeginTransactionAsync(cancel);
            await connection.ExecuteAsync("SELECT pg_advisory_xact_lock(@LockKey)", new { LockKey }, transaction);
            var done = await connection.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM schema_versions WHERE script = @script)", new { script }, transaction);
            if (done) continue;

            await connection.ExecuteAsync(Read(script), transaction: transaction);
            await connection.ExecuteAsync(
                "INSERT INTO schema_versions (script) VALUES (@script)", new { script }, transaction);
            await transaction.CommitAsync(cancel);
            applied.Add(script);
        }
        return applied;
    }

    private static string Read(string script)
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(Prefix + script)
            ?? throw new InvalidOperationException("Missing migration " + script);
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}

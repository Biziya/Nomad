using Dapper;
using Microsoft.Extensions.Configuration;
using Nomad.Data;
using Npgsql;

namespace Nomad.Tests;

/// <summary>
/// The throwaway nomad_test database: ConnectionStrings:NomadTest from the
/// git-ignored src/Nomad.Api/appsettings.Local.json, or the env var
/// ConnectionStrings__NomadTest. Tests needing it skip while it is unset
/// or still holds the &lt;password&gt; placeholder.
/// </summary>
public static class TestDatabase
{
    public static readonly string? ConnectionString = Load();

    private static string? Load()
    {
        var value = new ConfigurationBuilder()
            .AddJsonFile(LocalSettings(), optional: true)
            .AddEnvironmentVariables()
            .Build()
            .GetConnectionString("NomadTest");
        return value is null || value.Contains("<password>") ? null : value;
    }

    private static string LocalSettings()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder is not null && !File.Exists(Path.Combine(folder.FullName, "Nomad.slnx")))
            folder = folder.Parent;
        return Path.Combine(folder?.FullName ?? ".", "src", "Nomad.Api", "appsettings.Local.json");
    }

    /// <summary>Empties nomad_test. Refuses any database not named *_test.</summary>
    public static async Task<Database> ResetAsync()
    {
        var name = new NpgsqlConnectionStringBuilder(ConnectionString).Database;
        if (name is null || !name.EndsWith("_test", StringComparison.Ordinal))
            throw new InvalidOperationException("Tests only wipe a database whose name ends in _test, not " + name);

        var database = new Database(ConnectionString!);
        await using var connection = await database.OpenAsync();
        await connection.ExecuteAsync("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
        return database;
    }
}

/// <summary>A test that needs nomad_test; skipped when it is not configured.</summary>
public sealed class DatabaseFactAttribute : FactAttribute
{
    public DatabaseFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(TestDatabase.ConnectionString))
            Skip = "Set ConnectionStrings:NomadTest in src/Nomad.Api/appsettings.Local.json to run database tests.";
    }
}

/// <summary>Database tests share one database, so they never run in parallel.</summary>
[CollectionDefinition("database", DisableParallelization = true)]
public sealed class DatabaseCollection;

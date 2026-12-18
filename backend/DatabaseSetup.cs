using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;

namespace Nomad.Api;

public static class DatabaseSetup
{
    /// <summary>
    /// Registers the database when ConnectionStrings:Nomad is set (in the
    /// git-ignored appsettings.Local.json). Without it the API still starts, and
    /// /api/health reports 503 so the frontend shows Offline.
    /// </summary>
    public static void AddNomadDatabase(this WebApplicationBuilder builder)
    {
        var connection = builder.Configuration.GetConnectionString("Nomad");
        if (!string.IsNullOrWhiteSpace(connection) && !connection.Contains("<password>"))
        {
            builder.Services.AddSingleton(new Database(connection));
            builder.Services.AddSingleton<RosterRepository>();
            builder.Services.AddSingleton<CodeRepository>();
            builder.Services.AddSingleton<ScheduleRepository>();
            builder.Services.AddSingleton<BrowserImportRepository>();
            builder.Services.AddSingleton<ChangesRepository>();
            builder.Services.AddSingleton<UserRepository>();
            builder.Services.AddSingleton<HistoryRepository>();
        }
    }

    /// <summary>Creates or updates the tables before the API takes requests.</summary>
    public static async Task MigrateNomadDatabaseAsync(this WebApplication app)
    {
        var log = app.Logger;
        var database = app.Services.GetService<Database>();
        if (database is null)
        {
            log.LogWarning("ConnectionStrings:Nomad is not set; running without a database. See README.");
            return;
        }
        try
        {
            var applied = await Migrator.MigrateAsync(database);
            log.LogInformation("Database ready; applied {Count} new script(s): {Scripts}",
                applied.Count, string.Join(", ", applied));
        }
        catch (Exception e) when (e is Npgsql.NpgsqlException or TimeoutException)
        {
            log.LogError(e, "Could not reach or update the database; /api/health will report 503.");
        }
    }
}

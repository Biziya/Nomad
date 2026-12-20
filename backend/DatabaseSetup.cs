using Microsoft.Extensions.Options;
using Nomad.Api.Data;
using Nomad.Api.Data.Repositories;
using Nomad.Api.Timesheet;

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
            builder.Services.AddSingleton<PeopleDeletion>();
            builder.Services.AddSingleton(services => new TimesheetImportRepository(services.GetRequiredService<Database>(),
                services.GetRequiredService<IOptions<TimesheetOptions>>().Value.Allowances));
        }
    }

    /// <summary>Creates or updates the tables before the API takes requests.</summary>
    public static async Task MigrateNomadDatabaseAsync(this WebApplication app)
    {
        var log = app.Logger;
        var database = app.Services.GetService<Database>();
        if (database is null)
        {
            log.NoDatabase();
            return;
        }
        // Which database, never the password.
        var target = new Npgsql.NpgsqlConnectionStringBuilder(app.Configuration.GetConnectionString("Nomad") ?? "");
        log.DatabaseTarget(target.Database, target.Host, target.Port, target.Username);
        try
        {
            var applied = await Migrator.MigrateAsync(database);
            log.DatabaseReady(applied.Count, applied);
        }
        catch (Exception e) when (e is Npgsql.NpgsqlException or TimeoutException)
        {
            log.DatabaseFailed(e);
        }
    }
}

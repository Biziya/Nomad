using Npgsql;

namespace Nomad.Api;

/// <summary>Turns "Postgres is not there" into a 503 the frontend can explain.</summary>
public static class DatabaseErrors
{
    public static IResult Unavailable() => Results.Problem(
        title: "Can't reach the database",
        detail: "The API is running but PostgreSQL did not answer. Try again shortly.",
        statusCode: StatusCodes.Status503ServiceUnavailable);

    /// <summary>The service from DI, or null when no database is configured.</summary>
    public static T? Get<T>(HttpContext context) where T : class => context.RequestServices.GetService<T>();

    public static void UseDatabaseErrors(this WebApplication app) => app.Use(async (context, next) =>
    {
        try
        {
            await next();
        }
        catch (Exception e) when (IsUnavailable(e) && !context.Response.HasStarted)
        {
            app.Logger.DatabaseUnavailable(e, context.Request.Path);
            await Unavailable().ExecuteAsync(context);
        }
    });

    // Connection, login and "database missing" failures; not bad data.
    internal static bool IsUnavailable(Exception e) => e switch
    {
        PostgresException p => p.SqlState.StartsWith("08", StringComparison.Ordinal) || p.SqlState is "57P03" or "28P01" or "3D000",
        NpgsqlException or TimeoutException => true,
        _ => false,
    };
}

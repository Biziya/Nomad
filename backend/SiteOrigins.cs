namespace Nomad.Api;

/// <summary>
/// Which websites may call the API from the browser (CORS). On the server the
/// site (http://10.27.27.140:5175) and the API (:5275) are different origins,
/// and every call carries the Windows sign-in, so each origin must be named
/// exactly: scheme, host and port, no path or trailing slash. Locally the
/// Vite proxy keeps everything on one origin, so this only matters on a server.
/// </summary>
public static class SiteOrigins
{
    public const string Key = "Cors:AllowedOrigins";

    /// <summary>The origins under Cors:AllowedOrigins, trimmed, without blanks or a trailing slash.</summary>
    public static string[] Get(IConfiguration configuration) =>
        configuration.GetSection(Key)
            .GetChildren()
            .Select(child => child.Value?.Trim().TrimEnd('/'))
            .Where(origin => !string.IsNullOrEmpty(origin))
            .Select(origin => origin!)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

    public static void AddSiteOrigins(this WebApplicationBuilder builder)
    {
        var origins = Get(builder.Configuration);
        builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
        {
            // With credentials, AllowAnyOrigin is not allowed: no list means no other site may call.
            if (origins.Length > 0)
                policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
        }));
    }

    public static void LogSiteOrigins(this WebApplication app)
    {
        var origins = Get(app.Configuration);
        if (origins.Length > 0) app.Logger.SiteOrigins(origins);
        else if (!app.Environment.IsDevelopment()) app.Logger.NoSiteOrigins();
    }
}

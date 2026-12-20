namespace Nomad.Api;

/// <summary>
/// database.yaml: the connection strings, one section per environment. It is
/// git-ignored and never published (see database.example.yaml and README):
/// dotnet watch on your PC reads Development (TeamPlaningDev), the IIS site on
/// the server reads Production (TeamPlaning). It wins over appsettings.Local.json;
/// environment variables and command-line settings still win over it, so a
/// test copy of the API on a spare port can point elsewhere.
/// </summary>
public static class DatabaseFile
{
    public const string FileName = "database.yaml";

    public static void AddDatabaseFile(this WebApplicationBuilder builder)
    {
        var file = new ConfigurationBuilder()
            .AddYamlFile(Path.Combine(builder.Environment.ContentRootPath, FileName), optional: true, reloadOnChange: false)
            .Build();
        builder.Configuration.AddInMemoryCollection(ConnectionStrings(file, builder.Environment.EnvironmentName));
    }

    /// <summary>The section for <paramref name="environment"/> as ConnectionStrings:Name values; blanks are left out.</summary>
    public static Dictionary<string, string?> ConnectionStrings(IConfiguration file, string environment) =>
        file.GetSection(environment)
            .GetChildren()
            .Where(entry => !string.IsNullOrWhiteSpace(entry.Value))
            .ToDictionary(entry => "ConnectionStrings:" + entry.Key, entry => entry.Value);
}

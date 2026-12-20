using System.Runtime.CompilerServices;
using Microsoft.Extensions.Configuration;
using Nomad.Api;

namespace Nomad.Tests;

/// <summary>database.yaml: each environment reads its own section, and the real example parses.</summary>
public class DatabaseFileTests
{
    private static IConfiguration Read(string yaml)
    {
        var path = Path.Combine(Path.GetTempPath(), "nomad-" + Guid.NewGuid().ToString("N") + ".yaml");
        File.WriteAllText(path, yaml);
        try { return new ConfigurationBuilder().AddYamlFile(path).Build(); }
        finally { File.Delete(path); }
    }

    private const string Yaml = """
        Development:
          Nomad: 'Host=10.0.0.1;Database=TeamPlaningDev;Username=app;Password=a#b:c@d'
        Production:
          Nomad: 'Host=localhost;Database=TeamPlaning;Username=app;Password=x'
          Spare: ''
        """;

    [Fact]
    public void Each_environment_gets_its_own_database()
    {
        var file = Read(Yaml);
        Assert.Contains("Database=TeamPlaningDev", DatabaseFile.ConnectionStrings(file, "Development")["ConnectionStrings:Nomad"]);
        var production = DatabaseFile.ConnectionStrings(file, "Production");
        Assert.Contains("Database=TeamPlaning;", production["ConnectionStrings:Nomad"]);
        Assert.False(production.ContainsKey("ConnectionStrings:Spare"));
    }

    [Fact]
    public void A_quoted_password_keeps_its_special_characters()
    {
        Assert.EndsWith("Password=a#b:c@d", DatabaseFile.ConnectionStrings(Read(Yaml), "Development")["ConnectionStrings:Nomad"]);
    }

    [Fact]
    public void The_tests_environment_has_no_section_so_it_gets_nothing()
    {
        Assert.Empty(DatabaseFile.ConnectionStrings(Read(Yaml), "Testing"));
    }

    [Fact]
    public void An_environment_variable_still_wins_over_the_file()
    {
        var settings = new ConfigurationBuilder()
            .AddInMemoryCollection(DatabaseFile.ConnectionStrings(Read(Yaml), "Development"))
            .AddInMemoryCollection(new Dictionary<string, string?> { ["ConnectionStrings:Nomad"] = "Host=localhost;Database=nomad_test" })
            .Build();
        Assert.Equal("Host=localhost;Database=nomad_test", settings.GetConnectionString("Nomad"));
    }

    // backend/, found from this source file so it works wherever the tests are built.
    private static string BackendFolder([CallerFilePath] string here = "") =>
        Path.GetFullPath(Path.Combine(Path.GetDirectoryName(here)!, "..", ".."));

    [Fact]
    public void The_committed_example_parses_with_both_sections()
    {
        var example = Read(File.ReadAllText(Path.Combine(BackendFolder(), "database.example.yaml")));
        Assert.Contains("TeamPlaningDev", DatabaseFile.ConnectionStrings(example, "Development")["ConnectionStrings:Nomad"]);
        Assert.Contains("TeamPlaning;", DatabaseFile.ConnectionStrings(example, "Production")["ConnectionStrings:Nomad"]);
    }
}

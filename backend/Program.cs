using Nomad.Api;
using Nomad.Api.Auth;
using Nomad.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);
// Git-ignored; holds the local connection strings (see README).
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: false);
// Added again after the file so environment variables, then command-line settings, win over it,
// e.g. pointing a test run at nomad_test.
builder.Configuration.AddEnvironmentVariables();
builder.Configuration.AddCommandLine(args);
builder.AddNomadDatabase();
builder.Services.AddRequestTimeouts();
builder.AddNomadSignIn();

var app = builder.Build();
app.LogAccessGroups();
await app.MigrateNomadDatabaseAsync();

app.UseDatabaseErrors();
app.UseRequestTimeouts();
// Windows sign-in, then the AD group check and role (backend/Auth/README.md).
app.UseAuthentication();
app.UseAuthorization();
app.MapHealthEndpoints();
app.MapAccountEndpoints();
app.MapScheduleEndpoints();
app.MapImportEndpoints();
app.MapChangeEndpoints();
app.MapExcelEndpoints();

app.Run();

// Lets the tests start the API in memory.
public partial class Program;

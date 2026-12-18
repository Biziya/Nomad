using Nomad.Api;
using Nomad.Api.Auth;
using Nomad.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);
// Git-ignored; holds the local connection strings (see README).
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: false);
// Added again after the file so environment variables win over it, e.g. pointing a test run at nomad_test.
builder.Configuration.AddEnvironmentVariables();
builder.AddNomadDatabase();
builder.Services.AddRequestTimeouts();
builder.AddNomadSignIn();

var app = builder.Build();
await app.MigrateNomadDatabaseAsync();

app.UseDatabaseErrors();
app.UseRequestTimeouts();
// After UseDatabaseErrors, so a role lookup that cannot reach Postgres answers 503.
app.UseAuthentication();
app.UseAuthorization();
app.MapHealthEndpoints();
app.MapAccountEndpoints();
app.MapScheduleEndpoints();
app.MapImportEndpoints();
app.MapChangeEndpoints();
app.MapExcelEndpoints();
app.MapHistoryEndpoints();

app.Run();

// Lets the tests start the API in memory.
public partial class Program;

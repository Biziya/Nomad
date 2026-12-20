using Nomad.Api;
using Nomad.Api.Auth;
using Nomad.Api.Endpoints;
using Nomad.Api.Timesheet;

var builder = WebApplication.CreateBuilder(args);
// Git-ignored; holds the local connection strings (see README).
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: false);
// Git-ignored too: the connection string for this environment (DatabaseFile.cs).
builder.AddDatabaseFile();
// Added again after the file so environment variables, then command-line settings, win over it,
// e.g. pointing a test run at nomad_test.
builder.Configuration.AddEnvironmentVariables();
builder.Configuration.AddCommandLine(args);
builder.AddNomadDatabase();
builder.Services.AddRequestTimeouts();
// The allowance rules for timesheets (backend/Timesheet/README.md).
builder.Services.Configure<TimesheetOptions>(builder.Configuration.GetSection(TimesheetOptions.Section));
builder.AddNomadSignIn();
// The website's address on the server, which differs from the API's (SiteOrigins.cs).
builder.AddSiteOrigins();

var app = builder.Build();
app.LogAccessGroups();
app.LogSiteOrigins();
await app.MigrateNomadDatabaseAsync();

// First, so the browser's CORS pre-check is answered before sign-in is asked for.
app.UseCors();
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
app.MapTimesheetEndpoints();

app.Run();

// Lets the tests start the API in memory.
public partial class Program;

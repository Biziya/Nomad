using Nomad.Api;
using Nomad.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);
// Git-ignored; holds the local connection strings (see README).
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: false);
builder.AddNomadDatabase();
builder.Services.AddRequestTimeouts();

var app = builder.Build();
await app.MigrateNomadDatabaseAsync();

app.UseDatabaseErrors();
app.UseRequestTimeouts();
app.MapHealthEndpoints();
app.MapAccountEndpoints();
app.MapScheduleEndpoints();
app.MapImportEndpoints();
app.MapChangeEndpoints();

app.Run();

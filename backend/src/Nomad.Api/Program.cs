using Nomad.Api;
using Nomad.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);
// Git-ignored; holds the local connection strings (see README).
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: false);
builder.AddNomadDatabase();

var app = builder.Build();
await app.MigrateNomadDatabaseAsync();

app.MapHealthEndpoints();
app.MapAccountEndpoints();

app.Run();

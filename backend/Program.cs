using Nomad.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

app.MapGet("/api/health", () => Results.NoContent());
app.MapAccountEndpoints();

app.Run();

using Npgsql;

namespace Nomad.Api.Data;

/// <summary>
/// The one way into Postgres. Everything else in Nomad.Api.Data opens
/// connections through here; Nomad.Api never sees a connection string.
/// </summary>
public sealed class Database(string connectionString) : IAsyncDisposable
{
    private readonly NpgsqlDataSource _source = NpgsqlDataSource.Create(connectionString);

    public ValueTask<NpgsqlConnection> OpenAsync(CancellationToken cancel = default) =>
        _source.OpenConnectionAsync(cancel);

    /// <summary>True when Postgres answers within the caller's time limit.</summary>
    public async Task<bool> IsReachableAsync(CancellationToken cancel = default)
    {
        try
        {
            await using var connection = await OpenAsync(cancel);
            await using var command = new NpgsqlCommand("SELECT 1", connection);
            return await command.ExecuteScalarAsync(cancel) is 1;
        }
        catch (Exception e) when (e is NpgsqlException or OperationCanceledException or TimeoutException)
        {
            return false;
        }
    }

    public ValueTask DisposeAsync() => _source.DisposeAsync();
}

using System.Text.Json;
using Microsoft.Extensions.Options;
using StackExchange.Redis;

namespace Venus.WebApi.Services;

public sealed class LocationOptions
{
    public bool Enabled { get; set; }
    public int Port { get; set; } = 40001;
    public int TtlSeconds { get; set; } = 60;
}

public sealed class LocationCache : IDisposable
{
    private const string Prefix = "ssk:location:v1:";
    private const string Index = Prefix + "tags";
    private readonly TimeSpan _ttl;
    private readonly Lazy<ConnectionMultiplexer> _redis;

    public LocationCache(IConfiguration config, IOptions<LocationOptions> options)
    {
        _ttl = TimeSpan.FromSeconds(options.Value.TtlSeconds);
        _redis = new(() =>
        {
            var settings = ConfigurationOptions.Parse(config["Connection:RedisConnectionString"]
                ?? throw new InvalidOperationException("未配置定位 Redis 连接"));
            settings.AbortOnConnectFail = false;
            settings.BacklogPolicy = BacklogPolicy.FailFast;
            settings.ConnectRetry = 1;
            settings.ConnectTimeout = 2000;
            settings.AsyncTimeout = 2000;
            return ConnectionMultiplexer.Connect(settings);
        });
    }

    public async Task StoreAsync(LocationFrame frame)
    {
        var db = _redis.Value.GetDatabase();
        var expiresAt = frame.ReceivedAt + _ttl;
        var remaining = expiresAt - DateTimeOffset.UtcNow;
        if (remaining <= TimeSpan.Zero) return;
        // 按过期时间索引活跃标签，列表查询无需扫描 Redis 键空间。
        var transaction = db.CreateTransaction();
        var write = transaction.StringSetAsync(Prefix + frame.TagId, JsonSerializer.Serialize(frame), remaining);
        var add = transaction.SortedSetAddAsync(Index, frame.TagId, expiresAt.ToUnixTimeMilliseconds());
        var prune = transaction.SortedSetRemoveRangeByScoreAsync(Index, double.NegativeInfinity,
            DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
        var expire = transaction.KeyExpireAsync(Index, _ttl);
        await transaction.ExecuteAsync();
        await Task.WhenAll(write, add, prune, expire);
    }

    public async Task<LocationFrame[]> ReadAsync(string? tagId)
    {
        var db = _redis.Value.GetDatabase();
        RedisKey[] keys;
        if (tagId != null)
            keys = [Prefix + tagId];
        else
        {
            var tags = await db.SortedSetRangeByScoreAsync(Index, DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
            keys = tags.Select(t => (RedisKey)(Prefix + t.ToString())).ToArray();
        }
        if (keys.Length == 0) return [];
        var values = await db.StringGetAsync(keys);
        var cutoff = DateTimeOffset.UtcNow - _ttl;
        return values.Where(v => v.HasValue)
            .Select(v => JsonSerializer.Deserialize<LocationFrame>(v.ToString()))
            .OfType<LocationFrame>().Where(f => f.ReceivedAt > cutoff)
            .OrderByDescending(f => f.ReceivedAt).ToArray();
    }

    public void Dispose()
    {
        if (_redis.IsValueCreated) _redis.Value.Dispose();
    }
}

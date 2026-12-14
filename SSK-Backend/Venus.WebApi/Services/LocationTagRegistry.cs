using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using MySqlConnector;
using Venus.Entitys;
using Venus.Entitys.SecurityMonitorService;

namespace Venus.WebApi.Services;

public sealed class LocationTagRegistry(IServiceScopeFactory scopes, IOptions<LocationOptions> options,
    ILogger<LocationTagRegistry> logger) : BackgroundService
{
    private readonly ConcurrentDictionary<string, byte> _known = new();
    private readonly ConcurrentDictionary<string, DateTime> _pending = new();

    public void Observe(string tagId)
    {
        if (!_known.ContainsKey(tagId)) _pending.TryAdd(tagId, DateTime.Now);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Value.Enabled) return;
        var loaded = false;
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            if (loaded && _pending.IsEmpty) continue;
            try
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<VenusDbContext>();
                var tags = db.Set<SM_LocationBinding>();
                if (!loaded)
                {
                    foreach (var id in await tags.Select(t => t.TagId).ToListAsync(stoppingToken))
                        _known.TryAdd(id, 0);
                    loaded = true;
                }
                foreach (var (id, firstSeen) in _pending)
                {
                    if (!_known.ContainsKey(id) && !await tags.AnyAsync(t => t.TagId == id, stoppingToken))
                    {
                        var tag = new SM_LocationBinding { TagId = id, CreateDate = firstSeen };
                        tags.Add(tag);
                        try
                        {
                            await db.SaveChangesAsync(stoppingToken);
                        }
                        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 })
                        {
                            // 手动绑定或另一个实例已先登记，不能覆盖设备关联。
                            db.Entry(tag).State = EntityState.Detached;
                        }
                    }
                    _known.TryAdd(id, 0);
                    _pending.TryRemove(id, out _);
                }
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "定位标签登记失败，保留待登记标签并在 5 秒后重试");
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }
}

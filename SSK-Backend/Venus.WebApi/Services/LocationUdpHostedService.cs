using System.Net;
using System.Net.Sockets;
using Microsoft.Extensions.Options;

namespace Venus.WebApi.Services;

public sealed class LocationUdpHostedService(IOptions<LocationOptions> options, LocationCache cache,
    LocationTagRegistry registry, ILogger<LocationUdpHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Value.Enabled) return;
        var endpoint = new IPEndPoint(IPAddress.Any, options.Value.Port);
        var nextWarning = DateTimeOffset.MinValue;
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var udp = new UdpClient(endpoint);
                logger.LogInformation("定位 UDP 正在监听 {Endpoint}", endpoint);
                while (!stoppingToken.IsCancellationRequested)
                {
                    var packet = await udp.ReceiveAsync(stoppingToken);
                    var frame = LocationFrame.Parse(packet.Buffer);
                    if (frame == null)
                    {
                        logger.LogDebug("忽略无效或定位失败的报文，长度 {Length}", packet.Buffer.Length);
                        continue;
                    }
                    registry.Observe(frame.TagId);
                    try
                    {
                        await cache.StoreAsync(frame);
                    }
                    catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                    {
                        if (DateTimeOffset.UtcNow < nextWarning) continue;
                        logger.LogWarning(ex, "定位缓存写入失败，继续监听");
                        nextWarning = DateTimeOffset.UtcNow.AddSeconds(30);
                    }
                }
            }
            catch (SocketException ex)
            {
                logger.LogError(ex, "定位 UDP {Endpoint} 异常，5 秒后重试", endpoint);
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
    }
}

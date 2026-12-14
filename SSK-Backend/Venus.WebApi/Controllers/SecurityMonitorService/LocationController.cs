using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;
using StackExchange.Redis;
using Venus.Authentication;
using Venus.Authentication.User;
using Venus.Entitys;
using Venus.Entitys.SecurityMonitorService;
using Venus.Tools.Response;
using Venus.WebApi.Services;

namespace Venus.WebApi.Controllers.SecurityMonitorService;

public sealed class LocationController(VenusDbContext db, LocationCache cache,
    ILogger<LocationController> logger) : VenusBaseController
{
    public sealed record BindingRequest(string TagId, string? DeviceId, Guid? DeviceGuid);

    private IQueryable<SM_LocationBinding> Bindings => db.Set<SM_LocationBinding>();

    private IQueryable<SM_DeviceInfo> Devices(string? deviceId, Guid? deviceGuid)
    {
        var query = db.Set<SM_DeviceInfo>().AsQueryable();
        if (deviceGuid.HasValue) query = query.Where(d => d.DeviceId == deviceGuid.Value);
        if (!string.IsNullOrWhiteSpace(deviceId))
        {
            var number = deviceId.Trim();
            if (Guid.TryParse(number, out var id))
                query = query.Where(d => d.DeviceId == id || d.DeviceNumber.Trim() == number);
            else
                query = query.Where(d => d.DeviceNumber.Trim() == number);
        }
        return query;
    }

    /// <summary>绑定标签，deviceId 为现场编号或设备 GUID，deviceGuid 可用于同时核对主键。</summary>
    [HttpPost]
    public async Task<WebResponseContent> Bind([FromBody] BindingRequest request, CancellationToken ct)
    {
        if (request == null || !LocationFrame.ValidTag(request.TagId))
            return WebResponseContent.Instance.Error("tagId 必须是 8 位数字字符串");
        if (string.IsNullOrWhiteSpace(request.DeviceId) && !request.DeviceGuid.HasValue)
            return WebResponseContent.Instance.Error("请提供设备编号或设备 GUID");

        var devices = await Devices(request.DeviceId, request.DeviceGuid).OrderBy(d => d.DeviceId).Take(2).ToListAsync(ct);
        if (devices.Count != 1)
            return WebResponseContent.Instance.Error("设备不存在、编号不唯一或两种标识不匹配");
        var device = devices[0];
        var number = device.DeviceNumber.Trim();
        if (number.Length == 0 || await db.Set<SM_DeviceInfo>()
            .AnyAsync(d => d.DeviceId != device.DeviceId && d.DeviceNumber.Trim() == number, ct))
            return WebResponseContent.Instance.Error("请先在设备管理中维护唯一的现场设备编号");

        var existing = await Bindings.AsTracking().Where(b => b.TagId == request.TagId || b.DeviceId == device.DeviceId)
            .ToListAsync(ct);
        if (existing.Any(b => b.TagId != request.TagId || (b.DeviceId.HasValue && b.DeviceId != device.DeviceId)))
            return WebResponseContent.Instance.Error("标签或设备已绑定，请先解绑");
        var tag = existing.SingleOrDefault();
        if (tag?.DeviceId == null)
        {
            if (tag == null)
            {
                tag = new SM_LocationBinding { TagId = request.TagId, CreateID = UserContext.Current.UserId, CreateDate = DateTime.Now };
                db.Add(tag);
            }
            SetDevice(tag, device.DeviceId);
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                return WebResponseContent.Instance.Error("绑定已变更，请刷新后重试");
            }
            catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 or 1452 })
            {
                return WebResponseContent.Instance.Error("设备或绑定已变更，请刷新后重试");
            }
        }
        return WebResponseContent.Instance.OK("已绑定", new
        {
            request.TagId, deviceId = number, deviceGuid = device.DeviceId
        });
    }

    private static void SetDevice(SM_LocationBinding tag, Guid? deviceId)
    {
        tag.DeviceId = deviceId;
        tag.ModifyID = UserContext.Current.UserId;
        tag.ModifyDate = DateTime.Now;
    }

    /// <summary>按标签和设备精确解绑，保留登记记录与最近坐标。</summary>
    [HttpPost]
    public async Task<WebResponseContent> Unbind([FromBody] BindingRequest request, CancellationToken ct)
    {
        if (request == null || !LocationFrame.ValidTag(request.TagId) ||
            (string.IsNullOrWhiteSpace(request.DeviceId) && !request.DeviceGuid.HasValue))
            return WebResponseContent.Instance.Error("请提供 8 位标签和设备编号或设备 GUID");
        var ids = Devices(request.DeviceId, request.DeviceGuid).Select(d => d.DeviceId);
        var binding = await Bindings.AsTracking().SingleOrDefaultAsync(b =>
            b.TagId == request.TagId && b.DeviceId.HasValue && ids.Contains(b.DeviceId.Value), ct);
        if (binding == null) return WebResponseContent.Instance.Error("标签与设备绑定不匹配");
        SetDevice(binding, null);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return WebResponseContent.Instance.Error("绑定已变更，请刷新后重试");
        }
        return WebResponseContent.Instance.OK("已解绑");
    }

    private sealed class BindingInfo
    {
        public string TagId { get; init; } = "";
        public Guid DeviceGuid { get; init; }
        public string DeviceId { get; init; } = "";
        public string DeviceName { get; init; } = "";
    }

    private IQueryable<BindingInfo> Mapping() =>
        from b in Bindings
        join d in db.Set<SM_DeviceInfo>() on b.DeviceId equals d.DeviceId
        select new BindingInfo
        {
            TagId = b.TagId, DeviceGuid = d.DeviceId, DeviceId = d.DeviceNumber.Trim(), DeviceName = d.DeviceName
        };

    /// <summary>所有已登记的标签，未绑定的标签 deviceGuid 为空。</summary>
    [HttpGet]
    public async Task<WebResponseContent> GetTags(CancellationToken ct) =>
        WebResponseContent.Instance.OK("获取成功", await Bindings.OrderBy(b => b.TagId)
            .Select(b => new { b.TagId, deviceGuid = b.DeviceId, b.CreateDate }).ToListAsync(ct));

    /// <summary>查询绑定关系，包含暂无实时坐标的设备。</summary>
    [HttpGet]
    public async Task<WebResponseContent> GetBindings(CancellationToken ct) =>
        WebResponseContent.Instance.OK("获取成功", await Mapping().OrderBy(m => m.TagId).ToListAsync(ct));

    /// <summary>按标签、业务设备编号或设备 GUID 查询有效坐标。无参数时包含未绑定标签。</summary>
    [HttpGet]
    public async Task<WebResponseContent> GetRealtime(string? tagId, string? deviceId, Guid? deviceGuid, CancellationToken ct)
    {
        if (!ModelState.IsValid || (tagId != null && !LocationFrame.ValidTag(tagId)))
            return WebResponseContent.Instance.Error("标签或设备参数无效");
        BindingInfo? selected = null;
        if (!string.IsNullOrWhiteSpace(deviceId) || deviceGuid.HasValue)
        {
            var matches = await (from d in Devices(deviceId, deviceGuid)
                                 join b in Bindings on d.DeviceId equals b.DeviceId into links
                                 from link in links.DefaultIfEmpty()
                                 orderby d.DeviceId
                                 select new BindingInfo
                                 {
                                     DeviceGuid = d.DeviceId, DeviceName = d.DeviceName,
                                     DeviceId = d.DeviceNumber.Trim(), TagId = link.TagId ?? ""
                                 }).Take(2).ToListAsync(ct);
            if (matches.Count != 1) return WebResponseContent.Instance.Error("设备不存在或编号不唯一");
            selected = matches[0];
            if (string.IsNullOrEmpty(selected.TagId) || (tagId != null && tagId != selected.TagId))
                return WebResponseContent.Instance.OK("无匹配的绑定", Array.Empty<object>());
            tagId = selected.TagId;
        }

        LocationFrame[] frames;
        try
        {
            frames = await cache.ReadAsync(tagId);
        }
        catch (Exception ex) when (ex is RedisException or TimeoutException)
        {
            logger.LogWarning(ex, "定位缓存读取失败");
            return WebResponseContent.Instance.Error("定位缓存暂不可用");
        }
        if (frames.Length == 0)
            return WebResponseContent.Instance.OK("暂无有效坐标", Array.Empty<object>());

        var tags = frames.Select(f => f.TagId).ToArray();
        var mappings = selected == null
            ? await Mapping().Where(m => tags.Contains(m.TagId)).ToDictionaryAsync(m => m.TagId, ct)
            : new Dictionary<string, BindingInfo> { [selected.TagId] = selected };
        var result = frames.Select(f =>
        {
            mappings.TryGetValue(f.TagId, out var binding);
            return new
            {
                f.TagId, deviceId = binding?.DeviceId, deviceGuid = binding?.DeviceGuid,
                deviceName = binding?.DeviceName, f.Type, f.Floor, f.X, f.Y, f.Z, f.Unit,
                receivedAt = f.ReceivedAt.ToString("O")
            };
        });
        return WebResponseContent.Instance.OK("获取成功", result.ToArray());
    }
}

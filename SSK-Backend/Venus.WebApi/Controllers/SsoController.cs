using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Options;
using Venus.Authentication;
using Venus.Entitys;
using Venus.Tools.Response;
using Venus.WebApi.Services;

namespace Venus.WebApi.Controllers
{
    /// <summary>
    /// B 系统免登录跳转入口。B 后端以长期 ClientKey 换取一次性跳转地址，业务接口仍使用本系统 JWT。
    /// </summary>
    [Route("api/[controller]/[action]")]
    [ApiController]
    public class SsoController : ControllerBase
    {
        private const string ExchangeCachePrefix = "sso:exchange:";
        // 当前部署为单实例内存缓存；串行化读取和删除，保证同一兑换码不会被并发兑换。
        private static readonly SemaphoreSlim ExchangeGate = new(1, 1);
        private readonly SsoOptions _options;
        private readonly SsoUserService _ssoUserService;
        private readonly VenusDbContext _dbContext;
        private readonly IDistributedCache _cache;
        private readonly ILogger<SsoController> _logger;

        public SsoController(
            IOptions<SsoOptions> options,
            SsoUserService ssoUserService,
            VenusDbContext dbContext,
            IDistributedCache cache,
            ILogger<SsoController> logger)
        {
            _options = options.Value;
            _ssoUserService = ssoUserService;
            _dbContext = dbContext;
            _cache = cache;
            _logger = logger;
        }

        /// <summary>
        /// B 系统服务端创建免登录跳转地址。仅允许使用 X-Client-Key 调用，绝不能由浏览器直接携带长期密钥。
        /// </summary>
        [HttpPost, AllowAnonymous]
        public async Task<IActionResult> CreateLink([FromBody] SsoCreateLinkRequest? request)
        {
            if (!IsConfigured())
            {
                return StatusCode(StatusCodes.Status503ServiceUnavailable,
                    WebResponseContent.Instance.Error("B系统免登录尚未配置或未启用"));
            }

            if (!IsClientKeyValid(Request.Headers["X-Client-Key"].FirstOrDefault()))
            {
                _logger.LogWarning("Rejected SSO CreateLink request with an invalid client key from {RemoteIp}",
                    HttpContext.Connection.RemoteIpAddress);
                return Unauthorized(WebResponseContent.Instance.Error("ClientKey 无效"));
            }

            if (string.IsNullOrWhiteSpace(request?.ExternalUserId))
            {
                return BadRequest(WebResponseContent.Instance.Error("externalUserId 不能为空"));
            }

            var returnUrl = ResolveTarget(request.Target);
            if (returnUrl == null)
            {
                return BadRequest(WebResponseContent.Instance.Error("target 不在允许范围内"));
            }

            var resolution = _ssoUserService.Resolve(request.ExternalUserId.Trim(), request.UserName);
            if (!resolution.Succeeded || resolution.Session == null)
            {
                _logger.LogWarning("SSO CreateLink was rejected: {Reason}", resolution.Error);
                return Forbid();
            }

            var ticket = new SsoExchangeTicket(
                resolution.Session.UserId,
                returnUrl,
                DateTimeOffset.UtcNow.AddMinutes(1));
            var code = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
            await _cache.SetStringAsync(
                ExchangeCachePrefix + code,
                JsonSerializer.Serialize(ticket),
                new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(1) });

            return Ok(WebResponseContent.Instance.OK("获取成功", new
            {
                redirectUrl = BuildCallbackUrl(code),
                expiresIn = 60
            }));
        }

        /// <summary>前端使用一次性 code 兑换本系统 JWT；code 使用后立即失效。</summary>
        [HttpPost, AllowAnonymous]
        public async Task<IActionResult> Exchange([FromBody] SsoExchangeRequest? request)
        {
            if (string.IsNullOrWhiteSpace(request?.Code))
            {
                return BadRequest(WebResponseContent.Instance.Error("缺少单点登录兑换码"));
            }

            var cacheKey = ExchangeCachePrefix + request.Code;
            string? serialized;
            await ExchangeGate.WaitAsync(HttpContext.RequestAborted);
            try
            {
                serialized = await _cache.GetStringAsync(cacheKey);
                await _cache.RemoveAsync(cacheKey);
            }
            finally
            {
                ExchangeGate.Release();
            }
            if (string.IsNullOrWhiteSpace(serialized))
            {
                return Unauthorized(WebResponseContent.Instance.Error("单点登录兑换码无效或已过期"));
            }

            var ticket = JsonSerializer.Deserialize<SsoExchangeTicket>(serialized);
            if (ticket == null || ticket.ExpiresAt <= DateTimeOffset.UtcNow)
            {
                return Unauthorized(WebResponseContent.Instance.Error("单点登录兑换码已过期"));
            }

            var user = _dbContext.Set<Sys_User>().FirstOrDefault(x => x.UserId == ticket.UserId);
            if (user == null)
            {
                return Unauthorized(WebResponseContent.Instance.Error("本地单点登录用户不可用"));
            }

            var token = JwtHelper.IssueJwt(new JwtUserInfo
            {
                UserId = user.UserId,
                UserName = user.Name,
                LoginName = user.loginName
            });

            return Ok(WebResponseContent.Instance.OK("登录成功", new
            {
                token,
                userId = user.UserId,
                userName = user.Name,
                loginName = user.loginName,
                redirect = ticket.ReturnUrl
            }));
        }

        private bool IsConfigured()
        {
            return _options.Enabled &&
                   Uri.TryCreate(_options.PublicOrigin, UriKind.Absolute, out _) &&
                   !string.IsNullOrWhiteSpace(_options.Issuer) &&
                   !string.IsNullOrWhiteSpace(_options.ClientKey);
        }

        private bool IsClientKeyValid(string? providedKey)
        {
            if (string.IsNullOrWhiteSpace(providedKey) || string.IsNullOrWhiteSpace(_options.ClientKey))
            {
                return false;
            }

            var expectedBytes = System.Text.Encoding.UTF8.GetBytes(_options.ClientKey);
            var providedBytes = System.Text.Encoding.UTF8.GetBytes(providedKey);
            return expectedBytes.Length == providedBytes.Length &&
                   CryptographicOperations.FixedTimeEquals(expectedBytes, providedBytes);
        }

        private string? ResolveTarget(string? target)
        {
            var normalizedTarget = string.IsNullOrWhiteSpace(target) ? "board" : target.Trim();
            if (!_options.AllowedTargets.Contains(normalizedTarget, StringComparer.OrdinalIgnoreCase))
            {
                return null;
            }

            return normalizedTarget.ToLowerInvariant() switch
            {
                "board" => "/#/board",
                "ipadboard" => "/#/ipadBoard",
                "ledger" => "/#/ledgerWindow",
                _ => null
            };
        }

        private string BuildCallbackUrl(string code)
        {
            var origin = (_options.PublicOrigin ?? string.Empty).TrimEnd('/');
            // Hash 路由的查询参数必须位于 # 之后，否则浏览器不会将其交给 Vue Router。
            return $"{origin}/#/sso/callback?code={Uri.EscapeDataString(code)}";
        }
    }

    public sealed class SsoExchangeRequest
    {
        public string? Code { get; set; }
    }

    public sealed class SsoCreateLinkRequest
    {
        public string? ExternalUserId { get; set; }

        public string? UserName { get; set; }

        public string? Target { get; set; }
    }

    internal sealed record SsoExchangeTicket(Guid UserId, string ReturnUrl, DateTimeOffset ExpiresAt);
}

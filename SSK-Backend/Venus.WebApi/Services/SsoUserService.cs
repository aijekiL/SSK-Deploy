using System.Security.Cryptography;
using System.Text;
using Venus.Entitys;
using Venus.Tools;
using Venus.Tools.Extension;

namespace Venus.WebApi.Services
{
    /// <summary>
    /// 将 B 系统以 ClientKey 认证后传入的外部用户映射为本系统用户。
    /// </summary>
    public sealed class SsoUserService
    {
        private readonly VenusDbContext _dbContext;
        private readonly SsoOptions _options;
        private readonly ILogger<SsoUserService> _logger;

        public SsoUserService(
            VenusDbContext dbContext,
            Microsoft.Extensions.Options.IOptions<SsoOptions> options,
            ILogger<SsoUserService> logger)
        {
            _dbContext = dbContext;
            _options = options.Value;
            _logger = logger;
        }

        public SsoUserResolution Resolve(string subject, string? userName)
        {
            if (string.IsNullOrWhiteSpace(subject))
            {
                return SsoUserResolution.Failure("缺少外部用户唯一标识");
            }

            var issuer = _options.Issuer?.Trim();
            if (string.IsNullOrWhiteSpace(issuer))
            {
                return SsoUserResolution.Failure("服务端未配置外部系统标识");
            }

            var user = _dbContext.Set<Sys_User>()
                .FirstOrDefault(x => x.SsoIssuer == issuer && x.SsoSubject == subject);
            var isNewUser = false;

            if (user == null)
            {
                if (!_options.AllowAutoProvisioning)
                {
                    _logger.LogWarning("SSO user mapping was not found for issuer {Issuer}", issuer);
                    return SsoUserResolution.Failure("该外部用户尚未授权访问本系统");
                }

                user = CreateUser(issuer, subject, userName);
                _dbContext.Set<Sys_User>().Add(user);
                isNewUser = true;
            }

            user.LastLoginDate = DateTime.Now;
            if (!isNewUser)
            {
                _dbContext.Update(user);
            }
            _dbContext.SaveChanges();

            return SsoUserResolution.Success(new SsoLocalSession(user.UserId, user.Name, user.loginName));
        }

        private Sys_User CreateUser(string issuer, string subject, string? userName)
        {
            var now = DateTime.Now;
            var loginName = BuildLoginName(issuer, subject);
            var displayName = Truncate(userName, 100);

            return new Sys_User
            {
                UserId = Guid.NewGuid(),
                loginName = loginName,
                Name = string.IsNullOrWhiteSpace(displayName) ? loginName : displayName,
                // SSO 用户不能通过该随机密码登录；本地密码登录需由管理员显式重置。
                Password = Guid.NewGuid().ToString("N").EncryptDES(AppSetting.Secret.User),
                SsoIssuer = issuer,
                SsoSubject = subject,
                Sex = 0,
                Number = 0,
                SystemUser = false,
                LastLoginDate = now,
                RecordStatus = 100,
                CreateID = Guid.Empty,
                CreateDate = now,
                ModifyDate = now,
                Deleted = false
            };
        }

        private static string BuildLoginName(string issuer, string subject)
        {
            var source = Encoding.UTF8.GetBytes($"{issuer}\n{subject}");
            var hash = Convert.ToHexString(SHA256.HashData(source)).ToLowerInvariant();
            return $"sso-{hash}";
        }

        private static string? Truncate(string? value, int length)
        {
            if (string.IsNullOrWhiteSpace(value)) return null;
            return value.Length <= length ? value : value[..length];
        }
    }

    public sealed record SsoLocalSession(Guid UserId, string UserName, string LoginName);

    public sealed record SsoUserResolution(bool Succeeded, string? Error, SsoLocalSession? Session)
    {
        public static SsoUserResolution Success(SsoLocalSession session) => new(true, null, session);

        public static SsoUserResolution Failure(string error) => new(false, error, null);
    }
}

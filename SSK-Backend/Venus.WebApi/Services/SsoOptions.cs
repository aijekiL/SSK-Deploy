namespace Venus.WebApi.Services
{
    /// <summary>
    /// B 系统免登录跳转配置。ClientKey 必须通过环境变量或用户机密提供，不能提交到仓库。
    /// </summary>
    public sealed class SsoOptions
    {
        public bool Enabled { get; set; }

        /// <summary>固定来源系统标识，用于与外部用户 ID 一起映射本地账户。</summary>
        public string Issuer { get; set; } = "B-system";

        /// <summary>B 系统服务端调用 CreateLink 时使用的长期凭据。</summary>
        public string ClientKey { get; set; } = string.Empty;

        /// <summary>
        /// 对外可访问的系统根地址，例如 https://command.example.com:3000。
        /// 配置后用于生成返回给 B 系统的完整跳转地址。
        /// </summary>
        public string? PublicOrigin { get; set; }

        /// <summary>默认关闭。关闭时，只有已经由管理员配置 issuer + subject 映射的本地用户可以免登录进入。</summary>
        public bool AllowAutoProvisioning { get; set; }

        /// <summary>B 系统可请求跳转的页面标识白名单。</summary>
        public List<string> AllowedTargets { get; set; } = new() { "board", "ipadBoard", "ledger" };
    }
}

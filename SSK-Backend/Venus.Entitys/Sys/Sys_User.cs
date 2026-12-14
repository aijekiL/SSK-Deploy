using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Venus.Entitys
{
    /// <summary>
    /// 用户表
    /// </summary>
    [Table("Sys_User")]
    public class Sys_User : DefaultBaseEntity
    {
        /// <summary>
        /// 用户ID
        /// </summary>
        [Key]
        public Guid UserId { get; set; }

        /// <summary>
        /// 登录名
        /// </summary>
        [StringLength(100)]
        public string loginName { get; set; } = string.Empty;

        /// <summary>
        /// 用户名
        /// </summary>
        [StringLength(100)]
        public string Name { get; set; } = string.Empty;

        /// <summary>
        /// 密码
        /// </summary>
        [StringLength(100)]
        public string Password { get; set; } = string.Empty;

        /// <summary>
        /// 性别
        /// </summary>
        public int Sex { get; set; }

        /// <summary>
        /// 登录次数
        /// </summary>
        public int Number { get; set; }

        /// <summary>
        /// 邮箱
        /// </summary>
        [StringLength(100)]
        public string Email { get; set; } = string.Empty;

        /// <summary>
        /// OpenID Connect 身份提供方的签发者，用于外部单点登录用户映射。
        /// </summary>
        [StringLength(255)]
        public string? SsoIssuer { get; set; }

        /// <summary>
        /// OpenID Connect 的 subject（sub）声明；与 SsoIssuer 共同唯一确定外部用户。
        /// </summary>
        [StringLength(255)]
        public string? SsoSubject { get; set; }

        /// <summary>
        /// 是否为系统用户
        /// </summary>
        public bool SystemUser { get; set; }

        /// <summary>
        /// 最后登录时间
        /// </summary>
        public DateTime LastLoginDate { get; set; }

        /// <summary>
        /// 状态
        /// </summary>
        public int RecordStatus { get; set; }
    }
}


using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace Venus.Entitys.SecurityMonitorService;

[Table("sm_locationbinding")]
[Index(nameof(DeviceId), IsUnique = true)]
public class SM_LocationBinding : DefaultBaseEntity
{
    [Key, MaxLength(8)]
    public string TagId { get; set; } = string.Empty;

    [ConcurrencyCheck]
    public Guid? DeviceId { get; set; }
}

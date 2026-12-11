using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_CalendarEventRecipients")]
    public class CalendarEventRecipient
    {
        [Key]
        public int Id { get; set; }

        public int CalendarEventId { get; set; }

        // Allowed values: Department, Employee
        [Required, MaxLength(20)]
        public string RecipientType { get; set; } = string.Empty;

        public int RecipientId { get; set; }

        [ForeignKey(nameof(CalendarEventId))]
        public virtual CalendarEvents CalendarEvent { get; set; } = null!;
    }
}
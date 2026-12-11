using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.HRMS
{
    [Table("tbl_CalendarEvents")]
    public class CalendarEvents
    {
        [Key]
        public int Id { get; set; }

        [Required, MaxLength(200)]
        public string EventTitle { get; set; } = string.Empty;

        [Required, MaxLength(50)]
        public string EventType { get; set; } = "Company Event";

        public DateTime StartDateTime { get; set; }
        public DateTime EndDateTime { get; set; }
        public bool IsAllDay { get; set; }

        [MaxLength(500)]
        public string? LocationOrLink { get; set; }

        [MaxLength(2000)]
        public string? Description { get; set; }

        [MaxLength(20)]
        public string EventColor { get; set; } = "#2563EB";

        // Allowed values: All, Departments, Employees
        [Required, MaxLength(20)]
        public string AudienceType { get; set; } = "All";

        public int CreatedByEmployeeId { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? UpdatedAt { get; set; }
        public bool IsDeleted { get; set; }

        public virtual ICollection<CalendarEventRecipient> Recipients { get; set; } = new List<CalendarEventRecipient>();
    }
}
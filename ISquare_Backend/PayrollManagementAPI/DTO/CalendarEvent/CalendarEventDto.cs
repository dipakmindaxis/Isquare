namespace PayrollManagementAPI.DTO.Calendar
{
    public class CalendarEventDto
    {
        public int Id { get; set; }
        public string EventTitle { get; set; } = string.Empty;
        public string EventType { get; set; } = string.Empty;
        public DateTime StartDateTime { get; set; }
        public DateTime EndDateTime { get; set; }
        public bool IsAllDay { get; set; }
        public string? LocationOrLink { get; set; }
        public string? Description { get; set; }
        public string EventColor { get; set; } = "#2563EB";
        public string AudienceType { get; set; } = "All";
        public List<int> DepartmentIds { get; set; } = new();
        public List<int> EmployeeIds { get; set; } = new();
        public int CreatedByEmployeeId { get; set; }
        public DateTime CreatedAt { get; set; }
        public bool IsBirthday { get; set; }
        public int? EmployeeId { get; set; }
    }

    public class CalendarOptionDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
    }
}
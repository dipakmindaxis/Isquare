namespace PayrollManagementAPI.DTO.LeaveDetails
{
    public class LeaveConflictDto
    {
        public bool HasConflict { get; set; }
        public bool RequiresConflictConfirmation { get; set; }
        public List<string> ConflictingDates { get; set; } = new();
        public string Message { get; set; } = string.Empty;
    }

    public class LeaveActionResultDto
    {
        public bool Success { get; set; }
        public int StatusCode { get; set; } = 200;
        public string Message { get; set; } = string.Empty;
        public bool RequiresConflictConfirmation { get; set; }
        public List<string> ConflictingDates { get; set; } = new();
    }
}

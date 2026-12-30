
namespace PayrollManagementAPI.DTO.LeaveDetails
{
    public class LeaveBalanceDto
    {
        public int LeaveTypeID { get; set; }

        public string LeaveTypeName { get; set; } = string.Empty;

        public decimal AllocatedDays { get; set; }

        public decimal AvailedDays { get; set; }

        public decimal PendingDays { get; set; }

        public decimal BalanceDays { get; set; }

        public bool IsCompOff { get; set; }
    }
}

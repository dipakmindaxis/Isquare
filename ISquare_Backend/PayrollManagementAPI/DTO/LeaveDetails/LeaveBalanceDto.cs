
namespace PayrollManagementAPI.DTO.LeaveDetails
{
    public class LeaveBalanceDto
    {
        public string LeaveTypeName { get; set; } = string.Empty;

        public decimal AllocatedDays { get; set; }

        public decimal AvailedDays { get; set; }

        public decimal BalanceDays { get; set; }
    }
}

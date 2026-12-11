
namespace PayrollManagementAPI.DTO.LeaveDetails
{
    public class LeaveDashboardSummaryDto
    {
        public int PendingRequests { get; set; }

        public decimal ApprovedDays { get; set; }

        public int RejectedRequests { get; set; }

        public decimal TotalLeaveDaysThisYear { get; set; }
    }
}

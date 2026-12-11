using System.ComponentModel.DataAnnotations;

namespace PayrollManagementAPI.DTO.LeaveType
{
    public class LeaveTypeViewDto
    {
        public int ID { get; set; }
        public string LeaveTypeName { get; set; } = string.Empty;
        public bool IsDeleted { get; set; }
    }

    public class LeaveTypeCreateDto
    {
        [Required(ErrorMessage = "Leave type name is required.")]
        public string LeaveTypeName { get; set; } = string.Empty;
    }
}

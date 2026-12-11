
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using PayrollManagementAPI.DTO.LeaveDetails;

namespace PayrollManagementAPI.Services.LeaveAllocation
{
    public class LeaveAllocationService : ILeaveAllocationService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<LeaveAllocationService> _logger;

        public LeaveAllocationService(
            ApplicationDBContext context,
            ILogger<LeaveAllocationService> logger)
        {
            _context = context;
            _logger = logger;
        }

        // Allocate leave to all active employees
        public async Task<int> AllocateToAllEmployeesAsync(
            LeaveAllocationDto dto)
        {
            if (dto.EmployeeID.HasValue)
                throw new ArgumentException(
                    "EmployeeID must be empty for bulk allocation.");

            if (dto.AllocatedDays < 0.5m || dto.AllocatedDays > 365m)
                throw new ArgumentException(
                    "Allocated days must be between 0.5 and 365.");

            if (dto.FinancialYear < 2000 || dto.FinancialYear > 9999)
                throw new ArgumentException("Invalid financial year.");

            var leaveType = await _context.Tb_LeaveTypes
                .FirstOrDefaultAsync(x =>
                    x.ID == dto.LeaveTypeID && !x.IsDeleted);

            if (leaveType == null)
                throw new ArgumentException("Leave type not found.");

            var employees = await _context.Tbl_Employee
                .Where(e => e.IsActive && !e.IsDeleted)
                .Select(e => e.ID)
                .ToListAsync();

            if (!employees.Any())
                return 0;

            var existingEmployeeIds = await _context.Tb_AssignLeaveTypes
                .Where(a =>
                    a.LeaveTypeID == dto.LeaveTypeID &&
                    a.FinancialYear == dto.FinancialYear &&
                    !a.IsDeleted)
                .Select(a => a.EmployeeID)
                .ToListAsync();

            var existingIds = existingEmployeeIds.ToHashSet();

            var newAllocations = employees
                .Where(employeeId => !existingIds.Contains(employeeId))
                .Select(employeeId => new AssignLeaveType
                {
                    EmployeeID = employeeId,
                    LeaveTypeID = dto.LeaveTypeID,
                    AllocatedDays = dto.AllocatedDays,
                    AvailedDays = 0,
                    FinancialYear = dto.FinancialYear,
                    IsDeleted = false
                })
                .ToList();

            if (!newAllocations.Any())
                return 0;

            await using var transaction =
                await _context.Database.BeginTransactionAsync();

            try
            {
                await _context.Tb_AssignLeaveTypes.AddRangeAsync(
                    newAllocations);

                await _context.SaveChangesAsync();

                await transaction.CommitAsync();

                _logger.LogInformation(
                    "Allocated {Count} employees for LeaveType {LeaveTypeId}, Year {Year}.",
                    newAllocations.Count,
                    dto.LeaveTypeID,
                    dto.FinancialYear);

                return newAllocations.Count;
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // Allocate leave to one employee
        public async Task<bool> AllocateToEmployeeAsync(
            LeaveAllocationDto dto)
        {
            if (!dto.EmployeeID.HasValue || dto.EmployeeID.Value <= 0)
                throw new ArgumentException(
                    "Please select a valid employee.");

            if (dto.AllocatedDays < 0.5m || dto.AllocatedDays > 365m)
                throw new ArgumentException(
                    "Allocated days must be between 0.5 and 365.");

            if (dto.FinancialYear < 2000 || dto.FinancialYear > 9999)
                throw new ArgumentException("Invalid financial year.");

            var leaveType = await _context.Tb_LeaveTypes
                .FirstOrDefaultAsync(x =>
                    x.ID == dto.LeaveTypeID && !x.IsDeleted);

            if (leaveType == null)
                throw new ArgumentException("Leave type not found.");

            var employee = await _context.Tbl_Employee
                .FirstOrDefaultAsync(e =>
                    e.ID == dto.EmployeeID.Value &&
                    e.IsActive &&
                    !e.IsDeleted);

            if (employee == null)
                throw new ArgumentException(
                    "Employee not found or inactive.");

            var alreadyExists = await _context.Tb_AssignLeaveTypes
                .AnyAsync(a =>
                    a.EmployeeID == dto.EmployeeID.Value &&
                    a.LeaveTypeID == dto.LeaveTypeID &&
                    a.FinancialYear == dto.FinancialYear &&
                    !a.IsDeleted);

            if (alreadyExists)
                throw new ArgumentException(
                    "This employee already has this leave allocation for the selected financial year.");

            var allocation = new AssignLeaveType
            {
                EmployeeID = dto.EmployeeID.Value,
                LeaveTypeID = dto.LeaveTypeID,
                AllocatedDays = dto.AllocatedDays,
                AvailedDays = 0,
                FinancialYear = dto.FinancialYear,
                IsDeleted = false
            };

            await _context.Tb_AssignLeaveTypes.AddAsync(allocation);
            await _context.SaveChangesAsync();

            _logger.LogInformation(
                "Allocated {Days} days of LeaveType {LeaveTypeId} to Employee {EmployeeId} for Year {Year}.",
                dto.AllocatedDays,
                dto.LeaveTypeID,
                dto.EmployeeID.Value,
                dto.FinancialYear);

            return true;
        }

        // Get leave allocations
        public async Task<IEnumerable<AssignedLeaveViewDto>> GetAllocationsAsync(
            int financialYear,
            int? leaveTypeId = null)
        {
            var query = _context.Tb_AssignLeaveTypes
                .AsNoTracking()
                .Where(a =>
                    !a.IsDeleted &&
                    a.FinancialYear == financialYear);

            if (leaveTypeId.HasValue)
            {
                query = query.Where(a =>
                    a.LeaveTypeID == leaveTypeId.Value);
            }

            return await query
                .Select(a => new AssignedLeaveViewDto
                {
                    AssignLeaveTypeID = a.AssignLeaveTypeID,
                    EmployeeID = a.EmployeeID,
                    EmployeeName = (
                        a.Employee.FirstName + " " +
                        (a.Employee.MiddleName ?? "") + " " +
                        a.Employee.LastName).Trim(),
                    LeaveTypeName = a.LeaveType.LeaveTypeName,
                    AllocatedDays = a.AllocatedDays,
                    FinancialYear = a.FinancialYear,
                    IsDeleted = a.IsDeleted
                })
                .OrderBy(a => a.EmployeeName)
                .ThenBy(a => a.LeaveTypeName)
                .ToListAsync();
        }

        // Update existing allocation
        public async Task<bool> UpdateAllocationAsync(
            int assignLeaveTypeId,
            LeaveAllocationDto dto)
        {
            var allocation = await _context.Tb_AssignLeaveTypes
                .FirstOrDefaultAsync(a =>
                    a.AssignLeaveTypeID == assignLeaveTypeId &&
                    !a.IsDeleted);

            if (allocation == null)
                return false;

            if (dto.LeaveTypeID != allocation.LeaveTypeID ||
                dto.FinancialYear != allocation.FinancialYear ||
                (dto.EmployeeID.HasValue &&
                 dto.EmployeeID.Value != allocation.EmployeeID))
            {
                throw new ArgumentException(
                    "Only allocated days can be changed for an existing allocation.");
            }

            if (dto.AllocatedDays < allocation.AvailedDays)
            {
                throw new ArgumentException(
                    $"Allocated days cannot be less than availed days ({allocation.AvailedDays}).");
            }

            if (dto.AllocatedDays > 365m)
                throw new ArgumentException(
                    "Allocated days cannot exceed 365.");

            allocation.AllocatedDays = dto.AllocatedDays;

            // AvailedDays is deliberately not changed.
            await _context.SaveChangesAsync();

            return true;
        }

        // DELETE: Soft delete an individual employee leave allocation
        public async Task<bool> DeleteAllocationAsync(int assignLeaveTypeId)
        {
            if (assignLeaveTypeId <= 0)
                throw new ArgumentException(
                    "Invalid leave allocation ID.");

            var allocation = await _context.Tb_AssignLeaveTypes
                .FirstOrDefaultAsync(a =>
                    a.AssignLeaveTypeID == assignLeaveTypeId &&
                    !a.IsDeleted);

            if (allocation == null)
                return false;

            allocation.IsDeleted = true;

            await _context.SaveChangesAsync();

            _logger.LogInformation(
                "Leave allocation ID {AllocationId} for Employee {EmployeeId} was soft deleted.",
                assignLeaveTypeId,
                allocation.EmployeeID);

            return true;
        }
    }
}

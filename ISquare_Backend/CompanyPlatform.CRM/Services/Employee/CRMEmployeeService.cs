using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models;
using EmployeeEntity = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using CompanyPlatform.CRM.DTO.Employee;

namespace CompanyPlatform.CRM.Services.Employee
{
    public class CRMEmployeeService : ICRMEmployeeService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<CRMEmployeeService> _logger;
        private readonly UserManager<ApplicationUser> _userManager;
        private static readonly SemaphoreSlim _codeLock = new SemaphoreSlim(1, 1);

        public CRMEmployeeService(
            ApplicationDBContext context,
            ILogger<CRMEmployeeService> logger,
            UserManager<ApplicationUser> userManager)
        {
            _context = context;
            _logger = logger;
            _userManager = userManager;
        }

        public async Task<string> GetNextEmployeeCodeAsync()
        {
            await _codeLock.WaitAsync();
            try
            {
                var codes = await _context.Tbl_Employee
                    .Select(e => e.EmployeeCode)
                    .ToListAsync();

                int maxNumber = 0;
                foreach (var code in codes)
                {
                    if (string.IsNullOrWhiteSpace(code))
                        continue;

                    var trimmed = code.Trim();
                    var match = Regex.Match(trimmed, @"^(?:EMP-?|E-?)(\d+)$", RegexOptions.IgnoreCase);
                    if (match.Success && int.TryParse(match.Groups[1].Value, out int num))
                    {
                        if (num > maxNumber) maxNumber = num;
                    }
                    else
                    {
                        var digitMatch = Regex.Match(trimmed, @"\d+");
                        if (digitMatch.Success && int.TryParse(digitMatch.Value, out int fallbackNum))
                        {
                            if (fallbackNum > maxNumber) maxNumber = fallbackNum;
                        }
                    }
                }

                return $"EMP{(maxNumber + 1):D3}";
            }
            finally
            {
                _codeLock.Release();
            }
        }

        public async Task<IEnumerable<EmployeeDto>> GetAllAsync(int? designationId = null, string? role = null, int? reportingTo = null)
        {
            _logger.LogInformation("Fetching all non-deleted employees.");

            var query = _context.Tbl_Employee
                .Include(e => e.Department)
                .Include(e => e.Designation)
                .Include(e => e.WorkLocation)
                .Include(e => e.ReportingToManager)
                .Include(e => e.Level)
                .Include(e => e.Addresses)
                .Where(e => !e.IsDeleted);

            if (designationId.HasValue && designationId.Value > 0)
            {
                query = query.Where(e => e.DesignationID == designationId.Value);
            }

            if (!string.IsNullOrWhiteSpace(role))
            {
                query = query.Where(e => e.Designation != null && e.Designation.DesignationName.Contains(role));
            }

            if (reportingTo.HasValue && reportingTo.Value > 0)
            {
                query = query.Where(e => e.ReportingTo == reportingTo.Value);
            }

            var employees = await query.OrderBy(e => e.ID).ToListAsync();

            return employees.Select(MapToDto);
        }

        public async Task<IEnumerable<EmployeeDto>> GetActiveAsync(int? designationId = null, string? role = null, int? reportingTo = null)
        {
            _logger.LogInformation("Fetching all active non-deleted employees.");

            var query = _context.Tbl_Employee
                .Include(e => e.Department)
                .Include(e => e.Designation)
                .Include(e => e.WorkLocation)
                .Include(e => e.ReportingToManager)
                .Include(e => e.Level)
                .Where(e => !e.IsDeleted && e.IsActive);

            if (designationId.HasValue && designationId.Value > 0)
            {
                query = query.Where(e => e.DesignationID == designationId.Value);
            }

            if (!string.IsNullOrWhiteSpace(role))
            {
                query = query.Where(e => e.Designation != null && e.Designation.DesignationName.Contains(role));
            }

            if (reportingTo.HasValue && reportingTo.Value > 0)
            {
                query = query.Where(e => e.ReportingTo == reportingTo.Value);
            }

            var employees = await query
                .OrderBy(e => e.FirstName)
                .ThenBy(e => e.LastName)
                .ToListAsync();

            return employees.Select(MapToDto);
        }

        public async Task<IEnumerable<EmployeeDto>> GetByDesignationIdAsync(int designationId)
        {
            _logger.LogInformation("Fetching active employees by DesignationID: {DesignationId}", designationId);
            return await GetActiveAsync(designationId);
        }

        public async Task<EmployeeDto?> GetByIdAsync(int id)
        {
            _logger.LogInformation("Fetching employee by ID: {Id}", id);

            var employee = await _context.Tbl_Employee
                .Include(e => e.Department)
                .Include(e => e.Designation)
                .Include(e => e.WorkLocation)
                .Include(e => e.ReportingToManager)
                .Include(e => e.Level)
                .Include(e => e.Addresses)
                .FirstOrDefaultAsync(e => e.ID == id && !e.IsDeleted);

            return employee == null ? null : MapToDto(employee);
        }

        public async Task<EmployeeDto?> GetByCodeAsync(string employeeCode)
        {
            _logger.LogInformation("Fetching employee by Code: {Code}", employeeCode);

            if (string.IsNullOrWhiteSpace(employeeCode))
                return null;

            var employee = await _context.Tbl_Employee
                .Include(e => e.Department)
                .Include(e => e.Designation)
                .Include(e => e.WorkLocation)
                .Include(e => e.ReportingToManager)
                .Include(e => e.Level)
                .Include(e => e.Addresses)
                .FirstOrDefaultAsync(e => e.EmployeeCode.ToLower() == employeeCode.Trim().ToLower() && !e.IsDeleted);

            return employee == null ? null : MapToDto(employee);
        }

        public async Task<EmployeeDto> CreateAsync(CreateEmployeeDto dto)
        {
            _logger.LogInformation("Creating new employee with email: {Email}", dto.EmailAddress);

            // Check email uniqueness
            var emailExists = await _context.Tbl_Employee
                .AnyAsync(e => e.EmailAddress.ToLower() == dto.EmailAddress.Trim().ToLower() && !e.IsDeleted);

            if (emailExists)
            {
                throw new InvalidOperationException($"An employee with email '{dto.EmailAddress}' already exists.");
            }

            // Assign or validate employee code
            string code = string.IsNullOrWhiteSpace(dto.EmployeeCode)
                ? await GetNextEmployeeCodeAsync()
                : dto.EmployeeCode.Trim();

            var codeExists = await _context.Tbl_Employee
                .AnyAsync(e => e.EmployeeCode.ToLower() == code.ToLower() && !e.IsDeleted);

            if (codeExists)
            {
                throw new InvalidOperationException($"An employee with code '{code}' already exists.");
            }

            // Sanitize foreign keys to null if 0 or invalid/not found
            int? deptId = (dto.DepartmentID.HasValue && dto.DepartmentID.Value > 0) ? dto.DepartmentID.Value : null;
            if (deptId.HasValue && !await _context.Departments.AnyAsync(d => d.ID == deptId.Value))
            {
                deptId = null;
            }

            int? desigId = (dto.DesignationID.HasValue && dto.DesignationID.Value > 0) ? dto.DesignationID.Value : null;
            if (desigId.HasValue && !await _context.Designations.AnyAsync(d => d.ID == desigId.Value))
            {
                desigId = null;
            }

            int? locId = (dto.WorkLocationID.HasValue && dto.WorkLocationID.Value > 0) ? dto.WorkLocationID.Value : null;
            if (locId.HasValue && !await _context.WorkLocations.AnyAsync(l => l.ID == locId.Value))
            {
                locId = null;
            }

            int? repId = (dto.ReportingTo.HasValue && dto.ReportingTo.Value > 0) ? dto.ReportingTo.Value : null;
            await ValidateReportingRelationshipAsync(null, desigId, repId);

            DateTime? dob = (dto.DateOfBirth.HasValue && dto.DateOfBirth.Value.Year >= 1900) ? dto.DateOfBirth.Value : null;
            DateTime? doj = (dto.DateOfJoining.HasValue && dto.DateOfJoining.Value.Year >= 1900) ? dto.DateOfJoining.Value : DateTime.UtcNow;

            var entity = new EmployeeEntity
            {
                EmployeeCode = code,
                FirstName = dto.FirstName.Trim(),
                MiddleName = dto.MiddleName?.Trim(),
                LastName = dto.LastName.Trim(),
                DateOfBirth = dob,
                Gender = dto.Gender,
                MobileNumber = string.IsNullOrWhiteSpace(dto.MobileNumber) ? "0000000000" : dto.MobileNumber.Trim(),
                EmailAddress = dto.EmailAddress.Trim(),
                PresentAddress = dto.PresentAddress?.Trim(),
                DateOfJoining = doj,
                WorkLocationID = locId,
                DepartmentID = deptId,
                DesignationID = desigId,
                ReportingTo = repId,
                LevelID = (dto.LevelID.HasValue && dto.LevelID.Value > 0) ? dto.LevelID.Value : null,
                PhotoPath = dto.PhotoPath,
                GoogleCalendarId = dto.GoogleCalendarId,
                UserId = dto.UserId,
                IsActive = dto.IsActive,
                IsDeleted = false
            };

            await _context.Tbl_Employee.AddAsync(entity);
            await _context.SaveChangesAsync();

            return await GetByIdAsync(entity.ID) ?? MapToDto(entity);
        }

        public async Task<bool> UpdateAsync(int id, UpdateEmployeeDto dto)
        {
            _logger.LogInformation("Updating employee with ID: {Id}", id);

            var entity = await _context.Tbl_Employee
                .FirstOrDefaultAsync(e => e.ID == id && !e.IsDeleted);

            if (entity == null)
                return false;

            // Optional password update validation
            var passwordToSet = !string.IsNullOrWhiteSpace(dto.Password) ? dto.Password : dto.NewPassword;
            var confirmPasswordToSet = !string.IsNullOrWhiteSpace(dto.ConfirmPassword) ? dto.ConfirmPassword : dto.ConfirmNewPassword;
            ApplicationUser? identityUser = null;

            if (!string.IsNullOrWhiteSpace(passwordToSet))
            {
                if (string.IsNullOrWhiteSpace(confirmPasswordToSet))
                {
                    throw new InvalidOperationException("Confirm Password is required when changing password.");
                }

                if (!string.Equals(passwordToSet, confirmPasswordToSet, StringComparison.Ordinal))
                {
                    throw new InvalidOperationException("Password and Confirm Password do not match.");
                }

                if (passwordToSet.Length < 6)
                {
                    throw new InvalidOperationException("Password must be at least 6 characters long.");
                }

                // Locate existing Identity user associated with the employee (via EmployeeId or AspNetUsers table)
                identityUser = await _userManager.Users.FirstOrDefaultAsync(u => u.EmployeeId == id);
                if (identityUser == null && !string.IsNullOrWhiteSpace(entity.EmailAddress))
                {
                    identityUser = await _userManager.FindByEmailAsync(entity.EmailAddress);
                }

                if (identityUser == null)
                {
                    throw new InvalidOperationException($"No Identity user account found for employee ID {id}.");
                }
            }

            // Check email uniqueness if email has changed
            if (!string.Equals(entity.EmailAddress, dto.EmailAddress.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                var emailExists = await _context.Tbl_Employee
                    .AnyAsync(e => e.ID != id && e.EmailAddress.ToLower() == dto.EmailAddress.Trim().ToLower() && !e.IsDeleted);

                if (emailExists)
                {
                    throw new InvalidOperationException($"An employee with email '{dto.EmailAddress}' already exists.");
                }
            }

            // Check employee code uniqueness if code changed
            if (!string.IsNullOrWhiteSpace(dto.EmployeeCode) &&
                !string.Equals(entity.EmployeeCode, dto.EmployeeCode.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                var codeExists = await _context.Tbl_Employee
                    .AnyAsync(e => e.ID != id && e.EmployeeCode.ToLower() == dto.EmployeeCode.Trim().ToLower() && !e.IsDeleted);

                if (codeExists)
                {
                    throw new InvalidOperationException($"An employee with code '{dto.EmployeeCode}' already exists.");
                }

                entity.EmployeeCode = dto.EmployeeCode.Trim();
            }

            // Sanitize foreign keys
            int? deptId = (dto.DepartmentID.HasValue && dto.DepartmentID.Value > 0) ? dto.DepartmentID.Value : null;
            if (deptId.HasValue && !await _context.Departments.AnyAsync(d => d.ID == deptId.Value))
            {
                deptId = null;
            }

            int? desigId = (dto.DesignationID.HasValue && dto.DesignationID.Value > 0) ? dto.DesignationID.Value : null;
            if (desigId.HasValue && !await _context.Designations.AnyAsync(d => d.ID == desigId.Value))
            {
                desigId = null;
            }

            int? locId = (dto.WorkLocationID.HasValue && dto.WorkLocationID.Value > 0) ? dto.WorkLocationID.Value : null;
            if (locId.HasValue && !await _context.WorkLocations.AnyAsync(l => l.ID == locId.Value))
            {
                locId = null;
            }

            int? repId = (dto.ReportingTo.HasValue && dto.ReportingTo.Value > 0) ? dto.ReportingTo.Value : null;
            await ValidateReportingRelationshipAsync(id, desigId, repId);

            DateTime? dob = (dto.DateOfBirth.HasValue && dto.DateOfBirth.Value.Year >= 1900) ? dto.DateOfBirth.Value : null;
            DateTime? doj = (dto.DateOfJoining.HasValue && dto.DateOfJoining.Value.Year >= 1900) ? dto.DateOfJoining.Value : entity.DateOfJoining;

            entity.FirstName = dto.FirstName.Trim();
            entity.MiddleName = dto.MiddleName?.Trim();
            entity.LastName = dto.LastName.Trim();
            entity.DateOfBirth = dob;
            entity.Gender = dto.Gender;
            entity.MobileNumber = string.IsNullOrWhiteSpace(dto.MobileNumber) ? entity.MobileNumber : dto.MobileNumber.Trim();
            entity.EmailAddress = dto.EmailAddress.Trim();
            entity.PresentAddress = dto.PresentAddress?.Trim();
            entity.DateOfJoining = doj;
            entity.WorkLocationID = locId;
            entity.DepartmentID = deptId;
            entity.DesignationID = desigId;
            entity.ReportingTo = repId;
            if (dto.LevelID.HasValue)
            {
                entity.LevelID = dto.LevelID.Value > 0 ? dto.LevelID.Value : null;
            }
            if (dto.PhotoPath != null)
            {
                entity.PhotoPath = dto.PhotoPath;
            }
            if (dto.GoogleCalendarId != null)
            {
                entity.GoogleCalendarId = dto.GoogleCalendarId;
            }
            entity.UserId = dto.UserId;
            entity.DateOfLeaving = dto.DateOfLeaving;
            entity.IsActive = dto.IsActive;

            _context.Tbl_Employee.Update(entity);
            await _context.SaveChangesAsync();

            // Secure Identity password update if requested
            if (identityUser != null && !string.IsNullOrWhiteSpace(passwordToSet))
            {
                if (await _userManager.HasPasswordAsync(identityUser))
                {
                    var resetToken = await _userManager.GeneratePasswordResetTokenAsync(identityUser);
                    var resetResult = await _userManager.ResetPasswordAsync(identityUser, resetToken, passwordToSet);
                    if (!resetResult.Succeeded)
                    {
                        var errorMsg = resetResult.Errors.FirstOrDefault()?.Description ?? "Failed to update password.";
                        throw new InvalidOperationException(errorMsg);
                    }
                }
                else
                {
                    var addResult = await _userManager.AddPasswordAsync(identityUser, passwordToSet);
                    if (!addResult.Succeeded)
                    {
                        var errorMsg = addResult.Errors.FirstOrDefault()?.Description ?? "Failed to set password.";
                        throw new InvalidOperationException(errorMsg);
                    }
                }

                _logger.LogInformation("Password successfully updated for Employee ID {Id}, User {UserName}", id, identityUser.UserName);
            }

            return true;
        }

        public async Task<bool> DeleteAsync(int id)
        {
            _logger.LogInformation("Soft-deleting employee with ID: {Id}", id);

            var entity = await _context.Tbl_Employee
                .FirstOrDefaultAsync(e => e.ID == id && !e.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.IsActive = false;

            _context.Tbl_Employee.Update(entity);
            await _context.SaveChangesAsync();

            return true;
        }

        private async Task ValidateReportingRelationshipAsync(int? employeeId, int? designationId, int? reportingTo)
        {
            if (designationId.HasValue && designationId.Value > 0)
            {
                var desig = await _context.Designations.FirstOrDefaultAsync(d => d.ID == designationId.Value);
                string dName = desig?.DesignationName?.Trim().ToLower() ?? "";

                // Director requires no reporting manager
                if (dName.Contains("director"))
                {
                    if (reportingTo.HasValue && reportingTo.Value > 0)
                    {
                        throw new InvalidOperationException("A Director cannot report to another employee.");
                    }
                    return;
                }

                // BDE User must report to an active Director
                if (dName.Contains("bde"))
                {
                    if (!reportingTo.HasValue || reportingTo.Value <= 0)
                    {
                        throw new InvalidOperationException("A BDE User must report to an active Director.");
                    }
                }

                // Sales Coordinator must report to an active BDE User
                if (dName.Contains("sales coordinator") || dName.Contains("coordinator"))
                {
                    if (!reportingTo.HasValue || reportingTo.Value <= 0)
                    {
                        throw new InvalidOperationException("A Sales Coordinator must report to an active BDE User.");
                    }
                }
            }

            if (!reportingTo.HasValue || reportingTo.Value <= 0)
            {
                return;
            }

            // 1. Employee cannot report to themselves
            if (employeeId.HasValue && employeeId.Value == reportingTo.Value)
            {
                throw new InvalidOperationException("An employee cannot report to themselves.");
            }

            // 2. Reporting manager must exist and be active
            var manager = await _context.Tbl_Employee
                .Include(m => m.Designation)
                .FirstOrDefaultAsync(e => e.ID == reportingTo.Value && !e.IsDeleted);

            if (manager == null || !manager.IsActive)
            {
                throw new InvalidOperationException("The selected reporting manager does not exist or is inactive.");
            }

            // 3. Designation-specific hierarchy checks on manager
            if (designationId.HasValue && designationId.Value > 0)
            {
                var desig = await _context.Designations.FirstOrDefaultAsync(d => d.ID == designationId.Value);
                string dName = desig?.DesignationName?.Trim().ToLower() ?? "";
                string mDesigName = manager.Designation?.DesignationName?.Trim().ToLower() ?? "";

                if (dName.Contains("bde") && !mDesigName.Contains("director"))
                {
                    throw new InvalidOperationException("A BDE User must report to an active Director.");
                }

                if ((dName.Contains("sales coordinator") || dName.Contains("coordinator")) && !mDesigName.Contains("bde"))
                {
                    throw new InvalidOperationException("A Sales Coordinator must report to an active BDE User.");
                }
            }

            // 4. Prevent circular reporting relationships
            if (employeeId.HasValue)
            {
                int currentManagerId = reportingTo.Value;
                var visited = new HashSet<int> { employeeId.Value };

                while (currentManagerId > 0)
                {
                    if (visited.Contains(currentManagerId))
                    {
                        throw new InvalidOperationException("Circular reporting relationship detected.");
                    }
                    visited.Add(currentManagerId);

                    var nextManager = await _context.Tbl_Employee
                        .Where(e => e.ID == currentManagerId && !e.IsDeleted)
                        .Select(e => e.ReportingTo)
                        .FirstOrDefaultAsync();

                    if (!nextManager.HasValue) break;
                    currentManagerId = nextManager.Value;
                }
            }
        }

        private static EmployeeDto MapToDto(EmployeeEntity e)
        {
            return new EmployeeDto
            {
                ID = e.ID,
                EmployeeCode = e.EmployeeCode,
                FirstName = e.FirstName,
                MiddleName = e.MiddleName,
                LastName = e.LastName,
                DateOfBirth = e.DateOfBirth,
                Gender = e.Gender,
                MobileNumber = !string.IsNullOrWhiteSpace(e.MobileNumber) && e.MobileNumber.Trim() != "0000000000"
                    ? e.MobileNumber.Trim()
                    : e.Addresses
                        .Select(a => !string.IsNullOrWhiteSpace(a.MobileNo) ? a.MobileNo.Trim() : a.AltMobileNo?.Trim())
                        .FirstOrDefault(m => !string.IsNullOrWhiteSpace(m) && m != "0000000000") ?? string.Empty,
                EmailAddress = e.EmailAddress,
                PresentAddress = e.PresentAddress,
                DateOfJoining = e.DateOfJoining,
                WorkLocationID = e.WorkLocationID,
                WorkLocationName = e.WorkLocation?.LocationName,
                DepartmentID = e.DepartmentID,
                DepartmentName = e.Department?.DepartmentName,
                DesignationID = e.DesignationID,
                DesignationName = e.Designation?.DesignationName,
                ReportingTo = e.ReportingTo,
                ReportingToName = e.ReportingToManager != null
                    ? $"{e.ReportingToManager.FirstName} {e.ReportingToManager.LastName}".Trim()
                    : null,
                LevelID = e.LevelID,
                LevelName = e.Level?.LevelName,
                PhotoPath = e.PhotoPath,
                GoogleCalendarId = e.GoogleCalendarId,
                UserId = e.UserId,
                DateOfLeaving = e.DateOfLeaving,
                IsActive = e.IsActive,
                IsDeleted = e.IsDeleted
            };
        }
    }
}

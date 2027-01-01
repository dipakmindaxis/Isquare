using CompanyPlatform.Core.Data;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.SalaryStructure;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using SalaryStructureModel = CompanyPlatform.Core.Models.CRM.SalaryStructure;

namespace PayrollManagementAPI.Services.SalaryStructure
{
    public class SalaryStructureService : ISalaryStructureService
    {
        private readonly ApplicationDBContext _context;

        public SalaryStructureService(ApplicationDBContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<SalaryStructureSummaryDto>> GetAllAsync()
        {
            var rows = await _context.Tbl_SalaryStructures
                .AsNoTracking()
                .Include(s => s.Employee)
                    .ThenInclude(e => e.Department)
                .Include(s => s.SalaryComponent)
                .Where(s => !s.IsDeleted)
                .ToListAsync();

            var grouped = rows
                .GroupBy(s => s.EmployeeID)
                .Select(g =>
                {
                    var latestDate = g.Max(x => x.EffectiveDate ?? DateTime.MinValue);
                    var latestRows = g.Where(x => (x.EffectiveDate ?? DateTime.MinValue) == latestDate).ToList();
                    var first = latestRows.First();
                    var gross = latestRows.Max(x => x.GrossSalary);
                    var totalEarnings = latestRows
                        .Where(x => !string.Equals(x.SalaryComponent?.ComponentType, "Deduction", StringComparison.OrdinalIgnoreCase))
                        .Sum(x => x.Amount);
                    var totalSalary = Math.Max(gross, totalEarnings);

                    return new SalaryStructureSummaryDto
                    {
                        EmployeeID = g.Key,
                        EmployeeName = FormatName(first.Employee),
                        EmployeeCode = first.Employee?.EmployeeCode ?? string.Empty,
                        DepartmentName = first.Employee?.Department?.DepartmentName ?? "-",
                        EffectiveDate = latestDate == DateTime.MinValue ? DateTime.Today : latestDate,
                        GrossSalary = gross,
                        TotalSalary = totalSalary,
                        Status = first.Status,
                        ComponentCount = latestRows.Count
                    };
                })
                .OrderBy(s => s.EmployeeName)
                .ToList();

            return grouped;
        }

        public async Task<SalaryStructureDashboardStatsDto> GetDashboardStatsAsync()
        {
            var summaries = (await GetAllAsync()).ToList();
            var active = summaries.Where(s => string.Equals(s.Status, "Active", StringComparison.OrdinalIgnoreCase)).ToList();

            return new SalaryStructureDashboardStatsDto
            {
                TotalStructures = summaries.Count,
                ActiveStructures = active.Count,
                InactiveStructures = summaries.Count - active.Count,
                TotalGrossPayroll = active.Sum(s => s.GrossSalary)
            };
        }

        public async Task<SalaryStructureDetailDto?> GetByEmployeeAsync(int employeeId, DateTime? effectiveDate = null)
        {
            var rows = await _context.Tbl_SalaryStructures
                .AsNoTracking()
                .Include(s => s.Employee)
                    .ThenInclude(e => e.Department)
                .Include(s => s.SalaryComponent)
                .Where(s => !s.IsDeleted && s.EmployeeID == employeeId)
                .ToListAsync();

            if (rows.Count == 0)
                return null;

            var revisions = rows
                .GroupBy(r => (r.EffectiveDate ?? DateTime.MinValue).Date)
                .OrderByDescending(g => g.Key)
                .Select(g =>
                {
                    var gross = g.Max(x => x.GrossSalary);
                    var totalEarnings = g
                        .Where(x => !string.Equals(x.SalaryComponent?.ComponentType, "Deduction", StringComparison.OrdinalIgnoreCase))
                        .Sum(x => x.Amount);
                    return new SalaryStructureRevisionDto
                    {
                        EffectiveDate = g.Key,
                        GrossSalary = gross,
                        TotalSalary = Math.Max(gross, totalEarnings),
                        Status = g.First().Status
                    };
                })
                .ToList();

            var targetDate = effectiveDate?.Date ?? revisions.First().EffectiveDate;
            var activeRows = rows
                .Where(r => (r.EffectiveDate ?? DateTime.MinValue).Date == targetDate)
                .ToList();

            if (activeRows.Count == 0)
                activeRows = rows.Where(r => (r.EffectiveDate ?? DateTime.MinValue).Date == revisions.First().EffectiveDate).ToList();

            var settings = await _context.SalarySettingPercentages
                .AsNoTracking()
                .Where(s => !s.IsDeleted && s.IsActive)
                .ToListAsync();

            var first = activeRows.First();
            var grossVal = activeRows.Max(x => x.GrossSalary);
            var totalEarningsVal = activeRows
                .Where(x => !string.Equals(x.SalaryComponent?.ComponentType, "Deduction", StringComparison.OrdinalIgnoreCase))
                .Sum(x => x.Amount);

            var components = activeRows.Select(r =>
            {
                var setting = settings.FirstOrDefault(st => st.ComponentId == r.SalaryComponentID);
                return new SalaryStructureComponentDto
                {
                    SalaryComponentID = r.SalaryComponentID,
                    ComponentName = r.SalaryComponent?.ComponentName ?? $"Component #{r.SalaryComponentID}",
                    ComponentType = r.SalaryComponent?.ComponentType ?? "Earning",
                    Amount = r.Amount,
                    CalculationBase = setting?.CalculationBase ?? "Manual",
                    Percentage = setting?.Percentage ?? 0,
                    IsManual = setting == null
                };
            }).ToList();

            return new SalaryStructureDetailDto
            {
                EmployeeID = employeeId,
                EmployeeName = FormatName(first.Employee),
                EmployeeCode = first.Employee?.EmployeeCode ?? string.Empty,
                DepartmentName = first.Employee?.Department?.DepartmentName ?? "-",
                EffectiveDate = targetDate,
                GrossSalary = grossVal,
                TotalSalary = Math.Max(grossVal, totalEarningsVal),
                Status = first.Status,
                ComponentCount = components.Count,
                Components = components,
                Revisions = revisions
            };
        }

        public async Task<SalaryStructureDetailDto> SaveAsync(SaveSalaryStructureDto dto, bool isRevision)
        {
            var emp = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.ID == dto.EmployeeID && !e.IsDeleted && e.IsActive);

            if (emp == null)
                throw new KeyNotFoundException($"Active employee #{dto.EmployeeID} not found.");

            if (dto.Components == null || dto.Components.Count == 0)
                throw new ArgumentException("At least one salary component is required.");

            var effDate = dto.EffectiveDate.Date;
            var normalizedStatus = string.Equals(dto.Status?.Trim(), "Inactive", StringComparison.OrdinalIgnoreCase)
                ? "Inactive"
                : "Active";

            if (isRevision)
            {
                var previousActive = await _context.Tbl_SalaryStructures
                    .Where(s => !s.IsDeleted && s.EmployeeID == dto.EmployeeID && s.EffectiveDate != effDate && s.Status == "Active")
                    .ToListAsync();

                foreach (var row in previousActive)
                {
                    row.Status = "Inactive";
                }
            }

            var existingForDate = await _context.Tbl_SalaryStructures
                .Where(s => !s.IsDeleted && s.EmployeeID == dto.EmployeeID && s.EffectiveDate == effDate)
                .ToListAsync();

            foreach (var row in existingForDate)
            {
                row.IsDeleted = true;
            }

            foreach (var comp in dto.Components)
            {
                _context.Tbl_SalaryStructures.Add(new SalaryStructureModel
                {
                    EmployeeID = dto.EmployeeID,
                    SalaryComponentID = comp.SalaryComponentID,
                    Amount = comp.Amount,
                    GrossSalary = dto.GrossSalary,
                    EffectiveDate = effDate,
                    Status = normalizedStatus,
                    IsDeleted = false
                });
            }

            await _context.SaveChangesAsync();
            return (await GetByEmployeeAsync(dto.EmployeeID, effDate))!;
        }

        public async Task<bool> DeleteByEmployeeAsync(int employeeId)
        {
            var rows = await _context.Tbl_SalaryStructures
                .Where(s => !s.IsDeleted && s.EmployeeID == employeeId)
                .ToListAsync();

            if (rows.Count == 0)
                return false;

            foreach (var r in rows)
            {
                r.IsDeleted = true;
            }

            await _context.SaveChangesAsync();
            return true;
        }

        private static string FormatName(EmployeeModel? emp)
        {
            if (emp == null) return string.Empty;
            return string.Join(" ", new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                .Where(p => !string.IsNullOrWhiteSpace(p) && p != "null"));
        }
    }
}

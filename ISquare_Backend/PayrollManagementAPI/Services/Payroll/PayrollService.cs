using System.Drawing;
using System.Text.Json;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
using OfficeOpenXml;
using OfficeOpenXml.Style;
using PayrollManagementAPI.DTO.Payroll;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using LwfModel = CompanyPlatform.Core.Models.HRMS.LabourWelfareFund;

namespace PayrollManagementAPI.Services.Payroll
{
    public class PayrollService : IPayrollService
    {
        private readonly ApplicationDBContext _context;
        private readonly IPayrollDeductionProvider _deductionProvider;

        public PayrollService(
            ApplicationDBContext context,
            IPayrollDeductionProvider deductionProvider)
        {
            _context = context;
            _deductionProvider = deductionProvider;
        }

        private static string FormatName(EmployeeModel? emp)
        {
            if (emp == null) return "Unknown";
            return string.Join(" ", new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                .Where(s => !string.IsNullOrWhiteSpace(s))).Trim();
        }

        private static void ValidatePeriod(int month, int year)
        {
            if (month < 1 || month > 12)
                throw new ArgumentException("Month must be between 1 and 12.");
            if (year < 2000 || year > 2100)
                throw new ArgumentException("Year must be between 2000 and 2100.");
        }

        private static bool IsLwfApplicableForMonth(LwfModel lwf, int month)
        {
            if (!lwf.IsActive || lwf.IsDeleted) return false;
            var freq = (lwf.DeductionFrequency ?? string.Empty).Trim().ToLowerInvariant();
            if (freq == "monthly") return true;

            var monthsText = (lwf.DeductionMonth ?? string.Empty).ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(monthsText)) return false;

            var monthName = new DateTime(2000, month, 1).ToString("MMMM").ToLowerInvariant();
            var shortName = new DateTime(2000, month, 1).ToString("MMM").ToLowerInvariant();
            return monthsText.Contains(monthName) || monthsText.Contains(shortName) || monthsText.Split(',').Any(m => m.Trim() == month.ToString());
        }

        private async Task<List<EmployeePayrollRowDto>> CalculatePeriodRowsAsync(int month, int year)
        {
            var periodStart = new DateTime(year, month, 1);
            var daysInMonth = DateTime.DaysInMonth(year, month);
            var periodEnd = new DateTime(year, month, daysInMonth);

            var employees = await _context.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.Department)
                .Include(e => e.Designation)
                .Where(e => !e.IsDeleted && e.IsActive)
                .OrderBy(e => e.FirstName)
                .ThenBy(e => e.LastName)
                .ToListAsync();

            var salaryRows = await _context.Tbl_SalaryStructures
                .AsNoTracking()
                .Include(s => s.SalaryComponent)
                .Where(s => !s.IsDeleted && (s.EffectiveDate == null || s.EffectiveDate <= periodEnd))
                .ToListAsync();

            var attendanceRows = await _context.Tbl_Attendance
                .AsNoTracking()
                .Where(a => !a.IsDeleted && a.Date >= periodStart && a.Date <= periodEnd)
                .ToListAsync();

            var approvedLeaves = await _context.Tbl_LeaveRequests
                .AsNoTracking()
                .Where(l => !l.IsDeleted && l.Status == "Approved" && l.FromDate <= periodEnd && l.ToDate >= periodStart)
                .ToListAsync();

            var approvedOds = await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .Where(o => !o.IsDeleted && o.Status == "Approved" && o.FromDate <= periodEnd && o.ToDate >= periodStart)
                .ToListAsync();

            var ptSlabs = await _context.ProfessionalTaxSlabs
                .AsNoTracking()
                .Where(p => !p.IsDeleted)
                .ToListAsync();

            var lwfRules = await _context.Tbl_LabourWelfareFunds
                .AsNoTracking()
                .Where(l => !l.IsDeleted && l.IsActive)
                .ToListAsync();

            var pfDetailsList = await _context.EmployeePFDetails
                .AsNoTracking()
                .Where(p => !p.IsDeleted)
                .ToListAsync();

            var holidaysCount = await _context.Tbl_Holidays
                .AsNoTracking()
                .Where(h => !h.IsDeleted && h.Date >= periodStart && h.Date <= periodEnd)
                .CountAsync();

            var sundaysCount = Enumerable.Range(1, daysInMonth)
                .Count(d => new DateTime(year, month, d).DayOfWeek == DayOfWeek.Sunday);

            var holidayWeekOffBase = Math.Min(daysInMonth, sundaysCount + holidaysCount);
            var activeLwf = lwfRules.FirstOrDefault(r => IsLwfApplicableForMonth(r, month));

            var result = new List<EmployeePayrollRowDto>();

            foreach (var emp in employees)
            {
                var empSalaryRows = salaryRows
                    .Where(s => s.EmployeeID == emp.ID)
                    .ToList();

                if (empSalaryRows.Count == 0)
                {
                    result.Add(new EmployeePayrollRowDto
                    {
                        EmployeeID = emp.ID,
                        EmployeeCode = emp.EmployeeCode,
                        EmployeeName = FormatName(emp),
                        Email = emp.EmailAddress,
                        DepartmentName = emp.Department?.DepartmentName ?? "-",
                        DesignationName = emp.Designation?.DesignationName ?? "-",
                        TotalDaysInMonth = daysInMonth,
                        Status = "Not Assigned"
                    });
                    continue;
                }

                var latestEffective = empSalaryRows.Max(s => s.EffectiveDate ?? DateTime.MinValue);
                var currentRows = empSalaryRows
                    .Where(s => (s.EffectiveDate ?? DateTime.MinValue) == latestEffective)
                    .ToList();

                if (!string.Equals(currentRows.First().Status, "Active", StringComparison.OrdinalIgnoreCase))
                {
                    result.Add(new EmployeePayrollRowDto
                    {
                        EmployeeID = emp.ID,
                        EmployeeCode = emp.EmployeeCode,
                        EmployeeName = FormatName(emp),
                        Email = emp.EmailAddress,
                        DepartmentName = emp.Department?.DepartmentName ?? "-",
                        DesignationName = emp.Designation?.DesignationName ?? "-",
                        TotalDaysInMonth = daysInMonth,
                        Status = "Not Assigned"
                    });
                    continue;
                }

                var grossMonthly = currentRows.Max(s => s.GrossSalary);
                var empAtt = attendanceRows.Where(a => a.EmployeeID == emp.ID).ToList();

                decimal presentDays = empAtt.Count(a => a.Status == AttendanceStatus.Present)
                    + (empAtt.Count(a => a.Status == AttendanceStatus.HalfDay) * 0.5m);
                decimal absentDays = empAtt.Count(a => a.Status == AttendanceStatus.Absent)
                    + (empAtt.Count(a => a.Status == AttendanceStatus.HalfDay) * 0.5m);
                decimal odDays = empAtt.Count(a => a.Status == AttendanceStatus.OutdoorDuty);

                // Count approved leave days overlapping period
                decimal paidLeaveDays = 0;
                foreach (var lv in approvedLeaves.Where(l => l.EmployeeID == emp.ID))
                {
                    var from = lv.FromDate.Date < periodStart ? periodStart : lv.FromDate.Date;
                    var to = lv.ToDate.Date > periodEnd ? periodEnd : lv.ToDate.Date;
                    if (to >= from)
                    {
                        paidLeaveDays += lv.IsHalfDay ? 0.5m : (decimal)(to - from).TotalDays + 1m;
                    }
                }

                if (odDays == 0)
                {
                    foreach (var od in approvedOds.Where(o => o.EmployeeID == emp.ID))
                    {
                        var from = od.FromDate.Date < periodStart ? periodStart : od.FromDate.Date;
                        var to = od.ToDate.Date > periodEnd ? periodEnd : od.ToDate.Date;
                        if (to >= from)
                            odDays += (decimal)(to - from).TotalDays + 1m;
                    }
                }

                decimal payableDays = empAtt.Count == 0 && paidLeaveDays == 0 && odDays == 0
                    ? daysInMonth
                    : Math.Max(0, Math.Min(daysInMonth, daysInMonth - absentDays));
                decimal lopDays = Math.Max(0, daysInMonth - payableDays);
                decimal prorationFactor = daysInMonth > 0 ? payableDays / daysInMonth : 1m;

                var components = new List<PayrollComponentLineDto>();
                decimal totalEarnings = 0;
                decimal structureDeductions = 0;

                foreach (var row in currentRows)
                {
                    var compName = row.SalaryComponent?.ComponentName ?? "Component";
                    var compType = row.SalaryComponent?.ComponentType ?? "Earning";
                    var proratedAmount = Math.Round(row.Amount * prorationFactor, 2);

                    if (string.Equals(compType, "Deduction", StringComparison.OrdinalIgnoreCase))
                    {
                        structureDeductions += proratedAmount;
                        components.Add(new PayrollComponentLineDto
                        {
                            Name = compName,
                            Type = "Deduction",
                            Source = "SalaryStructure",
                            Amount = proratedAmount
                        });
                    }
                    else
                    {
                        totalEarnings += proratedAmount;
                        components.Add(new PayrollComponentLineDto
                        {
                            Name = compName,
                            Type = "Earning",
                            Source = "SalaryStructure",
                            Amount = proratedAmount
                        });
                    }
                }

                if (totalEarnings == 0 && grossMonthly > 0)
                {
                    var proratedGross = Math.Round(grossMonthly * prorationFactor, 2);
                    totalEarnings = proratedGross;
                    components.Add(new PayrollComponentLineDto
                    {
                        Name = "Basic / Gross Salary",
                        Type = "Earning",
                        Source = "SalaryStructure",
                        Amount = proratedGross
                    });
                }

                // Professional Tax (PT)
                var empGender = (emp.Gender ?? "All").Trim().ToLowerInvariant();
                var matchingPt = ptSlabs
                    .Where(p =>
                        (string.Equals(p.Gender, "All", StringComparison.OrdinalIgnoreCase) ||
                         string.Equals(p.Gender, empGender, StringComparison.OrdinalIgnoreCase)) &&
                        totalEarnings >= p.MinGrossSalary &&
                        (p.MaxGrossSalary == null || totalEarnings <= p.MaxGrossSalary))
                    .OrderByDescending(p => p.MinGrossSalary)
                    .FirstOrDefault();

                decimal ptDeduction = matchingPt?.MonthlyTaxAmount ?? 0m;
                if (ptDeduction > 0)
                {
                    components.Add(new PayrollComponentLineDto
                    {
                        Name = "Professional Tax (PT)",
                        Type = "Deduction",
                        Source = "Statutory",
                        Amount = ptDeduction
                    });
                }

                // Labour Welfare Fund (LWF)
                decimal lwfDeduction = activeLwf?.EmployeeContribution ?? 0m;
                if (lwfDeduction > 0)
                {
                    components.Add(new PayrollComponentLineDto
                    {
                        Name = "Labour Welfare Fund (LWF)",
                        Type = "Deduction",
                        Source = "Statutory",
                        Amount = lwfDeduction
                    });
                }

                // Future-safe Advance & Canteen Deduction Hooks
                decimal advanceDeduction = 0m;
                decimal canteenDeduction = 0m;
                try
                {
                    advanceDeduction = Math.Max(0m, await _deductionProvider.GetApprovedAdvanceDeductionsForPeriodAsync(emp.ID, month, year));
                }
                catch { advanceDeduction = 0m; }

                try
                {
                    canteenDeduction = Math.Max(0m, await _deductionProvider.GetCanteenDeductionsForPeriodAsync(emp.ID, month, year));
                }
                catch { canteenDeduction = 0m; }

                if (advanceDeduction > 0)
                {
                    components.Add(new PayrollComponentLineDto
                    {
                        Name = "Advance Deduction",
                        Type = "Deduction",
                        Source = "Advance",
                        Amount = advanceDeduction
                    });
                }

                if (canteenDeduction > 0)
                {
                    components.Add(new PayrollComponentLineDto
                    {
                        Name = "Canteen Deduction",
                        Type = "Deduction",
                        Source = "Canteen",
                        Amount = canteenDeduction
                    });
                }

                // Provident Fund (PF) from tbl_EmployeePFDetails
                var empPf = pfDetailsList.FirstOrDefault(p => p.EmployeeID == emp.ID);
                decimal pfDeduction = 0m;
                if (empPf != null && empPf.PFDeductionPercentage > 0)
                {
                    var basicEarned = components
                        .Where(c => string.Equals(c.Type, "Earning", StringComparison.OrdinalIgnoreCase) &&
                                    c.Name.Contains("basic", StringComparison.OrdinalIgnoreCase))
                        .Sum(c => c.Amount);
                    var pfBase = basicEarned > 0 ? basicEarned : totalEarnings;
                    if (empPf.IsCappedAt15k && pfBase > 15000m)
                        pfBase = 15000m;
                    pfDeduction = Math.Round(pfBase * (empPf.PFDeductionPercentage / 100m), 2);
                    if (pfDeduction > 0)
                    {
                        components.Add(new PayrollComponentLineDto
                        {
                            Name = "Provident Fund (PF)",
                            Type = "Deduction",
                            Source = "Statutory",
                            Amount = pfDeduction
                        });
                    }
                }

                decimal totalDeductions = Math.Round(structureDeductions + pfDeduction + ptDeduction + lwfDeduction + advanceDeduction + canteenDeduction, 2);
                decimal netSalary = Math.Max(0m, Math.Round(totalEarnings - totalDeductions, 2));

                result.Add(new EmployeePayrollRowDto
                {
                    EmployeeID = emp.ID,
                    EmployeeCode = emp.EmployeeCode,
                    EmployeeName = FormatName(emp),
                    Email = emp.EmailAddress,
                    DepartmentName = emp.Department?.DepartmentName ?? "-",
                    DesignationName = emp.Designation?.DesignationName ?? "-",
                    TotalDaysInMonth = daysInMonth,
                    PayableDays = payableDays,
                    PresentDays = presentDays,
                    PaidLeaveDays = paidLeaveDays,
                    HolidayWeekOffDays = holidayWeekOffBase,
                    OutdoorDutyDays = odDays,
                    LopDays = lopDays,
                    GrossSalary = Math.Round(grossMonthly, 2),
                    TotalEarnings = Math.Round(totalEarnings, 2),
                    TotalDeductions = totalDeductions,
                    NetSalary = netSalary,
                    PfDeduction = pfDeduction,
                    PtDeduction = ptDeduction,
                    LwfDeduction = lwfDeduction,
                    AdvanceDeduction = advanceDeduction,
                    CanteenDeduction = canteenDeduction,
                    Status = "Pending",
                    Components = components
                });
            }

            return result;
        }

        public async Task<PayrollOverviewDto> GetOverviewAsync(int month, int year)
        {
            ValidatePeriod(month, year);

            var run = await _context.Tbl_PayrollRuns
                .AsNoTracking()
                .FirstOrDefaultAsync(r => !r.IsDeleted && r.Month == month && r.Year == year);

            if (run != null && run.IsProcessed)
            {
                var saved = await _context.Tbl_MonthlySalaryRecords
                    .AsNoTracking()
                    .Include(r => r.Employee)
                        .ThenInclude(e => e!.Department)
                    .Include(r => r.Employee)
                        .ThenInclude(e => e!.Designation)
                    .Where(r => !r.IsDeleted && r.PayrollRunId == run.Id)
                    .OrderBy(r => r.Employee!.FirstName)
                    .ToListAsync();

                var rows = saved.Select(s =>
                {
                    List<PayrollComponentLineDto> comps = new();
                    if (!string.IsNullOrWhiteSpace(s.ComponentsJson))
                    {
                        try
                        {
                            comps = JsonSerializer.Deserialize<List<PayrollComponentLineDto>>(s.ComponentsJson) ?? new();
                        }
                        catch { comps = new(); }
                    }

                    return new EmployeePayrollRowDto
                    {
                        EmployeeID = s.EmployeeID,
                        EmployeeCode = s.Employee?.EmployeeCode ?? string.Empty,
                        EmployeeName = FormatName(s.Employee),
                        Email = s.Employee?.EmailAddress ?? string.Empty,
                        DepartmentName = s.Employee?.Department?.DepartmentName ?? "-",
                        DesignationName = s.Employee?.Designation?.DesignationName ?? "-",
                        TotalDaysInMonth = s.TotalDaysInMonth,
                        PayableDays = s.PayableDays,
                        PresentDays = s.PresentDays,
                        PaidLeaveDays = s.PaidLeaveDays,
                        HolidayWeekOffDays = s.HolidayWeekOffDays,
                        OutdoorDutyDays = s.OutdoorDutyDays,
                        LopDays = s.LopDays,
                        GrossSalary = s.GrossSalary,
                        TotalEarnings = s.TotalEarnings,
                        TotalDeductions = s.TotalDeductions,
                        NetSalary = s.NetSalary,
                        PfDeduction = s.PfDeduction,
                        PtDeduction = s.PtDeduction,
                        LwfDeduction = s.LwfDeduction,
                        AdvanceDeduction = s.AdvanceDeduction,
                        CanteenDeduction = s.CanteenDeduction,
                        Status = s.Status,
                        Components = comps
                    };
                }).ToList();

                return new PayrollOverviewDto
                {
                    Month = month,
                    Year = year,
                    TotalEmployees = rows.Count,
                    ProcessedCount = rows.Count,
                    PendingCount = 0,
                    TotalGrossSalary = run.TotalGrossSalary,
                    TotalEarnings = run.TotalEarnings,
                    TotalDeductions = run.TotalDeductions,
                    TotalNetSalary = run.TotalNetSalary,
                    IsVerified = run.IsVerified,
                    VerifiedBy = run.VerifiedBy,
                    VerifiedAt = run.VerifiedAt,
                    IsProcessed = true,
                    ProcessedBy = run.ProcessedBy,
                    ProcessedAt = run.ProcessedAt,
                    Employees = rows
                };
            }

            var previewRows = await CalculatePeriodRowsAsync(month, year);
            var eligible = previewRows.Where(r => r.Status != "Not Assigned").ToList();

            return new PayrollOverviewDto
            {
                Month = month,
                Year = year,
                TotalEmployees = previewRows.Count,
                ProcessedCount = 0,
                PendingCount = eligible.Count,
                TotalGrossSalary = eligible.Sum(r => r.GrossSalary),
                TotalEarnings = eligible.Sum(r => r.TotalEarnings),
                TotalDeductions = eligible.Sum(r => r.TotalDeductions),
                TotalNetSalary = eligible.Sum(r => r.NetSalary),
                IsVerified = run?.IsVerified ?? false,
                VerifiedBy = run?.VerifiedBy,
                VerifiedAt = run?.VerifiedAt,
                IsProcessed = false,
                Employees = new List<EmployeePayrollRowDto>()
            };
        }

        public async Task<PayrollVerificationSummaryDto> GetVerificationSummaryAsync(int month, int year)
        {
            ValidatePeriod(month, year);

            var periodStart = new DateTime(year, month, 1);
            var periodEnd = new DateTime(year, month, DateTime.DaysInMonth(year, month));

            var run = await _context.Tbl_PayrollRuns
                .AsNoTracking()
                .FirstOrDefaultAsync(r => !r.IsDeleted && r.Month == month && r.Year == year);

            var pendingLeaves = await _context.Tbl_LeaveRequests
                .AsNoTracking()
                .Include(l => l.Employee)
                .Include(l => l.LeaveType)
                .Where(l => !l.IsDeleted && l.Status == "Pending" && l.FromDate <= periodEnd && l.ToDate >= periodStart)
                .Select(l => new PendingLeaveReviewItemDto
                {
                    LeaveRequestId = l.Id,
                    EmployeeID = l.EmployeeID,
                    EmployeeCode = l.Employee != null ? l.Employee.EmployeeCode : string.Empty,
                    EmployeeName = l.Employee != null ? (l.Employee.FirstName + " " + l.Employee.LastName).Trim() : "Employee",
                    LeaveTypeName = l.LeaveType != null ? l.LeaveType.LeaveTypeName : "Leave",
                    FromDate = l.FromDate,
                    ToDate = l.ToDate,
                    Days = l.Days,
                    Reason = l.Reason
                })
                .ToListAsync();

            var pendingOdCount = await _context.Tbl_OutdoorDuties
                .AsNoTracking()
                .CountAsync(o => !o.IsDeleted && o.Status == "Pending" && o.FromDate <= periodEnd && o.ToDate >= periodStart);

            // Detect incomplete attendance punches (InTime without OutTime)
            var incompleteAtt = await _context.Tbl_Attendance
                .AsNoTracking()
                .Include(a => a.Employee)
                .Where(a => !a.IsDeleted && a.Date >= periodStart && a.Date <= periodEnd && a.InTime != null && a.OutTime == null)
                .Select(a => new AttendanceIssueItemDto
                {
                    EmployeeID = a.EmployeeID,
                    EmployeeCode = a.Employee != null ? a.Employee.EmployeeCode : string.Empty,
                    EmployeeName = a.Employee != null ? (a.Employee.FirstName + " " + a.Employee.LastName).Trim() : "Employee",
                    Issue = $"Missing Out-Time punch on {a.Date:dd MMM yyyy}"
                })
                .ToListAsync();

            var lwfRules = await _context.Tbl_LabourWelfareFunds
                .AsNoTracking()
                .Where(l => !l.IsDeleted && l.IsActive)
                .ToListAsync();

            var pfDetailsList = await _context.EmployeePFDetails
                .AsNoTracking()
                .Where(p => !p.IsDeleted)
                .ToListAsync();

            var lwfWarnings = new List<string>();
            if (lwfRules.Count == 0)
            {
                lwfWarnings.Add("No active Labour Welfare Fund (LWF) rules configured. LWF deduction will be ₹0.");
            }

            var blockers = new List<string>();
            if (pendingLeaves.Count > 0)
                blockers.Add($"{pendingLeaves.Count} pending leave request(s) overlap this payroll period.");
            if (pendingOdCount > 0)
                blockers.Add($"{pendingOdCount} pending Outdoor Duty (OD) request(s) overlap this payroll period.");

            return new PayrollVerificationSummaryDto
            {
                Month = month,
                Year = year,
                IsVerified = run?.IsVerified ?? false,
                VerifiedBy = run?.VerifiedBy,
                VerifiedAt = run?.VerifiedAt,
                Remarks = run?.VerificationRemarks,
                AttendanceIssuesCount = incompleteAtt.Count,
                AttendanceReady = incompleteAtt.Count == 0,
                PendingLeaveCount = pendingLeaves.Count,
                LeaveReady = pendingLeaves.Count == 0,
                PendingOutdoorDutyCount = pendingOdCount,
                AttendanceIssues = incompleteAtt,
                PendingLeaves = pendingLeaves,
                LwfWarnings = lwfWarnings,
                Blockers = blockers
            };
        }

        public async Task<PayrollVerificationSummaryDto> CompleteVerificationAsync(int month, int year, string? remarks, string verifiedBy)
        {
            ValidatePeriod(month, year);

            var summary = await GetVerificationSummaryAsync(month, year);
            if (!summary.AttendanceReady || !summary.LeaveReady || summary.PendingOutdoorDutyCount > 0)
            {
                throw new InvalidOperationException("Resolve all pending attendance, leave, and outdoor duty items before completing verification.");
            }

            var run = await _context.Tbl_PayrollRuns
                .FirstOrDefaultAsync(r => !r.IsDeleted && r.Month == month && r.Year == year);

            if (run == null)
            {
                run = new PayrollRun
                {
                    Month = month,
                    Year = year,
                    CreatedDate = DateTime.UtcNow
                };
                _context.Tbl_PayrollRuns.Add(run);
            }

            run.IsVerified = true;
            run.VerifiedBy = verifiedBy;
            run.VerifiedAt = DateTime.UtcNow;
            run.VerificationRemarks = remarks?.Trim();
            run.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return await GetVerificationSummaryAsync(month, year);
        }

        public async Task<bool> ApproveLeaveAsync(int leaveRequestId, int? approverEmployeeId)
        {
            var leave = await _context.Tbl_LeaveRequests
                .FirstOrDefaultAsync(l => !l.IsDeleted && l.Id == leaveRequestId);
            if (leave == null) return false;

            leave.Status = "Approved";
            leave.ApprovedBy = approverEmployeeId;
            leave.ApprovedDate = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> RejectLeaveAsync(int leaveRequestId, int? approverEmployeeId)
        {
            var leave = await _context.Tbl_LeaveRequests
                .FirstOrDefaultAsync(l => !l.IsDeleted && l.Id == leaveRequestId);
            if (leave == null) return false;

            leave.Status = "Rejected";
            leave.ApprovedBy = approverEmployeeId;
            leave.ApprovedDate = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<PayrollOverviewDto> RunPayrollAsync(int month, int year, string processedBy)
        {
            ValidatePeriod(month, year);

            var run = await _context.Tbl_PayrollRuns
                .FirstOrDefaultAsync(r => !r.IsDeleted && r.Month == month && r.Year == year);

            if (run == null || !run.IsVerified)
                throw new InvalidOperationException("Please complete Pre-Payroll Verification before running payroll.");

            if (run.IsProcessed)
                throw new InvalidOperationException("Payroll has already been processed for this period.");

            var calculatedRows = await CalculatePeriodRowsAsync(month, year);
            var eligibleRows = calculatedRows.Where(r => r.Status != "Not Assigned").ToList();

            if (eligibleRows.Count == 0)
                throw new InvalidOperationException("No employees with active salary structures found for this period.");

            var strategy = _context.Database.CreateExecutionStrategy();
            await strategy.ExecuteAsync(async () =>
            {
                await using var tx = await _context.Database.BeginTransactionAsync();

                foreach (var row in eligibleRows)
                {
                    var record = new MonthlySalaryRecord
                    {
                        PayrollRunId = run.Id,
                        EmployeeID = row.EmployeeID,
                        Month = month,
                        Year = year,
                        TotalDaysInMonth = row.TotalDaysInMonth,
                        PayableDays = row.PayableDays,
                        PresentDays = row.PresentDays,
                        PaidLeaveDays = row.PaidLeaveDays,
                        HolidayWeekOffDays = row.HolidayWeekOffDays,
                        OutdoorDutyDays = row.OutdoorDutyDays,
                        LopDays = row.LopDays,
                        GrossSalary = row.GrossSalary,
                        TotalEarnings = row.TotalEarnings,
                        TotalDeductions = row.TotalDeductions,
                        NetSalary = row.NetSalary,
                        PfDeduction = row.PfDeduction,
                        PtDeduction = row.PtDeduction,
                        LwfDeduction = row.LwfDeduction,
                        AdvanceDeduction = row.AdvanceDeduction,
                        CanteenDeduction = row.CanteenDeduction,
                        ComponentsJson = JsonSerializer.Serialize(row.Components),
                        Status = "Processed",
                        CreatedDate = DateTime.UtcNow
                    };
                    _context.Tbl_MonthlySalaryRecords.Add(record);
                }

                run.IsProcessed = true;
                run.ProcessedBy = processedBy;
                run.ProcessedAt = DateTime.UtcNow;
                run.TotalEmployees = eligibleRows.Count;
                run.TotalGrossSalary = eligibleRows.Sum(r => r.GrossSalary);
                run.TotalEarnings = eligibleRows.Sum(r => r.TotalEarnings);
                run.TotalDeductions = eligibleRows.Sum(r => r.TotalDeductions);
                run.TotalNetSalary = eligibleRows.Sum(r => r.NetSalary);
                run.UpdatedDate = DateTime.UtcNow;

                await _context.SaveChangesAsync();
                await tx.CommitAsync();
            });

            // Trigger future-safe finalization hooks for Advance/Canteen modules
            foreach (var row in eligibleRows)
            {
                try
                {
                    await _deductionProvider.OnPayrollFinalizedAsync(
                        row.EmployeeID, month, year, row.AdvanceDeduction, row.CanteenDeduction);
                }
                catch { /* never fail finalized payroll on external hook */ }
            }

            return await GetOverviewAsync(month, year);
        }

        public async Task<List<PayrollRunHistoryDto>> GetHistoryAsync()
        {
            return await _context.Tbl_PayrollRuns
                .AsNoTracking()
                .Where(r => !r.IsDeleted)
                .OrderByDescending(r => r.Year)
                .ThenByDescending(r => r.Month)
                .Select(r => new PayrollRunHistoryDto
                {
                    Id = r.Id,
                    Month = r.Month,
                    Year = r.Year,
                    IsVerified = r.IsVerified,
                    IsProcessed = r.IsProcessed,
                    TotalEmployees = r.TotalEmployees,
                    TotalGrossSalary = r.TotalGrossSalary,
                    TotalNetSalary = r.TotalNetSalary,
                    ProcessedBy = r.ProcessedBy,
                    ProcessedAt = r.ProcessedAt
                })
                .ToListAsync();
        }

        public async Task<(byte[] Content, string FileName)> ExportExcelCsvAsync(int month, int year)
        {
            var overview = await GetOverviewAsync(month, year);
            var company = await _context.CompanyProfiles
                .AsNoTracking()
                .Where(c => !c.IsDeleted && c.IsActive)
                .OrderByDescending(c => c.IsDefault)
                .FirstOrDefaultAsync();

            var companyName = company?.CompanyName ?? "iSQUARE Safety Equipments Pvt. Ltd.";
            var daysInMonth = DateTime.DaysInMonth(year, month);
            var periodStart = new DateTime(year, month, 1);
            var periodEnd = new DateTime(year, month, daysInMonth);
            var monthTitle = periodStart.ToString("MMMM yyyy");
            var runDateStr = (overview.ProcessedAt ?? DateTime.Now).ToString("dd-MM-yyyy");

            var earningNames = overview.Employees
                .SelectMany(e => e.Components)
                .Where(c => string.Equals(c.Type, "Earning", StringComparison.OrdinalIgnoreCase))
                .Select(c => c.Name)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var deductionNames = overview.Employees
                .SelectMany(e => e.Components)
                .Where(c => string.Equals(c.Type, "Deduction", StringComparison.OrdinalIgnoreCase))
                .Select(c => c.Name)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            using var package = new ExcelPackage();
            var ws = package.Workbook.Worksheets.Add("Payroll Processing");
            ws.View.ShowGridLines = true;

            int empCols = 4; // Code, Name, Dept, Desig
            int attCols = 5; // P, A, L, WO, H
            int dayCols = 2; // Payable, LOP
            int earnCols = 1 + earningNames.Count + 1; // Gross + Earnings + Total Earnings
            int dedCols = deductionNames.Count + 3; // Deductions + Total Deductions + Net Salary + Status
            int totalCols = 1 + empCols + attCols + dayCols + earnCols + dedCols;

            var navy = Color.FromArgb(21, 62, 99);
            var orange = Color.FromArgb(255, 121, 0);
            var borderColor = Color.FromArgb(203, 213, 225);

            var sundaysInMonth = Enumerable.Range(1, daysInMonth)
                .Count(d => new DateTime(year, month, d).DayOfWeek == DayOfWeek.Sunday);
            var holidaysInMonth = await _context.Tbl_Holidays
                .AsNoTracking()
                .Where(h => !h.IsDeleted && h.Date >= periodStart && h.Date <= periodEnd)
                .CountAsync();

            // Top Banner (Rows 1-2)
            ws.Row(1).Height = 26;
            ws.Row(2).Height = 22;
            ws.Cells[1, 1, 1, 4].Merge = true;
            ws.Cells[1, 1].Value = "iSQUARE Safety Equipments Pvt. Ltd.";
            ws.Cells[1, 1].Style.Font.Bold = true;
            ws.Cells[1, 1].Style.Font.Size = 13;
            ws.Cells[1, 1].Style.Font.Color.SetColor(navy);
            ws.Cells[1, 1].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
            ws.Cells[1, 1].Style.VerticalAlignment = ExcelVerticalAlignment.Bottom;

            ws.Cells[2, 1, 2, 4].Merge = true;
            ws.Cells[2, 1].Value = "HRMS & Payroll";
            ws.Cells[2, 1].Style.Font.Bold = true;
            ws.Cells[2, 1].Style.Font.Size = 10;
            ws.Cells[2, 1].Style.Font.Color.SetColor(orange);
            ws.Cells[2, 1].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
            ws.Cells[2, 1].Style.VerticalAlignment = ExcelVerticalAlignment.Top;
            ws.Cells[2, 1, 2, 4].Style.Border.Bottom.Style = ExcelBorderStyle.Thin;
            ws.Cells[2, 1, 2, 4].Style.Border.Bottom.Color.SetColor(borderColor);

            ws.Cells[1, 5, 1, totalCols].Merge = true;
            ws.Cells[1, 5].Value = companyName;
            ws.Cells[1, 5].Style.Font.Bold = true;
            ws.Cells[1, 5].Style.Font.Size = 15;
            ws.Cells[1, 5].Style.Font.Color.SetColor(Color.White);
            ws.Cells[1, 5].Style.Fill.PatternType = ExcelFillStyle.Solid;
            ws.Cells[1, 5].Style.Fill.BackgroundColor.SetColor(navy);
            ws.Cells[1, 5].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
            ws.Cells[1, 5].Style.VerticalAlignment = ExcelVerticalAlignment.Bottom;

            ws.Cells[2, 5, 2, totalCols].Merge = true;
            ws.Cells[2, 5].Value = "Payroll Processing Report (Salary Statement)";
            ws.Cells[2, 5].Style.Font.Bold = true;
            ws.Cells[2, 5].Style.Font.Size = 11;
            ws.Cells[2, 5].Style.Font.Color.SetColor(Color.FromArgb(255, 214, 170));
            ws.Cells[2, 5].Style.Fill.PatternType = ExcelFillStyle.Solid;
            ws.Cells[2, 5].Style.Fill.BackgroundColor.SetColor(navy);
            ws.Cells[2, 5].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
            ws.Cells[2, 5].Style.VerticalAlignment = ExcelVerticalAlignment.Top;

            // Metadata Block (Rows 4-5)
            ws.Row(4).Height = 22;
            ws.Row(5).Height = 22;
            ws.Cells[4, 1].Value = "Payroll Month :";
            ws.Cells[4, 2, 4, 4].Merge = true;
            ws.Cells[4, 2].Value = monthTitle;
            ws.Cells[4, 2].Style.Font.Bold = true;

            ws.Cells[5, 1].Value = "Payroll Period :";
            ws.Cells[5, 2, 5, 4].Merge = true;
            ws.Cells[5, 2].Value = $"{periodStart:dd MMM yyyy} to {periodEnd:dd MMM yyyy}";
            ws.Cells[5, 2].Style.Font.Bold = true;

            ws.Cells[4, 5, 4, 6].Merge = true;
            ws.Cells[4, 5].Value = "Payroll Run Date :";
            ws.Cells[4, 7, 4, 9].Merge = true;
            ws.Cells[4, 7].Value = runDateStr;
            ws.Cells[4, 7].Style.Font.Bold = true;

            ws.Cells[5, 5, 5, 6].Merge = true;
            ws.Cells[5, 5].Value = "Payroll Status :";
            ws.Cells[5, 7, 5, 9].Merge = true;
            ws.Cells[5, 7].Value = overview.IsProcessed ? "✓ Processed" : "Pending";
            ws.Cells[5, 7].Style.Font.Bold = true;
            ws.Cells[5, 7].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
            ws.Cells[5, 7].Style.Fill.PatternType = ExcelFillStyle.Solid;
            ws.Cells[5, 7].Style.Fill.BackgroundColor.SetColor(
                overview.IsProcessed ? Color.FromArgb(220, 252, 231) : Color.FromArgb(254, 243, 199));
            ws.Cells[5, 7].Style.Font.Color.SetColor(
                overview.IsProcessed ? Color.FromArgb(21, 128, 61) : Color.FromArgb(180, 83, 9));

            // Right KPI Mini-Cards in Rows 4-5 (Total Employees, Processed, Pending)
            void AddHeaderStatCard(int startCol, string label, int value, Color bg, Color fg)
            {
                ws.Cells[4, startCol, 4, startCol + 1].Merge = true;
                ws.Cells[4, startCol].Value = label;
                ws.Cells[4, startCol].Style.Font.Bold = true;
                ws.Cells[4, startCol].Style.Font.Color.SetColor(fg);
                ws.Cells[4, startCol].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                ws.Cells[4, startCol].Style.Fill.PatternType = ExcelFillStyle.Solid;
                ws.Cells[4, startCol].Style.Fill.BackgroundColor.SetColor(bg);

                ws.Cells[5, startCol, 5, startCol + 1].Merge = true;
                ws.Cells[5, startCol].Value = value;
                ws.Cells[5, startCol].Style.Font.Bold = true;
                ws.Cells[5, startCol].Style.Font.Size = 12;
                ws.Cells[5, startCol].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                ws.Cells[5, startCol].Style.Fill.PatternType = ExcelFillStyle.Solid;
                ws.Cells[5, startCol].Style.Fill.BackgroundColor.SetColor(bg);
            }

            if (totalCols >= 17)
            {
                AddHeaderStatCard(totalCols - 5, "Total Employees", overview.TotalEmployees, Color.FromArgb(239, 246, 255), navy);
                AddHeaderStatCard(totalCols - 3, "Processed", overview.ProcessedCount, Color.FromArgb(236, 253, 245), Color.FromArgb(21, 128, 61));
                AddHeaderStatCard(totalCols - 1, "Pending", overview.PendingCount, Color.FromArgb(255, 247, 237), orange);
            }
            else
            {
                AddHeaderStatCard(totalCols - 1, "Total Employees", overview.Employees.Count, Color.FromArgb(232, 240, 254), navy);
            }

            // 2-Row Grouped Table Headers (Rows 7 & 8)
            int groupRow = 7;
            int headerRow = 8;
            ws.Row(groupRow).Height = 22;
            ws.Row(headerRow).Height = 26;

            ws.Cells[groupRow, 1, headerRow, 1].Merge = true;
            ws.Cells[groupRow, 1].Value = "Sr. No.";
            ws.Cells[groupRow, 1].Style.Fill.PatternType = ExcelFillStyle.Solid;
            ws.Cells[groupRow, 1].Style.Fill.BackgroundColor.SetColor(Color.FromArgb(207, 226, 243));

            void StyleGroup(int startCol, int count, string title, Color bg)
            {
                ws.Cells[groupRow, startCol, groupRow, startCol + count - 1].Merge = true;
                ws.Cells[groupRow, startCol].Value = title;
                ws.Cells[groupRow, startCol].Style.Fill.PatternType = ExcelFillStyle.Solid;
                ws.Cells[groupRow, startCol].Style.Fill.BackgroundColor.SetColor(bg);
            }

            int gCol = 2;
            StyleGroup(gCol, empCols, "Employee Details", Color.FromArgb(207, 226, 243)); gCol += empCols;
            StyleGroup(gCol, attCols, "Attendance Summary", Color.FromArgb(217, 232, 251)); gCol += attCols;
            StyleGroup(gCol, dayCols, "Days", Color.FromArgb(234, 220, 248)); gCol += dayCols;
            StyleGroup(gCol, earnCols, "Monthly Salary Structure & Earnings", Color.FromArgb(255, 242, 204)); gCol += earnCols;
            StyleGroup(gCol, dedCols, "Deductions & Net Salary", Color.FromArgb(252, 228, 214));

            int col = 2;
            var subHeaders = new List<string>
            {
                "Employee ID", "Employee Name", "Department", "Designation",
                "P", "A", "L", "WO", "H",
                "Payable Days", "LOP Days",
                "Total Monthly Salary (₹)"
            };
            foreach (var en in earningNames) subHeaders.Add($"{en} (₹)");
            subHeaders.Add("Total Earnings (₹)");
            foreach (var dn in deductionNames) subHeaders.Add($"{dn} (₹)");
            subHeaders.Add("Total Deductions (₹)");
            subHeaders.Add("Net Salary (₹)");
            subHeaders.Add("Status");

            foreach (var sh in subHeaders)
            {
                ws.Cells[headerRow, col].Value = sh;
                ws.Cells[headerRow, col].Style.Fill.PatternType = ExcelFillStyle.Solid;
                ws.Cells[headerRow, col].Style.Fill.BackgroundColor.SetColor(Color.FromArgb(241, 245, 249));
                col++;
            }

            using (var allHdr = ws.Cells[groupRow, 1, headerRow, totalCols])
            {
                allHdr.Style.Font.Bold = true;
                allHdr.Style.Font.Color.SetColor(navy);
                allHdr.Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                allHdr.Style.VerticalAlignment = ExcelVerticalAlignment.Center;
                allHdr.Style.WrapText = true;
                allHdr.Style.Border.Top.Style = ExcelBorderStyle.Thin;
                allHdr.Style.Border.Bottom.Style = ExcelBorderStyle.Thin;
                allHdr.Style.Border.Left.Style = ExcelBorderStyle.Thin;
                allHdr.Style.Border.Right.Style = ExcelBorderStyle.Thin;
                allHdr.Style.Border.Top.Color.SetColor(borderColor);
                allHdr.Style.Border.Bottom.Color.SetColor(borderColor);
                allHdr.Style.Border.Left.Color.SetColor(borderColor);
                allHdr.Style.Border.Right.Color.SetColor(borderColor);
            }

            // Data Rows
            int rowIdx = headerRow + 1;
            int sr = 1;
            foreach (var emp in overview.Employees)
            {
                int c = 1;
                ws.Cells[rowIdx, c++].Value = sr++;
                ws.Cells[rowIdx, c++].Value = emp.EmployeeCode;
                ws.Cells[rowIdx, c++].Value = emp.EmployeeName;
                ws.Cells[rowIdx, c++].Value = emp.DepartmentName;
                ws.Cells[rowIdx, c++].Value = emp.DesignationName;
                ws.Cells[rowIdx, c++].Value = emp.PresentDays;
                ws.Cells[rowIdx, c++].Value = emp.LopDays;
                ws.Cells[rowIdx, c++].Value = emp.PaidLeaveDays;
                ws.Cells[rowIdx, c++].Value = sundaysInMonth;
                ws.Cells[rowIdx, c++].Value = holidaysInMonth;
                ws.Cells[rowIdx, c++].Value = emp.PayableDays;
                ws.Cells[rowIdx, c++].Value = emp.LopDays;
                ws.Cells[rowIdx, c++].Value = emp.GrossSalary;

                foreach (var en in earningNames)
                {
                    ws.Cells[rowIdx, c++].Value = emp.Components
                        .Where(x => string.Equals(x.Type, "Earning", StringComparison.OrdinalIgnoreCase) &&
                                    string.Equals(x.Name, en, StringComparison.OrdinalIgnoreCase))
                        .Sum(x => x.Amount);
                }
                ws.Cells[rowIdx, c++].Value = emp.TotalEarnings;

                foreach (var dn in deductionNames)
                {
                    ws.Cells[rowIdx, c++].Value = emp.Components
                        .Where(x => string.Equals(x.Type, "Deduction", StringComparison.OrdinalIgnoreCase) &&
                                    string.Equals(x.Name, dn, StringComparison.OrdinalIgnoreCase))
                        .Sum(x => x.Amount);
                }
                ws.Cells[rowIdx, c++].Value = emp.TotalDeductions;
                ws.Cells[rowIdx, c++].Value = emp.NetSalary;
                ws.Cells[rowIdx, c].Value = emp.Status;

                ws.Cells[rowIdx, 1].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                ws.Cells[rowIdx, 6, rowIdx, 12].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                ws.Cells[rowIdx, 11, rowIdx, 12].Style.Numberformat.Format = "0.00";
                ws.Cells[rowIdx, 13, rowIdx, totalCols - 1].Style.Numberformat.Format = "₹ #,##0.00";
                ws.Cells[rowIdx, totalCols - 1].Style.Font.Bold = true;
                ws.Cells[rowIdx, totalCols].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                using (var rowRng = ws.Cells[rowIdx, 1, rowIdx, totalCols])
                {
                    rowRng.Style.Border.Top.Style = ExcelBorderStyle.Thin;
                    rowRng.Style.Border.Bottom.Style = ExcelBorderStyle.Thin;
                    rowRng.Style.Border.Left.Style = ExcelBorderStyle.Thin;
                    rowRng.Style.Border.Right.Style = ExcelBorderStyle.Thin;
                    rowRng.Style.Border.Top.Color.SetColor(borderColor);
                    rowRng.Style.Border.Bottom.Color.SetColor(borderColor);
                    rowRng.Style.Border.Left.Color.SetColor(borderColor);
                    rowRng.Style.Border.Right.Color.SetColor(borderColor);
                }
                rowIdx++;
            }

            // Grand Total Row
            int totalRow = rowIdx;
            ws.Row(totalRow).Height = 22;
            ws.Cells[totalRow, 1, totalRow, 5].Merge = true;
            ws.Cells[totalRow, 1].Value = "Grand Total";
            ws.Cells[totalRow, 1].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;

            ws.Cells[totalRow, 6].Value = overview.Employees.Sum(e => e.PresentDays);
            ws.Cells[totalRow, 7].Value = overview.Employees.Sum(e => e.LopDays);
            ws.Cells[totalRow, 8].Value = overview.Employees.Sum(e => e.PaidLeaveDays);
            ws.Cells[totalRow, 9].Value = overview.Employees.Count * sundaysInMonth;
            ws.Cells[totalRow, 10].Value = overview.Employees.Count * holidaysInMonth;
            ws.Cells[totalRow, 11].Value = overview.Employees.Sum(e => e.PayableDays);
            ws.Cells[totalRow, 12].Value = overview.Employees.Sum(e => e.LopDays);
            ws.Cells[totalRow, 13].Value = overview.Employees.Sum(e => e.GrossSalary);

            int dynCol = 14;
            foreach (var en in earningNames)
            {
                ws.Cells[totalRow, dynCol++].Value = overview.Employees
                    .SelectMany(e => e.Components)
                    .Where(x => string.Equals(x.Type, "Earning", StringComparison.OrdinalIgnoreCase) &&
                                string.Equals(x.Name, en, StringComparison.OrdinalIgnoreCase))
                    .Sum(x => x.Amount);
            }
            ws.Cells[totalRow, dynCol++].Value = overview.Employees.Sum(e => e.TotalEarnings);

            foreach (var dn in deductionNames)
            {
                ws.Cells[totalRow, dynCol++].Value = overview.Employees
                    .SelectMany(e => e.Components)
                    .Where(x => string.Equals(x.Type, "Deduction", StringComparison.OrdinalIgnoreCase) &&
                                string.Equals(x.Name, dn, StringComparison.OrdinalIgnoreCase))
                    .Sum(x => x.Amount);
            }
            ws.Cells[totalRow, dynCol++].Value = overview.Employees.Sum(e => e.TotalDeductions);
            ws.Cells[totalRow, dynCol].Value = overview.Employees.Sum(e => e.NetSalary);

            using (var totRange = ws.Cells[totalRow, 1, totalRow, totalCols])
            {
                totRange.Style.Font.Bold = true;
                totRange.Style.Font.Color.SetColor(Color.White);
                totRange.Style.Fill.PatternType = ExcelFillStyle.Solid;
                totRange.Style.Fill.BackgroundColor.SetColor(navy);
                totRange.Style.VerticalAlignment = ExcelVerticalAlignment.Center;
                ws.Cells[totalRow, 6, totalRow, 12].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                ws.Cells[totalRow, 11, totalRow, 12].Style.Numberformat.Format = "0.00";
                ws.Cells[totalRow, 13, totalRow, totalCols - 1].Style.Numberformat.Format = "₹ #,##0.00";
            }

            // Summary & Remarks Boxes
            int sumStart = totalRow + 2;
            ws.Cells[sumStart, 1, sumStart, 4].Merge = true;
            ws.Cells[sumStart, 1].Value = "Summary";
            ws.Cells[sumStart, 1].Style.Font.Bold = true;
            ws.Cells[sumStart, 1].Style.Font.Color.SetColor(navy);
            ws.Cells[sumStart, 1].Style.Fill.PatternType = ExcelFillStyle.Solid;
            ws.Cells[sumStart, 1].Style.Fill.BackgroundColor.SetColor(Color.FromArgb(217, 234, 247));

            var summaryRows = new (string Label, object Val, bool IsCurrency)[]
            {
                ("Total Employees :", overview.Employees.Count, false),
                ("Total Monthly Salary Structure :", overview.TotalGrossSalary, true),
                ("Total Gross Salary :", overview.TotalEarnings, true),
                ("Total Deduction :", overview.TotalDeductions, true),
                ("Total Net Salary :", overview.TotalNetSalary, true),
            };

            for (int i = 0; i < summaryRows.Length; i++)
            {
                int r = sumStart + 1 + i;
                ws.Cells[r, 1, r, 2].Merge = true;
                ws.Cells[r, 1].Value = summaryRows[i].Label;
                ws.Cells[r, 3, r, 4].Merge = true;
                ws.Cells[r, 3].Value = summaryRows[i].Val;
                ws.Cells[r, 3].Style.Font.Bold = true;
                ws.Cells[r, 3].Style.HorizontalAlignment = ExcelHorizontalAlignment.Right;
                if (summaryRows[i].IsCurrency)
                    ws.Cells[r, 3].Style.Numberformat.Format = "₹ #,##0.00";

                if (i == summaryRows.Length - 1)
                {
                    ws.Cells[r, 1, r, 4].Style.Font.Bold = true;
                    ws.Cells[r, 1, r, 4].Style.Fill.PatternType = ExcelFillStyle.Solid;
                    ws.Cells[r, 1, r, 4].Style.Fill.BackgroundColor.SetColor(Color.FromArgb(220, 252, 231));
                    ws.Cells[r, 1, r, 4].Style.Font.Color.SetColor(Color.FromArgb(21, 128, 61));
                }
            }

            using (var sumBox = ws.Cells[sumStart, 1, sumStart + summaryRows.Length, 4])
            {
                sumBox.Style.Border.BorderAround(ExcelBorderStyle.Thin, borderColor);
            }

            int remColStart = 6;
            int remColEnd = totalCols >= 17 ? totalCols - 4 : totalCols;
            ws.Cells[sumStart, remColStart, sumStart, remColEnd].Merge = true;
            ws.Cells[sumStart, remColStart].Value = "Remarks";
            ws.Cells[sumStart, remColStart].Style.Font.Bold = true;
            ws.Cells[sumStart, remColStart].Style.Font.Color.SetColor(navy);
            ws.Cells[sumStart, remColStart].Style.Fill.PatternType = ExcelFillStyle.Solid;
            ws.Cells[sumStart, remColStart].Style.Fill.BackgroundColor.SetColor(Color.FromArgb(217, 234, 247));

            var remarksLines = new[]
            {
                $"✓ Payroll for {monthTitle} has been processed successfully.",
                "✓ Attendance and Leave records have been verified and finalized.",
                $"✓ Salary calculated as per existing salary structure ({daysInMonth}-day calendar basis).",
                "✓ All employees' payroll is finalized and locked."
            };
            for (int i = 0; i < remarksLines.Length; i++)
            {
                int r = sumStart + 1 + i;
                ws.Cells[r, remColStart, r, remColEnd].Merge = true;
                ws.Cells[r, remColStart].Value = remarksLines[i];
                ws.Cells[r, remColStart].Style.Font.Color.SetColor(Color.FromArgb(21, 128, 61));
            }

            using (var remBox = ws.Cells[sumStart, remColStart, sumStart + summaryRows.Length, remColEnd])
            {
                remBox.Style.Border.BorderAround(ExcelBorderStyle.Thin, borderColor);
            }

            if (totalCols >= 17)
            {
                var sigHeaders = new[] { "Prepared By", "Checked By", "Approved By" };
                var sigFooters = new[] { "HR / Payroll Team", "Accounts Team", "Authorized Signatory" };
                for (int s = 0; s < 3; s++)
                {
                    int sc = totalCols - 2 + s;
                    ws.Cells[sumStart, sc, sumStart + 1, sc].Merge = true;
                    ws.Cells[sumStart, sc].Value = sigHeaders[s];
                    ws.Cells[sumStart, sc].Style.Font.Bold = true;
                    ws.Cells[sumStart, sc].Style.Font.Color.SetColor(navy);
                    ws.Cells[sumStart, sc].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                    ws.Cells[sumStart, sc].Style.VerticalAlignment = ExcelVerticalAlignment.Top;

                    ws.Cells[sumStart + 4, sc].Value = "________________";
                    ws.Cells[sumStart + 4, sc].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;

                    ws.Cells[sumStart + 5, sc].Value = sigFooters[s];
                    ws.Cells[sumStart + 5, sc].Style.Font.Size = 9;
                    ws.Cells[sumStart + 5, sc].Style.Font.Color.SetColor(Color.FromArgb(100, 116, 139));
                    ws.Cells[sumStart + 5, sc].Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
                }
            }

            // Freeze left Employee Details (Cols A-E) and top headers (Rows 1-8) so only right side scrolls
            ws.View.FreezePanes(9, 6);

            ws.Cells[headerRow, 1, totalRow - 1, totalCols].AutoFilter = true;
            ws.Cells.AutoFitColumns();
            return (package.GetAsByteArray(), $"Payroll_Processing_Report_{month}_{year}.xlsx");
        }
    }
}

using System.Text;
using System.Text.Json;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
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

                decimal totalDeductions = Math.Round(structureDeductions + ptDeduction + lwfDeduction + advanceDeduction + canteenDeduction, 2);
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
                    PfDeduction = 0m,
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
            var sb = new StringBuilder();
            sb.AppendLine("Employee Code,Employee Name,Department,Designation,Total Days,Payable Days,LOP Days,Gross Salary,Total Earnings,PT Deduction,LWF Deduction,Advance Deduction,Canteen Deduction,Total Deductions,Net Salary,Status");

            static string Esc(string? val)
            {
                var s = val ?? string.Empty;
                if (s.Contains(',') || s.Contains('"') || s.Contains('\n'))
                    return $"\"{s.Replace("\"", "\"\"")}\"";
                return s;
            }

            foreach (var emp in overview.Employees)
            {
                sb.AppendLine(string.Join(",",
                    Esc(emp.EmployeeCode),
                    Esc(emp.EmployeeName),
                    Esc(emp.DepartmentName),
                    Esc(emp.DesignationName),
                    emp.TotalDaysInMonth,
                    emp.PayableDays,
                    emp.LopDays,
                    emp.GrossSalary.ToString("F2"),
                    emp.TotalEarnings.ToString("F2"),
                    emp.PtDeduction.ToString("F2"),
                    emp.LwfDeduction.ToString("F2"),
                    emp.AdvanceDeduction.ToString("F2"),
                    emp.CanteenDeduction.ToString("F2"),
                    emp.TotalDeductions.ToString("F2"),
                    emp.NetSalary.ToString("F2"),
                    Esc(emp.Status)
                ));
            }

            var preamble = Encoding.UTF8.GetPreamble();
            var data = Encoding.UTF8.GetBytes(sb.ToString());
            var result = preamble.Concat(data).ToArray();
            var monthName = new DateTime(year, month, 1).ToString("MMM");
            return (result, $"Payroll_{monthName}_{year}.csv");
        }
    }
}

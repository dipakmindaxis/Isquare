using System.Text.Json;
using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using CompanyPlatform.Core.Services.Email;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.Payroll;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace PayrollManagementAPI.Services.Payroll
{
    public class PayslipService : IPayslipService
    {
        private readonly ApplicationDBContext _context;
        private readonly IEmailService _emailService;

        public PayslipService(ApplicationDBContext context, IEmailService emailService)
        {
            _context = context;
            _emailService = emailService;
        }

        private static string FormatEmployeeName(CompanyPlatform.Core.Models.CRM.Employee.Employee? emp)
        {
            if (emp == null) return "Employee";
            return string.Join(" ", new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                .Where(s => !string.IsNullOrWhiteSpace(s))).Trim();
        }

        private static string NumberToIndianWords(decimal amount)
        {
            long num = (long)Math.Round(amount, 0);
            if (num == 0) return "Rupees Zero Only";

            string[] ones = { "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen" };
            string[] tens = { "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety" };

            string ConvertTwo(long n) => n < 20 ? ones[n] : tens[n / 10] + (n % 10 > 0 ? " " + ones[n % 10] : "");
            string ConvertThree(long n) => n >= 100 ? ones[n / 100] + " Hundred" + (n % 100 > 0 ? " " + ConvertTwo(n % 100) : "") : ConvertTwo(n);

            var parts = new List<string>();
            if (num >= 10000000) { parts.Add(ConvertThree(num / 10000000) + " Crore"); num %= 10000000; }
            if (num >= 100000) { parts.Add(ConvertTwo(num / 100000) + " Lakh"); num %= 100000; }
            if (num >= 1000) { parts.Add(ConvertTwo(num / 1000) + " Thousand"); num %= 1000; }
            if (num > 0) parts.Add(ConvertThree(num));

            return "Rupees " + string.Join(" ", parts) + " Only";
        }

        public async Task<List<PayrollRunHistoryDto>> GetAllRunsAsync()
        {
            return await _context.Tbl_PayrollRuns
                .AsNoTracking()
                .Where(r => !r.IsDeleted && r.IsProcessed)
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

        public async Task<PayslipSummaryDto> GetSummaryAsync(int month, int year)
        {
            var run = await _context.Tbl_PayrollRuns
                .AsNoTracking()
                .FirstOrDefaultAsync(r => !r.IsDeleted && r.Month == month && r.Year == year && r.IsProcessed);

            if (run == null)
            {
                return new PayslipSummaryDto
                {
                    Month = month,
                    Year = year,
                    IsPayrollProcessed = false
                };
            }

            var payslips = await _context.Tbl_Payslips
                .AsNoTracking()
                .Where(p => !p.IsDeleted && p.PayrollRunId == run.Id)
                .ToListAsync();

            return new PayslipSummaryDto
            {
                Month = month,
                Year = year,
                IsPayrollProcessed = true,
                TotalProcessedEmployees = run.TotalEmployees,
                PayslipsGenerated = payslips.Count,
                EmailsSent = payslips.Sum(p => p.EmailSentCount),
                Downloads = payslips.Sum(p => p.DownloadCount)
            };
        }

        public async Task<List<PayslipListItemDto>> GetRunPayslipsAsync(int month, int year, int? restrictToEmployeeId)
        {
            var query = _context.Tbl_Payslips
                .AsNoTracking()
                .Include(p => p.MonthlySalaryRecord)
                .Include(p => p.Employee)
                    .ThenInclude(e => e!.Department)
                .Include(p => p.Employee)
                    .ThenInclude(e => e!.Designation)
                .Where(p => !p.IsDeleted && p.Month == month && p.Year == year);

            if (restrictToEmployeeId.HasValue && restrictToEmployeeId.Value > 0)
                query = query.Where(p => p.EmployeeID == restrictToEmployeeId.Value);

            var list = await query
                .OrderBy(p => p.Employee!.FirstName)
                .ToListAsync();

            return list.Select(p => new PayslipListItemDto
            {
                PayslipId = p.Id,
                MonthlySalaryRecordId = p.MonthlySalaryRecordId,
                EmployeeID = p.EmployeeID,
                EmployeeCode = p.Employee?.EmployeeCode ?? string.Empty,
                EmployeeName = FormatEmployeeName(p.Employee),
                Email = p.Employee?.EmailAddress ?? string.Empty,
                DepartmentName = p.Employee?.Department?.DepartmentName ?? "-",
                DesignationName = p.Employee?.Designation?.DesignationName ?? "-",
                Month = p.Month,
                Year = p.Year,
                PayslipNumber = p.PayslipNumber,
                GrossSalary = p.MonthlySalaryRecord?.GrossSalary ?? 0m,
                TotalEarnings = p.MonthlySalaryRecord?.TotalEarnings ?? 0m,
                TotalDeductions = p.MonthlySalaryRecord?.TotalDeductions ?? 0m,
                NetSalary = p.MonthlySalaryRecord?.NetSalary ?? 0m,
                PayableDays = p.MonthlySalaryRecord?.PayableDays ?? 0m,
                LopDays = p.MonthlySalaryRecord?.LopDays ?? 0m,
                GeneratedDate = p.GeneratedDate,
                EmailSentCount = p.EmailSentCount,
                LastEmailSentAt = p.LastEmailSentAt,
                DownloadCount = p.DownloadCount,
                LastDownloadedAt = p.LastDownloadedAt
            }).ToList();
        }

        public async Task<int> GenerateAllPayslipsAsync(int month, int year)
        {
            var run = await _context.Tbl_PayrollRuns
                .AsNoTracking()
                .FirstOrDefaultAsync(r => !r.IsDeleted && r.Month == month && r.Year == year && r.IsProcessed);

            if (run == null)
                throw new InvalidOperationException("Payroll has not been processed for this period.");

            var records = await _context.Tbl_MonthlySalaryRecords
                .AsNoTracking()
                .Where(r => !r.IsDeleted && r.PayrollRunId == run.Id)
                .ToListAsync();

            var existingRecordIds = await _context.Tbl_Payslips
                .AsNoTracking()
                .Where(p => !p.IsDeleted && p.PayrollRunId == run.Id)
                .Select(p => p.MonthlySalaryRecordId)
                .ToListAsync();

            var existingSet = new HashSet<int>(existingRecordIds);
            int created = 0;

            foreach (var rec in records)
            {
                if (existingSet.Contains(rec.Id)) continue;

                var slip = new Payslip
                {
                    MonthlySalaryRecordId = rec.Id,
                    PayrollRunId = run.Id,
                    EmployeeID = rec.EmployeeID,
                    Month = month,
                    Year = year,
                    PayslipNumber = $"PS-{year}{month:D2}-{rec.EmployeeID:D4}",
                    GeneratedDate = DateTime.UtcNow
                };
                _context.Tbl_Payslips.Add(slip);
                created++;
            }

            if (created > 0)
                await _context.SaveChangesAsync();

            return created;
        }

        public async Task<PayslipDetailDto?> GetPayslipDetailsAsync(int id, int? restrictToEmployeeId)
        {
            var p = await _context.Tbl_Payslips
                .AsNoTracking()
                .Include(x => x.MonthlySalaryRecord)
                .Include(x => x.Employee)
                    .ThenInclude(e => e!.Department)
                .Include(x => x.Employee)
                    .ThenInclude(e => e!.Designation)
                .Include(x => x.Employee)
                    .ThenInclude(e => e!.WorkLocation)
                .FirstOrDefaultAsync(x => !x.IsDeleted && x.Id == id);

            if (p == null) return null;
            if (restrictToEmployeeId.HasValue && restrictToEmployeeId.Value > 0 && p.EmployeeID != restrictToEmployeeId.Value)
                return null;

            var company = await _context.CompanyProfiles
                .AsNoTracking()
                .Where(c => !c.IsDeleted && c.IsActive)
                .OrderByDescending(c => c.IsDefault)
                .FirstOrDefaultAsync();

            var statutory = await _context.Tb_EmployeeStatutoryDetails
                .AsNoTracking()
                .FirstOrDefaultAsync(s => !s.IsDeleted && s.EmployeeID == p.EmployeeID);

            var bank = await _context.EmployeeBankDetails
                .AsNoTracking()
                .FirstOrDefaultAsync(b => !b.IsDeleted && b.EmployeeID == p.EmployeeID);

            var periodStart = new DateTime(p.Year, p.Month, 1);
            var periodEnd = new DateTime(p.Year, p.Month, DateTime.DaysInMonth(p.Year, p.Month));

            var attList = await _context.Tbl_Attendance
                .AsNoTracking()
                .Where(a => !a.IsDeleted && a.EmployeeID == p.EmployeeID && a.Date >= periodStart && a.Date <= periodEnd)
                .ToListAsync();

            decimal halfDaysCount = attList.Count(a => a.Status == AttendanceStatus.HalfDay);
            decimal absentDaysCount = attList.Count(a => a.Status == AttendanceStatus.Absent);

            // Real OT Hours & Late/Fine Hours from Attendance punches (matching AttendanceService rules)
            var lateCutoff = new TimeSpan(9, 15, 0);
            var standardShift = TimeSpan.FromHours(9);
            var totalOt = TimeSpan.Zero;
            var totalFine = TimeSpan.Zero;

            foreach (var att in attList)
            {
                if (att.InTime.HasValue)
                {
                    var lateSpan = att.InTime.Value.TimeOfDay - lateCutoff;
                    if (lateSpan > TimeSpan.Zero)
                        totalFine += lateSpan;
                }
                if (att.InTime.HasValue && att.OutTime.HasValue && att.Status != AttendanceStatus.OutdoorDuty)
                {
                    var worked = att.OutTime.Value - att.InTime.Value;
                    if (worked > standardShift)
                        totalOt += worked - standardShift;
                }
            }

            string otHoursText = totalOt.TotalMinutes >= 60
                ? $"{(int)totalOt.TotalHours} Hrs {totalOt.Minutes} Mins"
                : $"{(int)totalOt.TotalMinutes} Mins";
            string fineHoursText = $"{(int)totalFine.TotalHours:D2}:{totalFine.Minutes:D2} Hrs";

            var salaryRows = await _context.Tbl_SalaryStructures
                .AsNoTracking()
                .Include(s => s.SalaryComponent)
                .Where(s => !s.IsDeleted && s.EmployeeID == p.EmployeeID && (s.EffectiveDate == null || s.EffectiveDate <= periodEnd))
                .ToListAsync();

            var fullAmountMap = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
            if (salaryRows.Count > 0)
            {
                var latestEff = salaryRows.Max(s => s.EffectiveDate ?? DateTime.MinValue);
                foreach (var sr in salaryRows.Where(s => (s.EffectiveDate ?? DateTime.MinValue) == latestEff))
                {
                    var name = sr.SalaryComponent?.ComponentName ?? "Component";
                    fullAmountMap[name] = sr.Amount;
                }
            }

            var rec = p.MonthlySalaryRecord;
            List<PayrollComponentLineDto> allLines = new();
            if (!string.IsNullOrWhiteSpace(rec?.ComponentsJson))
            {
                try
                {
                    allLines = JsonSerializer.Deserialize<List<PayrollComponentLineDto>>(rec.ComponentsJson) ?? new();
                }
                catch { allLines = new(); }
            }

            var earnings = allLines
                .Where(c => string.Equals(c.Type, "Earning", StringComparison.OrdinalIgnoreCase))
                .Select(c =>
                {
                    c.FullAmount = fullAmountMap.TryGetValue(c.Name, out var fa) ? fa : c.Amount;
                    return c;
                })
                .ToList();
            var deductions = allLines.Where(c => string.Equals(c.Type, "Deduction", StringComparison.OrdinalIgnoreCase)).ToList();

            var netSalary = rec?.NetSalary ?? 0m;

            return new PayslipDetailDto
            {
                PayslipId = p.Id,
                MonthlySalaryRecordId = p.MonthlySalaryRecordId,
                EmployeeID = p.EmployeeID,
                EmployeeCode = p.Employee?.EmployeeCode ?? string.Empty,
                EmployeeName = FormatEmployeeName(p.Employee),
                Email = p.Employee?.EmailAddress ?? string.Empty,
                DepartmentName = p.Employee?.Department?.DepartmentName ?? "-",
                DesignationName = p.Employee?.Designation?.DesignationName ?? "-",
                WorkLocationName = p.Employee?.WorkLocation?.LocationName ?? (company?.CompanyName ?? "-"),
                DateOfJoining = p.Employee?.DateOfJoining,
                Month = p.Month,
                Year = p.Year,
                PayslipNumber = p.PayslipNumber,
                GrossSalary = rec?.GrossSalary ?? 0m,
                TotalEarnings = rec?.TotalEarnings ?? 0m,
                TotalDeductions = rec?.TotalDeductions ?? 0m,
                NetSalary = netSalary,
                TotalDaysInMonth = rec?.TotalDaysInMonth ?? DateTime.DaysInMonth(p.Year, p.Month),
                PayableDays = rec?.PayableDays ?? 0m,
                PresentDays = rec?.PresentDays ?? 0m,
                AbsentDays = absentDaysCount > 0 ? absentDaysCount : (rec?.LopDays ?? 0m),
                HalfDays = halfDaysCount,
                PaidLeaveDays = rec?.PaidLeaveDays ?? 0m,
                HolidayWeekOffDays = rec?.HolidayWeekOffDays ?? 0m,
                OutdoorDutyDays = rec?.OutdoorDutyDays ?? 0m,
                LopDays = rec?.LopDays ?? 0m,
                OtHours = otHoursText,
                TotalFineHours = fineHoursText,
                PfDeduction = rec?.PfDeduction ?? 0m,
                PtDeduction = rec?.PtDeduction ?? 0m,
                LwfDeduction = rec?.LwfDeduction ?? 0m,
                AdvanceDeduction = rec?.AdvanceDeduction ?? 0m,
                CanteenDeduction = rec?.CanteenDeduction ?? 0m,
                GeneratedDate = p.GeneratedDate,
                EmailSentCount = p.EmailSentCount,
                LastEmailSentAt = p.LastEmailSentAt,
                DownloadCount = p.DownloadCount,
                LastDownloadedAt = p.LastDownloadedAt,
                CompanyName = company?.CompanyName ?? "iSQUARE Safety Equipments Pvt. Ltd.",
                CompanyAddress = company?.Address ?? string.Empty,
                CompanyPan = company?.PAN ?? string.Empty,
                CompanyTan = company?.TAN ?? string.Empty,
                PanNumber = statutory?.PANNumber,
                UanNumber = statutory?.UANNo,
                PfNumber = statutory?.PFNo,
                EsiNumber = statutory?.ESINo,
                BankAccountNumber = bank?.AccountNumber,
                BankName = bank?.BankName,
                NetPayInWords = NumberToIndianWords(netSalary),
                Earnings = earnings,
                Deductions = deductions
            };
        }

        public async Task<List<PayslipListItemDto>> GetHistoryAsync(int? restrictToEmployeeId)
        {
            var query = _context.Tbl_Payslips
                .AsNoTracking()
                .Include(p => p.MonthlySalaryRecord)
                .Include(p => p.Employee)
                    .ThenInclude(e => e!.Department)
                .Include(p => p.Employee)
                    .ThenInclude(e => e!.Designation)
                .Where(p => !p.IsDeleted);

            if (restrictToEmployeeId.HasValue && restrictToEmployeeId.Value > 0)
                query = query.Where(p => p.EmployeeID == restrictToEmployeeId.Value);

            var list = await query
                .OrderByDescending(p => p.Year)
                .ThenByDescending(p => p.Month)
                .ThenBy(p => p.Employee!.FirstName)
                .ToListAsync();

            return list.Select(p => new PayslipListItemDto
            {
                PayslipId = p.Id,
                MonthlySalaryRecordId = p.MonthlySalaryRecordId,
                EmployeeID = p.EmployeeID,
                EmployeeCode = p.Employee?.EmployeeCode ?? string.Empty,
                EmployeeName = FormatEmployeeName(p.Employee),
                Email = p.Employee?.EmailAddress ?? string.Empty,
                DepartmentName = p.Employee?.Department?.DepartmentName ?? "-",
                DesignationName = p.Employee?.Designation?.DesignationName ?? "-",
                Month = p.Month,
                Year = p.Year,
                PayslipNumber = p.PayslipNumber,
                GrossSalary = p.MonthlySalaryRecord?.GrossSalary ?? 0m,
                TotalEarnings = p.MonthlySalaryRecord?.TotalEarnings ?? 0m,
                TotalDeductions = p.MonthlySalaryRecord?.TotalDeductions ?? 0m,
                NetSalary = p.MonthlySalaryRecord?.NetSalary ?? 0m,
                PayableDays = p.MonthlySalaryRecord?.PayableDays ?? 0m,
                LopDays = p.MonthlySalaryRecord?.LopDays ?? 0m,
                GeneratedDate = p.GeneratedDate,
                EmailSentCount = p.EmailSentCount,
                LastEmailSentAt = p.LastEmailSentAt,
                DownloadCount = p.DownloadCount,
                LastDownloadedAt = p.LastDownloadedAt
            }).ToList();
        }

        public async Task<PayslipListItemDto?> MarkDownloadedAsync(int id)
        {
            var slip = await _context.Tbl_Payslips.FirstOrDefaultAsync(p => !p.IsDeleted && p.Id == id);
            if (slip == null) return null;

            slip.DownloadCount++;
            slip.LastDownloadedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            var list = await GetRunPayslipsAsync(slip.Month, slip.Year, null);
            return list.FirstOrDefault(x => x.PayslipId == id);
        }

        private static byte[] GenerateSimplePdf(PayslipDetailDto detail)
        {
            QuestPDF.Settings.License = LicenseType.Community;
            var monthLabelUpper = new DateTime(detail.Year, detail.Month, 1).ToString("MMMM yyyy").ToUpperInvariant();
            var dojText = detail.DateOfJoining.HasValue ? detail.DateOfJoining.Value.ToString("dd MMM, yyyy") : "-";

            return Document.Create(container =>
            {
                container.Page(page =>
                {
                    page.Size(PageSizes.A4);
                    page.Margin(28);
                    page.DefaultTextStyle(x => x.FontSize(9.5f).FontColor(Colors.Black));

                    page.Header().Column(col =>
                    {
                        col.Item().AlignCenter().Text($"SALARY SLIP FOR THE MONTH OF {monthLabelUpper}").Bold().FontSize(13);
                        col.Item().AlignCenter().PaddingTop(2).Text(detail.CompanyName).Bold().FontSize(10);
                        if (!string.IsNullOrWhiteSpace(detail.CompanyAddress))
                            col.Item().AlignCenter().Text(detail.CompanyAddress).FontSize(8.5f).FontColor(Colors.Grey.Darken1);
                        col.Item().PaddingTop(8).LineHorizontal(0.8f).LineColor(Colors.Grey.Lighten1);
                    });

                    page.Content().PaddingVertical(12).Column(col =>
                    {
                        col.Item().Row(row =>
                        {
                            row.RelativeItem().Table(t =>
                            {
                                t.ColumnsDefinition(c => { c.ConstantColumn(95); c.RelativeColumn(); });
                                void AddRow(string k, string v)
                                {
                                    t.Cell().PaddingVertical(2).Text(k).Bold();
                                    t.Cell().PaddingVertical(2).Text(v);
                                }
                                AddRow("Employee Name:", detail.EmployeeName);
                                AddRow("Employee Id:", detail.EmployeeCode);
                                AddRow("Designation:", detail.DesignationName);
                                AddRow("Work Location:", detail.WorkLocationName);
                                AddRow("Date Joined:", dojText);
                            });

                            row.ConstantItem(16);

                            row.RelativeItem().Table(t =>
                            {
                                t.ColumnsDefinition(c => { c.ConstantColumn(115); c.RelativeColumn(); });
                                void AddRow(string k, string v)
                                {
                                    t.Cell().PaddingVertical(2).Text(k).Bold();
                                    t.Cell().PaddingVertical(2).Text(v);
                                }
                                AddRow("PAN Number:", string.IsNullOrWhiteSpace(detail.PanNumber) ? "-" : detail.PanNumber);
                                AddRow("UAN:", string.IsNullOrWhiteSpace(detail.UanNumber) ? "-" : detail.UanNumber);
                                AddRow("PF Number:", string.IsNullOrWhiteSpace(detail.PfNumber) ? "-" : detail.PfNumber);
                                AddRow("ESI Number:", string.IsNullOrWhiteSpace(detail.EsiNumber) ? "-" : detail.EsiNumber);
                                AddRow("Bank Account Number:", string.IsNullOrWhiteSpace(detail.BankAccountNumber) ? "-" : detail.BankAccountNumber);
                                AddRow("Bank Name:", string.IsNullOrWhiteSpace(detail.BankName) ? "-" : detail.BankName);
                                AddRow("Payable Days:", $"{detail.PayableDays:0.##} Days");
                            });
                        });

                        col.Item().PaddingVertical(8).LineHorizontal(0.8f).LineColor(Colors.Grey.Lighten1);

                        // Attendance Summary Table
                        col.Item().Table(att =>
                        {
                            att.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn();
                                c.RelativeColumn();
                                c.RelativeColumn();
                                c.RelativeColumn();
                                c.RelativeColumn();
                                c.RelativeColumn();
                            });

                            var headers = new[] { "Present Days", "Absent Days", "Half Days", "Leaves", "OT Hours", "Total Fine Hours" };
                            foreach (var h in headers)
                            {
                                att.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignCenter().Text(h).Bold();
                            }

                            var vals = new[]
                            {
                                detail.PresentDays.ToString("0.##"),
                                detail.AbsentDays.ToString("0.##"),
                                detail.HalfDays.ToString("0.##"),
                                detail.PaidLeaveDays.ToString("0.##"),
                                detail.OtHours,
                                detail.TotalFineHours
                            };
                            foreach (var v in vals)
                            {
                                att.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignCenter().Text(v);
                            }
                        });

                        // Side-by-side Earnings & Deductions Table
                        col.Item().PaddingTop(10).Table(table =>
                        {
                            table.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(2.4f);
                                c.RelativeColumn(1.1f);
                                c.RelativeColumn(1.3f);
                                c.RelativeColumn(2.4f);
                                c.RelativeColumn(1.3f);
                            });

                            table.Header(h =>
                            {
                                h.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("Earnings").Bold();
                                h.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignRight().Text("Full").Bold();
                                h.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignRight().Text("Earned Wages").Bold();
                                h.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("Deductions").Bold();
                                h.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignRight().Text("").Bold();
                            });

                            int rows = Math.Max(detail.Earnings.Count, detail.Deductions.Count);
                            rows = Math.Max(rows, 2);
                            for (int i = 0; i < rows; i++)
                            {
                                var e = i < detail.Earnings.Count ? detail.Earnings[i] : null;
                                var d = i < detail.Deductions.Count ? detail.Deductions[i] : null;
                                table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(4).Text(e?.Name ?? "");
                                table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(4).AlignRight().Text(e != null ? $"{(e.FullAmount ?? e.Amount):0.##}" : "");
                                table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(4).AlignRight().Text(e != null ? $"{e.Amount:0.##}" : "");
                                table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(4).Text(d?.Name ?? "");
                                table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(4).AlignRight().Text(d != null ? $"{d.Amount:0.##}" : "");
                            }

                            // Fixed Gross row
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("Fixed Gross").Bold();
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignRight().Text($"₹{detail.GrossSalary:N0}").Bold();
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("");
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("");
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("");

                            // Total Earnings / Total Deduction row
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("Total Earnings").Bold();
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("");
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignRight().Text($"₹{detail.TotalEarnings:N2}").Bold();
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).Text("Total Deduction").Bold();
                            table.Cell().Border(0.6f).BorderColor(Colors.Grey.Darken1).Padding(5).AlignRight().Text($"₹{detail.TotalDeductions:N2}").Bold();
                        });

                        // Net Payable Box
                        col.Item().PaddingTop(12).Border(0.8f).BorderColor(Colors.Grey.Darken1).Column(box =>
                        {
                            box.Item().Padding(10).Row(r =>
                            {
                                r.RelativeItem().Text("Total Net Payable").Bold().FontSize(12);
                                r.RelativeItem().AlignRight().Column(c =>
                                {
                                    c.Item().AlignRight().Text($"₹{detail.NetSalary:N2}").Bold().FontSize(14);
                                    c.Item().AlignRight().Text(detail.NetPayInWords).Italic().FontSize(8.5f).FontColor(Colors.Grey.Darken2);
                                });
                            });
                            box.Item().LineHorizontal(0.6f).LineColor(Colors.Grey.Lighten1);
                            box.Item().Padding(8).Text("Employee Net Pay (Earnings - Deductions)").FontSize(8.5f).FontColor(Colors.Grey.Darken1);
                        });
                    });

                    page.Footer().AlignCenter().Text("This is a system-generated payslip and does not require a physical signature.").FontSize(8).FontColor(Colors.Grey.Medium);
                });
            }).GeneratePdf();
        }

        public async Task<bool> SendEmailWithAttachmentAsync(SendPayslipEmailRequestDto dto)
        {
            var detail = await GetPayslipDetailsAsync(dto.PayslipId, null);
            if (detail == null) return false;

            var toEmail = !string.IsNullOrWhiteSpace(dto.RecipientEmail) ? dto.RecipientEmail.Trim() : detail.Email;
            if (string.IsNullOrWhiteSpace(toEmail))
                throw new ArgumentException("Employee email address is missing.");

            var monthLabel = new DateTime(detail.Year, detail.Month, 1).ToString("MMMM yyyy");
            var subject = !string.IsNullOrWhiteSpace(dto.Subject)
                ? dto.Subject.Trim()
                : $"Your Payslip for {monthLabel} - {detail.CompanyName}";

            byte[] pdfBytes;
            if (!string.IsNullOrWhiteSpace(dto.PdfBase64))
            {
                var base64Clean = dto.PdfBase64.Contains(",") ? dto.PdfBase64.Split(',')[1] : dto.PdfBase64;
                pdfBytes = Convert.FromBase64String(base64Clean);
            }
            else
            {
                pdfBytes = GenerateSimplePdf(detail);
            }

            var html = $@"
                <p>Dear {detail.EmployeeName},</p>
                <p>Please find attached your payslip for <b>{monthLabel}</b> ({detail.PayslipNumber}).</p>
                <p><b>Net Salary Payable:</b> ₹{detail.NetSalary:F2}</p>
                <p>Regards,<br/><b>{detail.CompanyName}</b></p>";

            var attachment = new EmailAttachment(pdfBytes, $"{detail.PayslipNumber}.pdf", "application/pdf");
            await _emailService.SendEmailAsync(toEmail, subject, html, null, new[] { attachment });

            var slip = await _context.Tbl_Payslips.FirstOrDefaultAsync(p => p.Id == dto.PayslipId);
            if (slip != null)
            {
                slip.EmailSentCount++;
                slip.LastEmailSentAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }

            return true;
        }
    }
}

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

            var earnings = allLines.Where(c => string.Equals(c.Type, "Earning", StringComparison.OrdinalIgnoreCase)).ToList();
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
                PaidLeaveDays = rec?.PaidLeaveDays ?? 0m,
                HolidayWeekOffDays = rec?.HolidayWeekOffDays ?? 0m,
                OutdoorDutyDays = rec?.OutdoorDutyDays ?? 0m,
                LopDays = rec?.LopDays ?? 0m,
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
            var monthLabel = new DateTime(detail.Year, detail.Month, 1).ToString("MMMM yyyy");

            return Document.Create(container =>
            {
                container.Page(page =>
                {
                    page.Size(PageSizes.A4);
                    page.Margin(28);
                    page.DefaultTextStyle(x => x.FontSize(10));

                    page.Header().Column(col =>
                    {
                        col.Item().Text(detail.CompanyName).Bold().FontSize(16).FontColor("#153E63");
                        if (!string.IsNullOrWhiteSpace(detail.CompanyAddress))
                            col.Item().Text(detail.CompanyAddress).FontSize(9).FontColor(Colors.Grey.Darken1);
                        col.Item().PaddingTop(4).Text($"PAYSLIP — {monthLabel}").Bold().FontSize(12).FontColor("#FF7900");
                        col.Item().PaddingTop(4).LineHorizontal(1).LineColor("#153E63");
                    });

                    page.Content().PaddingVertical(12).Column(col =>
                    {
                        col.Item().Row(row =>
                        {
                            row.RelativeItem().Column(c =>
                            {
                                c.Item().Text($"Employee: {detail.EmployeeName}").Bold();
                                c.Item().Text($"Employee Code: {detail.EmployeeCode}");
                                c.Item().Text($"Department: {detail.DepartmentName}");
                                c.Item().Text($"Designation: {detail.DesignationName}");
                            });
                            row.RelativeItem().Column(c =>
                            {
                                c.Item().Text($"Payslip No: {detail.PayslipNumber}").Bold();
                                c.Item().Text($"Total Days: {detail.TotalDaysInMonth}");
                                c.Item().Text($"Payable Days: {detail.PayableDays}");
                                c.Item().Text($"LOP Days: {detail.LopDays}");
                            });
                        });

                        col.Item().PaddingTop(14).Table(table =>
                        {
                            table.ColumnsDefinition(c =>
                            {
                                c.RelativeColumn(3);
                                c.RelativeColumn(1);
                                c.RelativeColumn(3);
                                c.RelativeColumn(1);
                            });

                            table.Header(h =>
                            {
                                h.Cell().Background("#153E63").Padding(5).Text("Earnings").Bold().FontColor(Colors.White);
                                h.Cell().Background("#153E63").Padding(5).AlignRight().Text("Amount").Bold().FontColor(Colors.White);
                                h.Cell().Background("#FF7900").Padding(5).Text("Deductions").Bold().FontColor(Colors.White);
                                h.Cell().Background("#FF7900").Padding(5).AlignRight().Text("Amount").Bold().FontColor(Colors.White);
                            });

                            int rows = Math.Max(detail.Earnings.Count, detail.Deductions.Count);
                            for (int i = 0; i < rows; i++)
                            {
                                var e = i < detail.Earnings.Count ? detail.Earnings[i] : null;
                                var d = i < detail.Deductions.Count ? detail.Deductions[i] : null;
                                table.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4).Text(e?.Name ?? "");
                                table.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4).AlignRight().Text(e != null ? $"Rs. {e.Amount:F2}" : "");
                                table.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4).Text(d?.Name ?? "");
                                table.Cell().BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4).AlignRight().Text(d != null ? $"Rs. {d.Amount:F2}" : "");
                            }

                            table.Cell().Background(Colors.Grey.Lighten3).Padding(5).Text("Total Earnings").Bold();
                            table.Cell().Background(Colors.Grey.Lighten3).Padding(5).AlignRight().Text($"Rs. {detail.TotalEarnings:F2}").Bold();
                            table.Cell().Background(Colors.Grey.Lighten3).Padding(5).Text("Total Deductions").Bold();
                            table.Cell().Background(Colors.Grey.Lighten3).Padding(5).AlignRight().Text($"Rs. {detail.TotalDeductions:F2}").Bold();
                        });

                        col.Item().PaddingTop(14).Background("#F0F4F8").Padding(10).Column(box =>
                        {
                            box.Item().Text($"Net Salary Payable: Rs. {detail.NetSalary:F2}").Bold().FontSize(13).FontColor("#153E63");
                            box.Item().Text(detail.NetPayInWords).Italic().FontSize(9).FontColor(Colors.Grey.Darken2);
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

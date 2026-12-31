using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.Advance;
using AdvanceEntity = CompanyPlatform.Core.Models.HRMS.Advance;

namespace PayrollManagementAPI.Services.Advance
{
    public class AdvanceService : IAdvanceService
    {
        private readonly ApplicationDBContext _context;

        public AdvanceService(ApplicationDBContext context)
        {
            _context = context;
        }

        private async Task<AdvanceSettings> GetOrCreateSettingsAsync()
        {
            var settings = await _context.Tbl_AdvanceSettings.FirstOrDefaultAsync();
            if (settings != null) return settings;

            settings = new AdvanceSettings
            {
                AllowMultipleAdvances = true,
                MaximumInstallments = 24,
                AllowManualRepayment = true,
                AllowSalaryDeduction = true,
                AllowPartialRepayment = true,
                AllowEarlySettlement = true,
                RequireRejectionRemark = true,
                RequireEmployeeAcceptanceForPartialApproval = true,
                ReminderDaysBeforeDue = 3,
                EnableDueDateReminder = true,
                EnableInAppNotifications = true
            };
            _context.Tbl_AdvanceSettings.Add(settings);
            await _context.SaveChangesAsync();
            return settings;
        }

        private async Task<string> GenerateAdvanceCodeAsync()
        {
            var year = DateTime.UtcNow.Year;
            var prefix = $"ADV-{year}-";
            var count = await _context.Tbl_Advances
                .IgnoreQueryFilters()
                .CountAsync(a => a.AdvanceCode.StartsWith(prefix));
            return $"{prefix}{count + 1:D4}";
        }

        private void CheckRowVersion(byte[] current, string? providedBase64)
        {
            if (string.IsNullOrWhiteSpace(providedBase64)) return;
            try
            {
                var provided = Convert.FromBase64String(providedBase64);
                if (!current.SequenceEqual(provided))
                {
                    throw new InvalidOperationException("This advance record was modified by another user. Please refresh and try again.");
                }
            }
            catch (FormatException)
            {
                throw new ArgumentException("Invalid RowVersion token.");
            }
        }

        private void AddAudit(
            AdvanceEntity adv,
            string action,
            string? prevStatus,
            string? newStatus,
            decimal? prevOutstanding,
            decimal? newOutstanding,
            string? remarks,
            int? relatedTxId,
            string? relatedTxType,
            int? actorEmployeeId,
            string? actorUserId)
        {
            _context.Tbl_AdvanceAuditHistories.Add(new AdvanceAuditHistory
            {
                AdvanceID = adv.ID,
                Action = action,
                PreviousStatus = prevStatus,
                NewStatus = newStatus,
                PreviousOutstanding = prevOutstanding,
                NewOutstanding = newOutstanding,
                Remarks = remarks,
                RelatedTransactionID = relatedTxId,
                RelatedTransactionType = relatedTxType,
                PerformedByEmployeeID = actorEmployeeId,
                PerformedByUserID = actorUserId,
                PerformedDate = DateTime.UtcNow
            });
        }

        private async Task ReconcileLedgerAsync(AdvanceEntity adv)
        {
            var disbursements = await _context.Tbl_AdvanceDisbursements
                .Where(d => d.AdvanceID == adv.ID)
                .ToListAsync();

            var repayments = await _context.Tbl_AdvanceRepayments
                .Where(r => r.AdvanceID == adv.ID && r.Status == AdvanceConstants.TransactionStatuses.Confirmed)
                .ToListAsync();

            decimal totalDisbursed = disbursements
                .Where(d => !d.IsReversal)
                .Sum(d => d.Amount)
                - disbursements.Where(d => d.IsReversal).Sum(d => d.Amount);

            decimal totalRepaid = repayments
                .Where(r => !r.IsReversal)
                .Sum(r => r.Amount)
                - repayments.Where(r => r.IsReversal).Sum(r => r.Amount);

            adv.DisbursedAmount = Math.Max(0m, totalDisbursed);
            adv.RepaidAmount = Math.Max(0m, totalRepaid);
            adv.OutstandingAmount = Math.Max(0m, adv.DisbursedAmount - adv.RepaidAmount);
        }

        private async Task GenerateInstallmentScheduleAsync(
            AdvanceEntity adv,
            decimal amount,
            string repaymentType,
            int installmentsCount,
            DateTime firstDueDate,
            bool isActive)
        {
            var existing = await _context.Tbl_AdvanceInstallments
                .Where(i => i.AdvanceID == adv.ID)
                .ToListAsync();

            if (existing.Any())
            {
                _context.Tbl_AdvanceInstallments.RemoveRange(existing);
            }

            int count = repaymentType == AdvanceConstants.RepaymentTypes.OneTime
                ? 1
                : Math.Max(1, installmentsCount);

            decimal baseAmt = Math.Floor((amount / count) * 100m) / 100m;
            decimal remainder = amount - (baseAmt * count);

            for (int i = 1; i <= count; i++)
            {
                var due = firstDueDate.Date.AddMonths(i - 1);
                var scheduled = i == count ? baseAmt + remainder : baseAmt;

                _context.Tbl_AdvanceInstallments.Add(new AdvanceInstallment
                {
                    AdvanceID = adv.ID,
                    InstallmentNumber = i,
                    DueMonth = due.Month,
                    DueYear = due.Year,
                    DueDate = due,
                    ScheduledAmount = scheduled,
                    PaidAmount = 0m,
                    ReservedPayrollAmount = 0m,
                    IsActive = isActive,
                    Status = isActive
                        ? (i == 1 ? AdvanceConstants.InstallmentStatuses.Upcoming : AdvanceConstants.InstallmentStatuses.Scheduled)
                        : AdvanceConstants.InstallmentStatuses.Scheduled
                });
            }
        }

        private async Task<AdvanceEntity> LoadAdvanceOrThrowAsync(int id)
        {
            var adv = await _context.Tbl_Advances
                .Include(a => a.Employee).ThenInclude(e => e!.Department)
                .FirstOrDefaultAsync(a => a.ID == id && !a.IsDeleted);
            if (adv == null)
                throw new KeyNotFoundException($"Advance with ID {id} not found.");
            return adv;
        }

        private static string FormatEmployeeName(CompanyPlatform.Core.Models.CRM.Employee.Employee? emp)
        {
            if (emp == null) return string.Empty;
            return string.Join(" ", new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                .Where(p => !string.IsNullOrWhiteSpace(p) && p != "null"));
        }

        private async Task<Dictionary<int, string>> LoadEmployeeNamesAsync(IEnumerable<int?> ids)
        {
            var distinct = ids.Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList();
            if (!distinct.Any()) return new();
            return await _context.Tbl_Employee
                .AsNoTracking()
                .Where(e => distinct.Contains(e.ID))
                .ToDictionaryAsync(e => e.ID, e => FormatEmployeeName(e));
        }

        private async Task<AdvanceDetailDto> BuildDetailDtoAsync(AdvanceEntity adv)
        {
            var installments = await _context.Tbl_AdvanceInstallments
                .AsNoTracking()
                .Where(i => i.AdvanceID == adv.ID)
                .OrderBy(i => i.InstallmentNumber)
                .ToListAsync();

            var disbursements = await _context.Tbl_AdvanceDisbursements
                .AsNoTracking()
                .Where(d => d.AdvanceID == adv.ID)
                .OrderByDescending(d => d.RecordedDate)
                .ToListAsync();

            var repayments = await _context.Tbl_AdvanceRepayments
                .AsNoTracking()
                .Where(r => r.AdvanceID == adv.ID)
                .OrderByDescending(r => r.CreatedDate)
                .ToListAsync();

            var audits = await _context.Tbl_AdvanceAuditHistories
                .AsNoTracking()
                .Where(h => h.AdvanceID == adv.ID)
                .OrderByDescending(h => h.PerformedDate)
                .ToListAsync();

            var nameIds = new List<int?> { adv.ReviewedByEmployeeID };
            nameIds.AddRange(disbursements.Select(d => d.PaidByEmployeeID));
            nameIds.AddRange(repayments.Select(r => r.ReceivedByEmployeeID));
            nameIds.AddRange(audits.Select(h => h.PerformedByEmployeeID));
            var names = await LoadEmployeeNamesAsync(nameIds);

            string? LookupName(int? id) => id.HasValue && names.TryGetValue(id.Value, out var n) ? n : null;

            return new AdvanceDetailDto
            {
                ID = adv.ID,
                AdvanceCode = adv.AdvanceCode,
                EmployeeID = adv.EmployeeID,
                EmployeeCode = adv.Employee?.EmployeeCode ?? string.Empty,
                EmployeeName = FormatEmployeeName(adv.Employee),
                DepartmentName = adv.Employee?.Department?.DepartmentName ?? "-",
                RequestDate = adv.RequestDate,
                RequestedAmount = adv.RequestedAmount,
                ApprovedAmount = adv.ApprovedAmount,
                DisbursedAmount = adv.DisbursedAmount,
                RepaidAmount = adv.RepaidAmount,
                OutstandingAmount = adv.OutstandingAmount,
                RequestedRepaymentType = adv.RequestedRepaymentType,
                RequestedInstallments = adv.RequestedInstallments,
                PreferredRepaymentMethod = adv.PreferredRepaymentMethod,
                ApprovedRepaymentType = adv.ApprovedRepaymentType,
                ApprovedInstallments = adv.ApprovedInstallments,
                ApprovedRepaymentMethod = adv.ApprovedRepaymentMethod,
                Reason = adv.Reason,
                EmployeeRemarks = adv.EmployeeRemarks,
                HRRemarks = adv.HRRemarks,
                Status = adv.Status,
                ReviewedByName = LookupName(adv.ReviewedByEmployeeID),
                ReviewedDate = adv.ReviewedDate,
                EmployeeAcceptedDate = adv.EmployeeAcceptedDate,
                EmployeeAcceptanceRemarks = adv.EmployeeAcceptanceRemarks,
                ClosedDate = adv.ClosedDate,
                RowVersionBase64 = adv.RowVersion.Length > 0 ? Convert.ToBase64String(adv.RowVersion) : null,
                Installments = installments.Select(i => new AdvanceInstallmentDto
                {
                    ID = i.ID,
                    AdvanceID = i.AdvanceID,
                    InstallmentNumber = i.InstallmentNumber,
                    DueMonth = i.DueMonth,
                    DueYear = i.DueYear,
                    DueDate = i.DueDate,
                    ScheduledAmount = i.ScheduledAmount,
                    PaidAmount = i.PaidAmount,
                    ReservedPayrollAmount = i.ReservedPayrollAmount,
                    IsActive = i.IsActive,
                    Status = i.Status
                }).ToList(),
                Disbursements = disbursements.Select(d => new AdvanceDisbursementDto
                {
                    ID = d.ID,
                    AdvanceID = d.AdvanceID,
                    Amount = d.Amount,
                    PaymentDate = d.PaymentDate,
                    PaymentMode = d.PaymentMode,
                    TransactionReference = d.TransactionReference,
                    Remarks = d.Remarks,
                    PaymentProofPath = d.PaymentProofPath,
                    PaidByName = LookupName(d.PaidByEmployeeID),
                    RecordedDate = d.RecordedDate,
                    IsReversal = d.IsReversal,
                    ReversedDisbursementID = d.ReversedDisbursementID,
                    IsReversed = d.IsReversed,
                    ReversalReason = d.ReversalReason
                }).ToList(),
                Repayments = repayments.Select(r => new AdvanceRepaymentDto
                {
                    ID = r.ID,
                    AdvanceID = r.AdvanceID,
                    AdvanceCode = adv.AdvanceCode,
                    EmployeeID = r.EmployeeID,
                    EmployeeName = FormatEmployeeName(adv.Employee),
                    Amount = r.Amount,
                    RepaymentDate = r.RepaymentDate,
                    RepaymentSource = r.RepaymentSource,
                    PaymentMode = r.PaymentMode,
                    TransactionReference = r.TransactionReference,
                    Remarks = r.Remarks,
                    PaymentProofPath = r.PaymentProofPath,
                    Status = r.Status,
                    ReceivedByName = LookupName(r.ReceivedByEmployeeID),
                    CreatedDate = r.CreatedDate,
                    IsReversal = r.IsReversal,
                    ReversedRepaymentID = r.ReversedRepaymentID,
                    IsReversed = r.IsReversed,
                    ReversalReason = r.ReversalReason
                }).ToList(),
                AuditHistories = audits.Select(h => new AdvanceAuditHistoryDto
                {
                    ID = h.ID,
                    AdvanceID = h.AdvanceID,
                    Action = h.Action,
                    PreviousStatus = h.PreviousStatus,
                    NewStatus = h.NewStatus,
                    PreviousOutstanding = h.PreviousOutstanding,
                    NewOutstanding = h.NewOutstanding,
                    Remarks = h.Remarks,
                    RelatedTransactionID = h.RelatedTransactionID,
                    RelatedTransactionType = h.RelatedTransactionType,
                    PerformedByName = LookupName(h.PerformedByEmployeeID),
                    PerformedDate = h.PerformedDate
                }).ToList()
            };
        }

        private async Task<PagedResultDto<AdvanceListItemDto>> QueryAdvancesAsync(
            IQueryable<AdvanceEntity> query,
            AdvanceFilterDto filter)
        {
            if (!string.IsNullOrWhiteSpace(filter.Status))
            {
                var st = filter.Status.Trim();
                query = query.Where(a => a.Status == st);
            }

            if (filter.DepartmentId.HasValue && filter.DepartmentId.Value > 0)
            {
                query = query.Where(a => a.Employee != null && a.Employee.DepartmentID == filter.DepartmentId.Value);
            }

            if (filter.EmployeeId.HasValue && filter.EmployeeId.Value > 0)
            {
                query = query.Where(a => a.EmployeeID == filter.EmployeeId.Value);
            }

            if (filter.FromDate.HasValue)
            {
                query = query.Where(a => a.RequestDate.Date >= filter.FromDate.Value.Date);
            }

            if (filter.ToDate.HasValue)
            {
                query = query.Where(a => a.RequestDate.Date <= filter.ToDate.Value.Date);
            }

            if (filter.Month.HasValue && filter.Month.Value >= 1 && filter.Month.Value <= 12)
            {
                query = query.Where(a => a.RequestDate.Month == filter.Month.Value);
            }

            if (filter.Year.HasValue && filter.Year.Value >= 2000)
            {
                query = query.Where(a => a.RequestDate.Year == filter.Year.Value);
            }

            if (!string.IsNullOrWhiteSpace(filter.Search))
            {
                var s = filter.Search.Trim().ToLower();
                query = query.Where(a =>
                    a.AdvanceCode.ToLower().Contains(s) ||
                    a.Reason.ToLower().Contains(s) ||
                    (a.Employee != null && (
                        a.Employee.FirstName.ToLower().Contains(s) ||
                        a.Employee.LastName.ToLower().Contains(s) ||
                        a.Employee.EmployeeCode.ToLower().Contains(s))));
            }

            int page = Math.Max(1, filter.Page);
            int pageSize = Math.Clamp(filter.PageSize, 1, 200);
            int total = await query.CountAsync();

            var rows = await query
                .OrderByDescending(a => a.RequestDate)
                .ThenByDescending(a => a.ID)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var reviewerNames = await LoadEmployeeNamesAsync(rows.Select(r => r.ReviewedByEmployeeID));

            return new PagedResultDto<AdvanceListItemDto>
            {
                TotalCount = total,
                Page = page,
                PageSize = pageSize,
                Items = rows.Select(a => new AdvanceListItemDto
                {
                    ID = a.ID,
                    AdvanceCode = a.AdvanceCode,
                    EmployeeID = a.EmployeeID,
                    EmployeeCode = a.Employee?.EmployeeCode ?? string.Empty,
                    EmployeeName = FormatEmployeeName(a.Employee),
                    DepartmentName = a.Employee?.Department?.DepartmentName ?? "-",
                    RequestDate = a.RequestDate,
                    RequestedAmount = a.RequestedAmount,
                    ApprovedAmount = a.ApprovedAmount,
                    DisbursedAmount = a.DisbursedAmount,
                    RepaidAmount = a.RepaidAmount,
                    OutstandingAmount = a.OutstandingAmount,
                    RequestedRepaymentType = a.RequestedRepaymentType,
                    RequestedInstallments = a.RequestedInstallments,
                    PreferredRepaymentMethod = a.PreferredRepaymentMethod,
                    ApprovedRepaymentType = a.ApprovedRepaymentType,
                    ApprovedInstallments = a.ApprovedInstallments,
                    ApprovedRepaymentMethod = a.ApprovedRepaymentMethod,
                    Reason = a.Reason,
                    EmployeeRemarks = a.EmployeeRemarks,
                    HRRemarks = a.HRRemarks,
                    Status = a.Status,
                    ReviewedByName = a.ReviewedByEmployeeID.HasValue && reviewerNames.TryGetValue(a.ReviewedByEmployeeID.Value, out var n) ? n : null,
                    ReviewedDate = a.ReviewedDate,
                    EmployeeAcceptedDate = a.EmployeeAcceptedDate,
                    EmployeeAcceptanceRemarks = a.EmployeeAcceptanceRemarks,
                    ClosedDate = a.ClosedDate,
                    RowVersionBase64 = a.RowVersion.Length > 0 ? Convert.ToBase64String(a.RowVersion) : null
                }).ToList()
            };
        }

        public async Task<AdvanceDetailDto> CreateRequestAsync(int employeeId, string? userId, CreateAdvanceRequestDto dto)
        {
            var employee = await _context.Tbl_Employee
                .Include(e => e.Department)
                .FirstOrDefaultAsync(e => e.ID == employeeId && !e.IsDeleted && e.IsActive);

            if (employee == null)
                throw new KeyNotFoundException("Active employee not found.");

            var settings = await GetOrCreateSettingsAsync();

            if (dto.RequestedAmount <= 0)
                throw new ArgumentException("Requested amount must be greater than zero.");

            if (settings.MaximumAdvanceAmount.HasValue && dto.RequestedAmount > settings.MaximumAdvanceAmount.Value)
                throw new ArgumentException($"Requested amount cannot exceed the maximum allowed limit of {settings.MaximumAdvanceAmount.Value:N2}.");

            if (dto.RequestedInstallments < 1 || dto.RequestedInstallments > settings.MaximumInstallments)
                throw new ArgumentException($"Installments must be between 1 and {settings.MaximumInstallments}.");

            if (!settings.AllowMultipleAdvances)
            {
                bool hasOpen = await _context.Tbl_Advances.AnyAsync(a =>
                    a.EmployeeID == employeeId &&
                    !a.IsDeleted &&
                    (a.Status == AdvanceConstants.Statuses.Pending ||
                     a.Status == AdvanceConstants.Statuses.AwaitingEmployeeAcceptance ||
                     a.Status == AdvanceConstants.Statuses.Approved ||
                     a.Status == AdvanceConstants.Statuses.Disbursed ||
                     a.Status == AdvanceConstants.Statuses.PartiallyRepaid));

                if (hasOpen)
                    throw new InvalidOperationException("Multiple active or pending advances are not allowed.");
            }

            var adv = new AdvanceEntity
            {
                AdvanceCode = await GenerateAdvanceCodeAsync(),
                EmployeeID = employeeId,
                RequestDate = DateTime.UtcNow,
                RequestedAmount = dto.RequestedAmount,
                Reason = dto.Reason.Trim(),
                EmployeeRemarks = string.IsNullOrWhiteSpace(dto.EmployeeRemarks) ? null : dto.EmployeeRemarks.Trim(),
                RequestedRepaymentType = dto.RequestedRepaymentType,
                RequestedInstallments = dto.RequestedRepaymentType == AdvanceConstants.RepaymentTypes.OneTime ? 1 : dto.RequestedInstallments,
                PreferredRepaymentMethod = dto.PreferredRepaymentMethod,
                Status = AdvanceConstants.Statuses.Pending,
                CreatedBy = userId,
                CreatedDate = DateTime.UtcNow,
                IsDeleted = false
            };

            _context.Tbl_Advances.Add(adv);
            await _context.SaveChangesAsync();

            AddAudit(adv, AdvanceConstants.AuditActions.RequestCreated, null, adv.Status, 0m, 0m, dto.Reason.Trim(), null, null, employeeId, userId);
            await _context.SaveChangesAsync();

            adv.Employee = employee;
            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> UpdateRequestAsync(int id, int employeeId, string? userId, bool isAdminOrHr, UpdateAdvanceRequestDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!isAdminOrHr && adv.EmployeeID != employeeId)
                throw new UnauthorizedAccessException("You can only edit your own advance requests.");

            if (adv.Status != AdvanceConstants.Statuses.Pending)
                throw new InvalidOperationException("Only Pending advance requests can be updated.");

            CheckRowVersion(adv.RowVersion, dto.RowVersionBase64);

            var settings = await GetOrCreateSettingsAsync();
            if (settings.MaximumAdvanceAmount.HasValue && dto.RequestedAmount > settings.MaximumAdvanceAmount.Value)
                throw new ArgumentException($"Requested amount cannot exceed {settings.MaximumAdvanceAmount.Value:N2}.");

            if (dto.RequestedInstallments < 1 || dto.RequestedInstallments > settings.MaximumInstallments)
                throw new ArgumentException($"Installments must be between 1 and {settings.MaximumInstallments}.");

            adv.RequestedAmount = dto.RequestedAmount;
            adv.Reason = dto.Reason.Trim();
            adv.EmployeeRemarks = string.IsNullOrWhiteSpace(dto.EmployeeRemarks) ? null : dto.EmployeeRemarks.Trim();
            adv.RequestedRepaymentType = dto.RequestedRepaymentType;
            adv.RequestedInstallments = dto.RequestedRepaymentType == AdvanceConstants.RepaymentTypes.OneTime ? 1 : dto.RequestedInstallments;
            adv.PreferredRepaymentMethod = dto.PreferredRepaymentMethod;
            adv.UpdatedBy = userId;
            adv.UpdatedDate = DateTime.UtcNow;

            AddAudit(adv, AdvanceConstants.AuditActions.RequestUpdated, adv.Status, adv.Status, adv.OutstandingAmount, adv.OutstandingAmount, dto.Reason.Trim(), null, null, employeeId, userId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> CancelRequestAsync(int id, int? employeeId, string? userId, bool isAdminOrHr, CancelAdvanceDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!isAdminOrHr && adv.EmployeeID != employeeId)
                throw new UnauthorizedAccessException("You can only cancel your own advance requests.");

            if (adv.Status != AdvanceConstants.Statuses.Pending &&
                adv.Status != AdvanceConstants.Statuses.AwaitingEmployeeAcceptance &&
                adv.Status != AdvanceConstants.Statuses.Approved)
            {
                throw new InvalidOperationException($"Cannot cancel an advance in '{adv.Status}' status.");
            }

            if (adv.DisbursedAmount > 0)
                throw new InvalidOperationException("Cannot cancel an advance that has already been disbursed.");

            var prev = adv.Status;
            adv.Status = AdvanceConstants.Statuses.Cancelled;
            adv.UpdatedBy = userId;
            adv.UpdatedDate = DateTime.UtcNow;

            var installments = await _context.Tbl_AdvanceInstallments.Where(i => i.AdvanceID == adv.ID).ToListAsync();
            foreach (var inst in installments)
            {
                inst.IsActive = false;
                inst.Status = AdvanceConstants.InstallmentStatuses.Cancelled;
            }

            AddAudit(adv, AdvanceConstants.AuditActions.RequestCancelled, prev, adv.Status, adv.OutstandingAmount, adv.OutstandingAmount, dto.Remarks, null, null, employeeId, userId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public Task<PagedResultDto<AdvanceListItemDto>> GetMyAdvancesAsync(int employeeId, AdvanceFilterDto filter)
        {
            var query = _context.Tbl_Advances
                .AsNoTracking()
                .Include(a => a.Employee).ThenInclude(e => e!.Department)
                .Where(a => !a.IsDeleted && a.EmployeeID == employeeId);
            return QueryAdvancesAsync(query, filter);
        }

        public Task<PagedResultDto<AdvanceListItemDto>> GetTeamApprovalsAsync(AdvanceFilterDto filter)
        {
            var query = _context.Tbl_Advances
                .AsNoTracking()
                .Include(a => a.Employee).ThenInclude(e => e!.Department)
                .Where(a => !a.IsDeleted && a.Status == AdvanceConstants.Statuses.Pending);
            return QueryAdvancesAsync(query, filter);
        }

        public Task<PagedResultDto<AdvanceListItemDto>> GetPaymentPendingAsync(AdvanceFilterDto filter)
        {
            var query = _context.Tbl_Advances
                .AsNoTracking()
                .Include(a => a.Employee).ThenInclude(e => e!.Department)
                .Where(a => !a.IsDeleted && a.Status == AdvanceConstants.Statuses.Approved);
            return QueryAdvancesAsync(query, filter);
        }

        public Task<PagedResultDto<AdvanceListItemDto>> GetAllAdvancesAsync(AdvanceFilterDto filter)
        {
            var query = _context.Tbl_Advances
                .AsNoTracking()
                .Include(a => a.Employee).ThenInclude(e => e!.Department)
                .Where(a => !a.IsDeleted);
            return QueryAdvancesAsync(query, filter);
        }

        public Task<PagedResultDto<AdvanceListItemDto>> GetActiveAdvancesAsync(AdvanceFilterDto filter, int? scopedEmployeeId)
        {
            var query = _context.Tbl_Advances
                .AsNoTracking()
                .Include(a => a.Employee).ThenInclude(e => e!.Department)
                .Where(a => !a.IsDeleted &&
                            (a.Status == AdvanceConstants.Statuses.Disbursed ||
                             a.Status == AdvanceConstants.Statuses.PartiallyRepaid));
            if (scopedEmployeeId.HasValue)
                query = query.Where(a => a.EmployeeID == scopedEmployeeId.Value);
            return QueryAdvancesAsync(query, filter);
        }

        public async Task<AdvanceDetailDto> GetByIdAsync(int id, int? currentEmployeeId, bool isAdminOrHr)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!isAdminOrHr && adv.EmployeeID != currentEmployeeId)
                throw new UnauthorizedAccessException("You are not authorized to view this advance.");
            return await BuildDetailDtoAsync(adv);
        }

        public async Task<EmployeeAdvanceSummaryDto> GetEmployeeSummaryAsync(int employeeId)
        {
            var list = await _context.Tbl_Advances
                .AsNoTracking()
                .Where(a => !a.IsDeleted && a.EmployeeID == employeeId)
                .ToListAsync();

            return new EmployeeAdvanceSummaryDto
            {
                EmployeeID = employeeId,
                ActiveCount = list.Count(a => a.Status == AdvanceConstants.Statuses.Disbursed || a.Status == AdvanceConstants.Statuses.PartiallyRepaid),
                PendingCount = list.Count(a => a.Status == AdvanceConstants.Statuses.Pending || a.Status == AdvanceConstants.Statuses.AwaitingEmployeeAcceptance),
                ClosedCount = list.Count(a => a.Status == AdvanceConstants.Statuses.Closed),
                TotalDisbursed = list.Sum(a => a.DisbursedAmount),
                TotalRepaid = list.Sum(a => a.RepaidAmount),
                TotalOutstanding = list.Sum(a => a.OutstandingAmount)
            };
        }

        public async Task<AdvanceDetailDto> ApproveAsync(int id, int? reviewerEmployeeId, string? reviewerUserId, ApproveAdvanceDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (adv.Status != AdvanceConstants.Statuses.Pending)
                throw new InvalidOperationException("Only Pending advance requests can be approved.");

            CheckRowVersion(adv.RowVersion, dto.RowVersionBase64);

            var settings = await GetOrCreateSettingsAsync();
            if (settings.RequireApprovalRemark && string.IsNullOrWhiteSpace(dto.HRRemarks))
                throw new ArgumentException("Approval remark is required.");

            if (dto.ApprovedAmount <= 0 || dto.ApprovedAmount > adv.RequestedAmount)
                throw new ArgumentException("Approved amount must be greater than 0 and cannot exceed the requested amount.");

            int installments = dto.ApprovedRepaymentType == AdvanceConstants.RepaymentTypes.OneTime
                ? 1
                : dto.ApprovedInstallments;

            if (installments < 1 || installments > settings.MaximumInstallments)
                throw new ArgumentException($"Approved installments must be between 1 and {settings.MaximumInstallments}.");

            bool isPartial =
                dto.ApprovedAmount < adv.RequestedAmount ||
                installments != adv.RequestedInstallments ||
                !string.Equals(dto.ApprovedRepaymentType, adv.RequestedRepaymentType, StringComparison.OrdinalIgnoreCase);

            var prev = adv.Status;
            adv.ApprovedAmount = dto.ApprovedAmount;
            adv.ApprovedRepaymentType = dto.ApprovedRepaymentType;
            adv.ApprovedInstallments = installments;
            adv.ApprovedRepaymentMethod = dto.ApprovedRepaymentMethod;
            adv.ReviewedByEmployeeID = reviewerEmployeeId;
            adv.ReviewedByUserID = reviewerUserId;
            adv.ReviewedDate = DateTime.UtcNow;
            adv.HRRemarks = string.IsNullOrWhiteSpace(dto.HRRemarks) ? null : dto.HRRemarks.Trim();
            adv.Status = isPartial && settings.RequireEmployeeAcceptanceForPartialApproval
                ? AdvanceConstants.Statuses.AwaitingEmployeeAcceptance
                : AdvanceConstants.Statuses.Approved;
            adv.UpdatedBy = reviewerUserId;
            adv.UpdatedDate = DateTime.UtcNow;

            var firstDue = dto.FirstDueDate?.Date ?? new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1).AddMonths(1);
            await GenerateInstallmentScheduleAsync(adv, dto.ApprovedAmount, dto.ApprovedRepaymentType, installments, firstDue, false);

            AddAudit(
                adv,
                isPartial ? AdvanceConstants.AuditActions.PartialApproved : AdvanceConstants.AuditActions.Approved,
                prev,
                adv.Status,
                adv.OutstandingAmount,
                adv.OutstandingAmount,
                dto.HRRemarks,
                null,
                null,
                reviewerEmployeeId,
                reviewerUserId);

            AddAudit(
                adv,
                AdvanceConstants.AuditActions.ProvisionalScheduleGenerated,
                adv.Status,
                adv.Status,
                adv.OutstandingAmount,
                adv.OutstandingAmount,
                $"Generated {installments} provisional installment(s).",
                null,
                null,
                reviewerEmployeeId,
                reviewerUserId);

            await _context.SaveChangesAsync();
            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> RejectAsync(int id, int? reviewerEmployeeId, string? reviewerUserId, RejectAdvanceDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (adv.Status != AdvanceConstants.Statuses.Pending)
                throw new InvalidOperationException("Only Pending advance requests can be rejected.");

            CheckRowVersion(adv.RowVersion, dto.RowVersionBase64);

            var settings = await GetOrCreateSettingsAsync();
            if (settings.RequireRejectionRemark && string.IsNullOrWhiteSpace(dto.HRRemarks))
                throw new ArgumentException("Rejection remark is required.");

            var prev = adv.Status;
            adv.Status = AdvanceConstants.Statuses.Rejected;
            adv.ReviewedByEmployeeID = reviewerEmployeeId;
            adv.ReviewedByUserID = reviewerUserId;
            adv.ReviewedDate = DateTime.UtcNow;
            adv.HRRemarks = string.IsNullOrWhiteSpace(dto.HRRemarks) ? null : dto.HRRemarks.Trim();
            adv.UpdatedBy = reviewerUserId;
            adv.UpdatedDate = DateTime.UtcNow;

            AddAudit(adv, AdvanceConstants.AuditActions.Rejected, prev, adv.Status, adv.OutstandingAmount, adv.OutstandingAmount, dto.HRRemarks, null, null, reviewerEmployeeId, reviewerUserId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> AcceptTermsAsync(int id, int employeeId, string? userId, EmployeeTermsDecisionDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (adv.EmployeeID != employeeId)
                throw new UnauthorizedAccessException("You can only respond to your own advance request.");

            if (adv.Status != AdvanceConstants.Statuses.AwaitingEmployeeAcceptance)
                throw new InvalidOperationException("This advance is not awaiting employee acceptance.");

            CheckRowVersion(adv.RowVersion, dto.RowVersionBase64);

            var prev = adv.Status;
            adv.Status = AdvanceConstants.Statuses.Approved;
            adv.EmployeeAcceptedDate = DateTime.UtcNow;
            adv.EmployeeAcceptanceRemarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim();
            adv.UpdatedBy = userId;
            adv.UpdatedDate = DateTime.UtcNow;

            AddAudit(adv, AdvanceConstants.AuditActions.EmployeeAccepted, prev, adv.Status, adv.OutstandingAmount, adv.OutstandingAmount, dto.Remarks, null, null, employeeId, userId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> DeclineTermsAsync(int id, int employeeId, string? userId, EmployeeTermsDecisionDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (adv.EmployeeID != employeeId)
                throw new UnauthorizedAccessException("You can only respond to your own advance request.");

            if (adv.Status != AdvanceConstants.Statuses.AwaitingEmployeeAcceptance)
                throw new InvalidOperationException("This advance is not awaiting employee acceptance.");

            CheckRowVersion(adv.RowVersion, dto.RowVersionBase64);

            var prev = adv.Status;
            adv.Status = AdvanceConstants.Statuses.DeclinedByEmployee;
            adv.EmployeeAcceptanceRemarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim();
            adv.UpdatedBy = userId;
            adv.UpdatedDate = DateTime.UtcNow;

            var installments = await _context.Tbl_AdvanceInstallments.Where(i => i.AdvanceID == adv.ID).ToListAsync();
            foreach (var inst in installments)
            {
                inst.IsActive = false;
                inst.Status = AdvanceConstants.InstallmentStatuses.Cancelled;
            }

            AddAudit(adv, AdvanceConstants.AuditActions.EmployeeDeclined, prev, adv.Status, adv.OutstandingAmount, adv.OutstandingAmount, dto.Remarks, null, null, employeeId, userId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> DisburseAsync(int id, int? paidByEmployeeId, string? paidByUserId, RecordDisbursementDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!string.IsNullOrWhiteSpace(dto.IdempotencyKey))
            {
                var exists = await _context.Tbl_AdvanceDisbursements.AnyAsync(d => d.IdempotencyKey == dto.IdempotencyKey);
                if (exists)
                    return await BuildDetailDtoAsync(adv);
            }

            if (adv.Status != AdvanceConstants.Statuses.Approved && adv.Status != AdvanceConstants.Statuses.Disbursed)
                throw new InvalidOperationException("Only Approved advances can be disbursed.");

            decimal maxAllowed = adv.ApprovedAmount ?? adv.RequestedAmount;
            if (dto.Amount <= 0 || adv.DisbursedAmount + dto.Amount > maxAllowed)
                throw new ArgumentException($"Disbursement exceeds approved amount ({maxAllowed:N2}).");

            var prevStatus = adv.Status;
            var prevOut = adv.OutstandingAmount;

            var disb = new AdvanceDisbursement
            {
                AdvanceID = adv.ID,
                Amount = dto.Amount,
                PaymentDate = dto.PaymentDate,
                PaymentMode = dto.PaymentMode,
                TransactionReference = dto.TransactionReference,
                Remarks = dto.Remarks,
                PaymentProofPath = dto.PaymentProofPath,
                PaidByEmployeeID = paidByEmployeeId,
                PaidByUserID = paidByUserId,
                RecordedDate = DateTime.UtcNow,
                IdempotencyKey = string.IsNullOrWhiteSpace(dto.IdempotencyKey) ? null : dto.IdempotencyKey.Trim()
            };

            _context.Tbl_AdvanceDisbursements.Add(disb);
            await _context.SaveChangesAsync();

            await ReconcileLedgerAsync(adv);
            adv.Status = AdvanceConstants.Statuses.Disbursed;
            adv.UpdatedBy = paidByUserId;
            adv.UpdatedDate = DateTime.UtcNow;

            var installments = await _context.Tbl_AdvanceInstallments.Where(i => i.AdvanceID == adv.ID).OrderBy(i => i.InstallmentNumber).ToListAsync();
            if (!installments.Any())
            {
                await GenerateInstallmentScheduleAsync(
                    adv,
                    adv.ApprovedAmount ?? adv.DisbursedAmount,
                    adv.ApprovedRepaymentType ?? adv.RequestedRepaymentType,
                    adv.ApprovedInstallments ?? adv.RequestedInstallments,
                    new DateTime(dto.PaymentDate.Year, dto.PaymentDate.Month, 1).AddMonths(1),
                    true);
                AddAudit(adv, AdvanceConstants.AuditActions.MissingScheduleRecovered, adv.Status, adv.Status, prevOut, adv.OutstandingAmount, "Generated missing schedule on disbursement.", disb.ID, "Disbursement", paidByEmployeeId, paidByUserId);
            }
            else
            {
                foreach (var inst in installments)
                {
                    inst.IsActive = true;
                    if (inst.Status == AdvanceConstants.InstallmentStatuses.Scheduled && inst.InstallmentNumber == 1)
                        inst.Status = AdvanceConstants.InstallmentStatuses.Upcoming;
                }
                AddAudit(adv, AdvanceConstants.AuditActions.ScheduleActivated, adv.Status, adv.Status, prevOut, adv.OutstandingAmount, "Repayment schedule activated on disbursement.", disb.ID, "Disbursement", paidByEmployeeId, paidByUserId);
            }

            AddAudit(adv, AdvanceConstants.AuditActions.Disbursed, prevStatus, adv.Status, prevOut, adv.OutstandingAmount, dto.Remarks, disb.ID, "Disbursement", paidByEmployeeId, paidByUserId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public async Task<List<AdvanceInstallmentDto>> GetInstallmentsAsync(int id, int? currentEmployeeId, bool isAdminOrHr)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!isAdminOrHr && adv.EmployeeID != currentEmployeeId)
                throw new UnauthorizedAccessException("You are not authorized to view these installments.");

            return await _context.Tbl_AdvanceInstallments
                .AsNoTracking()
                .Where(i => i.AdvanceID == id)
                .OrderBy(i => i.InstallmentNumber)
                .Select(i => new AdvanceInstallmentDto
                {
                    ID = i.ID,
                    AdvanceID = i.AdvanceID,
                    InstallmentNumber = i.InstallmentNumber,
                    DueMonth = i.DueMonth,
                    DueYear = i.DueYear,
                    DueDate = i.DueDate,
                    ScheduledAmount = i.ScheduledAmount,
                    PaidAmount = i.PaidAmount,
                    ReservedPayrollAmount = i.ReservedPayrollAmount,
                    IsActive = i.IsActive,
                    Status = i.Status
                })
                .ToListAsync();
        }

        public async Task<List<AdvanceInstallmentDto>> AdjustInstallmentsAsync(int id, int? actorEmployeeId, string? actorUserId, AdjustInstallmentsDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            var existing = await _context.Tbl_AdvanceInstallments
                .Where(i => i.AdvanceID == id)
                .ToListAsync();

            foreach (var item in dto.Installments)
            {
                var inst = existing.FirstOrDefault(i => i.ID == item.ID);
                if (inst == null) continue;
                inst.DueDate = item.DueDate.Date;
                inst.DueMonth = item.DueDate.Month;
                inst.DueYear = item.DueDate.Year;
                inst.ScheduledAmount = Math.Max(inst.PaidAmount, item.ScheduledAmount);
            }

            AddAudit(adv, AdvanceConstants.AuditActions.ScheduleDateAdjusted, adv.Status, adv.Status, adv.OutstandingAmount, adv.OutstandingAmount, dto.Remarks, null, null, actorEmployeeId, actorUserId);
            await _context.SaveChangesAsync();

            return await GetInstallmentsAsync(id, actorEmployeeId, true);
        }

        public async Task<List<AdvanceDisbursementDto>> GetDisbursementsAsync(int id, int? currentEmployeeId, bool isAdminOrHr)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!isAdminOrHr && adv.EmployeeID != currentEmployeeId)
                throw new UnauthorizedAccessException("You are not authorized to view these disbursements.");

            var list = await _context.Tbl_AdvanceDisbursements
                .AsNoTracking()
                .Where(d => d.AdvanceID == id)
                .OrderByDescending(d => d.RecordedDate)
                .ToListAsync();

            var names = await LoadEmployeeNamesAsync(list.Select(d => d.PaidByEmployeeID));

            return list.Select(d => new AdvanceDisbursementDto
            {
                ID = d.ID,
                AdvanceID = d.AdvanceID,
                Amount = d.Amount,
                PaymentDate = d.PaymentDate,
                PaymentMode = d.PaymentMode,
                TransactionReference = d.TransactionReference,
                Remarks = d.Remarks,
                PaymentProofPath = d.PaymentProofPath,
                PaidByName = d.PaidByEmployeeID.HasValue && names.TryGetValue(d.PaidByEmployeeID.Value, out var n) ? n : null,
                RecordedDate = d.RecordedDate,
                IsReversal = d.IsReversal,
                ReversedDisbursementID = d.ReversedDisbursementID,
                IsReversed = d.IsReversed,
                ReversalReason = d.ReversalReason
            }).ToList();
        }

        public async Task<AdvanceDetailDto> RecordRepaymentAsync(int id, int? receivedByEmployeeId, string? receivedByUserId, RecordRepaymentDto dto)
            => await RecordRepaymentCoreAsync(id, receivedByEmployeeId, receivedByUserId, dto, false);

        public async Task<AdvanceDetailDto> SettleAsync(int id, int? receivedByEmployeeId, string? receivedByUserId, RecordRepaymentDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            dto.Amount = adv.OutstandingAmount;
            return await RecordRepaymentCoreAsync(id, receivedByEmployeeId, receivedByUserId, dto, true);
        }

        private async Task<AdvanceDetailDto> RecordRepaymentCoreAsync(
            int id,
            int? receivedByEmployeeId,
            string? receivedByUserId,
            RecordRepaymentDto dto,
            bool isEarlySettlement)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!string.IsNullOrWhiteSpace(dto.IdempotencyKey))
            {
                var exists = await _context.Tbl_AdvanceRepayments.AnyAsync(r => r.IdempotencyKey == dto.IdempotencyKey);
                if (exists)
                    return await BuildDetailDtoAsync(adv);
            }

            if (adv.Status != AdvanceConstants.Statuses.Disbursed && adv.Status != AdvanceConstants.Statuses.PartiallyRepaid)
                throw new InvalidOperationException("Repayments can only be recorded for Disbursed or Partially Repaid advances.");

            if (adv.OutstandingAmount <= 0)
                throw new InvalidOperationException("This advance has no outstanding balance.");

            if (dto.Amount <= 0 || dto.Amount > adv.OutstandingAmount)
                throw new ArgumentException($"Repayment amount must be between 0.01 and {adv.OutstandingAmount:N2}.");

            var prevStatus = adv.Status;
            var prevOut = adv.OutstandingAmount;

            var rep = new AdvanceRepayment
            {
                AdvanceID = adv.ID,
                EmployeeID = adv.EmployeeID,
                Amount = dto.Amount,
                RepaymentDate = dto.RepaymentDate,
                RepaymentSource = AdvanceConstants.RepaymentSources.ManualPayment,
                PaymentMode = dto.PaymentMode,
                TransactionReference = dto.TransactionReference,
                Remarks = dto.Remarks,
                PaymentProofPath = dto.PaymentProofPath,
                Status = AdvanceConstants.TransactionStatuses.Confirmed,
                ReceivedByEmployeeID = receivedByEmployeeId,
                ReceivedByUserID = receivedByUserId,
                CreatedDate = DateTime.UtcNow,
                IdempotencyKey = string.IsNullOrWhiteSpace(dto.IdempotencyKey) ? null : dto.IdempotencyKey.Trim()
            };

            _context.Tbl_AdvanceRepayments.Add(rep);
            await _context.SaveChangesAsync();

            // Allocate across installments (FIFO)
            var installments = await _context.Tbl_AdvanceInstallments
                .Where(i => i.AdvanceID == adv.ID && i.IsActive && i.Status != AdvanceConstants.InstallmentStatuses.Cancelled)
                .OrderBy(i => i.InstallmentNumber)
                .ToListAsync();

            decimal remaining = dto.Amount;
            foreach (var inst in installments)
            {
                if (remaining <= 0) break;
                decimal due = Math.Max(0m, inst.ScheduledAmount - inst.PaidAmount);
                if (due <= 0) continue;

                decimal allocate = Math.Min(due, remaining);
                inst.PaidAmount += allocate;
                inst.Status = inst.PaidAmount >= inst.ScheduledAmount
                    ? AdvanceConstants.InstallmentStatuses.Paid
                    : AdvanceConstants.InstallmentStatuses.PartiallyPaid;

                _context.Tbl_AdvanceRepaymentAllocations.Add(new AdvanceRepaymentAllocation
                {
                    AdvanceRepaymentID = rep.ID,
                    AdvanceInstallmentID = inst.ID,
                    AllocatedAmount = allocate,
                    IsReversal = false,
                    CreatedDate = DateTime.UtcNow
                });
                remaining -= allocate;
            }

            await _context.SaveChangesAsync();
            await ReconcileLedgerAsync(adv);

            if (adv.OutstandingAmount == 0)
            {
                adv.Status = AdvanceConstants.Statuses.Closed;
                adv.ClosedDate = DateTime.UtcNow;
                AddAudit(adv, AdvanceConstants.AuditActions.AdvanceClosed, prevStatus, adv.Status, prevOut, adv.OutstandingAmount, "Advance fully repaid and closed.", rep.ID, "Repayment", receivedByEmployeeId, receivedByUserId);
            }
            else
            {
                adv.Status = AdvanceConstants.Statuses.PartiallyRepaid;
            }

            adv.UpdatedBy = receivedByUserId;
            adv.UpdatedDate = DateTime.UtcNow;

            AddAudit(
                adv,
                isEarlySettlement ? AdvanceConstants.AuditActions.EarlySettlement : AdvanceConstants.AuditActions.ManualRepayment,
                prevStatus,
                adv.Status,
                prevOut,
                adv.OutstandingAmount,
                dto.Remarks,
                rep.ID,
                "Repayment",
                receivedByEmployeeId,
                receivedByUserId);

            await _context.SaveChangesAsync();
            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> ReverseRepaymentAsync(int id, int repaymentId, int? actorEmployeeId, string? actorUserId, ReversalRequestDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            var original = await _context.Tbl_AdvanceRepayments
                .FirstOrDefaultAsync(r => r.ID == repaymentId && r.AdvanceID == id && !r.IsReversal);

            if (original == null)
                throw new KeyNotFoundException("Repayment not found.");

            if (original.IsReversed)
                throw new InvalidOperationException("Repayment is already reversed.");

            var prevStatus = adv.Status;
            var prevOut = adv.OutstandingAmount;

            original.IsReversed = true;
            original.ReversalReason = dto.Reason.Trim();

            var reversal = new AdvanceRepayment
            {
                AdvanceID = adv.ID,
                EmployeeID = adv.EmployeeID,
                Amount = original.Amount,
                RepaymentDate = DateTime.UtcNow,
                RepaymentSource = original.RepaymentSource,
                PaymentMode = original.PaymentMode,
                Remarks = $"Reversal of repayment #{original.ID}: {dto.Reason.Trim()}",
                Status = AdvanceConstants.TransactionStatuses.Confirmed,
                ReceivedByEmployeeID = actorEmployeeId,
                ReceivedByUserID = actorUserId,
                CreatedDate = DateTime.UtcNow,
                IsReversal = true,
                ReversedRepaymentID = original.ID,
                ReversalReason = dto.Reason.Trim()
            };

            _context.Tbl_AdvanceRepayments.Add(reversal);
            await _context.SaveChangesAsync();

            var allocations = await _context.Tbl_AdvanceRepaymentAllocations
                .Where(a => a.AdvanceRepaymentID == original.ID && !a.IsReversal)
                .ToListAsync();

            foreach (var alloc in allocations)
            {
                var inst = await _context.Tbl_AdvanceInstallments.FirstOrDefaultAsync(i => i.ID == alloc.AdvanceInstallmentID);
                if (inst != null)
                {
                    inst.PaidAmount = Math.Max(0m, inst.PaidAmount - alloc.AllocatedAmount);
                    inst.Status = inst.PaidAmount == 0
                        ? AdvanceConstants.InstallmentStatuses.Due
                        : AdvanceConstants.InstallmentStatuses.PartiallyPaid;
                }

                _context.Tbl_AdvanceRepaymentAllocations.Add(new AdvanceRepaymentAllocation
                {
                    AdvanceRepaymentID = reversal.ID,
                    AdvanceInstallmentID = alloc.AdvanceInstallmentID,
                    AllocatedAmount = alloc.AllocatedAmount,
                    IsReversal = true,
                    CreatedDate = DateTime.UtcNow
                });
            }

            await _context.SaveChangesAsync();
            await ReconcileLedgerAsync(adv);

            if (prevStatus == AdvanceConstants.Statuses.Closed && adv.OutstandingAmount > 0)
            {
                adv.Status = adv.RepaidAmount > 0
                    ? AdvanceConstants.Statuses.PartiallyRepaid
                    : AdvanceConstants.Statuses.Disbursed;
                adv.ClosedDate = null;
                AddAudit(adv, AdvanceConstants.AuditActions.AdvanceReopened, prevStatus, adv.Status, prevOut, adv.OutstandingAmount, dto.Reason.Trim(), reversal.ID, "RepaymentReversal", actorEmployeeId, actorUserId);
            }
            else if (adv.OutstandingAmount > 0 && adv.RepaidAmount == 0 && adv.DisbursedAmount > 0)
            {
                adv.Status = AdvanceConstants.Statuses.Disbursed;
            }

            adv.UpdatedBy = actorUserId;
            adv.UpdatedDate = DateTime.UtcNow;

            AddAudit(adv, AdvanceConstants.AuditActions.RepaymentReversed, prevStatus, adv.Status, prevOut, adv.OutstandingAmount, dto.Reason.Trim(), reversal.ID, "RepaymentReversal", actorEmployeeId, actorUserId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public async Task<AdvanceDetailDto> ReverseDisbursementAsync(int id, int disbursementId, int? actorEmployeeId, string? actorUserId, ReversalRequestDto dto)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            var original = await _context.Tbl_AdvanceDisbursements
                .FirstOrDefaultAsync(d => d.ID == disbursementId && d.AdvanceID == id && !d.IsReversal);

            if (original == null)
                throw new KeyNotFoundException("Disbursement not found.");

            if (original.IsReversed)
                throw new InvalidOperationException("Disbursement is already reversed.");

            var prevStatus = adv.Status;
            var prevOut = adv.OutstandingAmount;

            original.IsReversed = true;
            original.ReversalReason = dto.Reason.Trim();

            var reversal = new AdvanceDisbursement
            {
                AdvanceID = adv.ID,
                Amount = original.Amount,
                PaymentDate = DateTime.UtcNow,
                PaymentMode = original.PaymentMode,
                Remarks = $"Reversal of disbursement #{original.ID}: {dto.Reason.Trim()}",
                PaidByEmployeeID = actorEmployeeId,
                PaidByUserID = actorUserId,
                RecordedDate = DateTime.UtcNow,
                IsReversal = true,
                ReversedDisbursementID = original.ID,
                ReversalReason = dto.Reason.Trim()
            };

            _context.Tbl_AdvanceDisbursements.Add(reversal);
            await _context.SaveChangesAsync();
            await ReconcileLedgerAsync(adv);

            if (adv.DisbursedAmount == 0)
            {
                adv.Status = AdvanceConstants.Statuses.Approved;
                var installments = await _context.Tbl_AdvanceInstallments.Where(i => i.AdvanceID == adv.ID).ToListAsync();
                foreach (var inst in installments)
                {
                    inst.IsActive = false;
                }
                AddAudit(adv, AdvanceConstants.AuditActions.RepaymentScheduleDeactivated, prevStatus, adv.Status, prevOut, adv.OutstandingAmount, "Schedule deactivated after full disbursement reversal.", reversal.ID, "DisbursementReversal", actorEmployeeId, actorUserId);
            }

            adv.UpdatedBy = actorUserId;
            adv.UpdatedDate = DateTime.UtcNow;

            AddAudit(adv, AdvanceConstants.AuditActions.DisbursementReversed, prevStatus, adv.Status, prevOut, adv.OutstandingAmount, dto.Reason.Trim(), reversal.ID, "DisbursementReversal", actorEmployeeId, actorUserId);
            await _context.SaveChangesAsync();

            return await BuildDetailDtoAsync(adv);
        }

        public async Task<PagedResultDto<AdvanceRepaymentDto>> GetRepaymentsForAdvanceAsync(int id, int page, int pageSize, int? currentEmployeeId, bool isAdminOrHr)
        {
            var adv = await LoadAdvanceOrThrowAsync(id);
            if (!isAdminOrHr && adv.EmployeeID != currentEmployeeId)
                throw new UnauthorizedAccessException("You are not authorized to view these repayments.");

            var query = _context.Tbl_AdvanceRepayments
                .AsNoTracking()
                .Include(r => r.Advance)
                .Include(r => r.Employee)
                .Where(r => r.AdvanceID == id);

            return await PageRepaymentsAsync(query, page, pageSize);
        }

        public Task<PagedResultDto<AdvanceRepaymentDto>> GetMyRepaymentsAsync(int employeeId, int page, int pageSize)
        {
            var query = _context.Tbl_AdvanceRepayments
                .AsNoTracking()
                .Include(r => r.Advance)
                .Include(r => r.Employee)
                .Where(r => r.EmployeeID == employeeId);

            return PageRepaymentsAsync(query, page, pageSize);
        }

        private async Task<PagedResultDto<AdvanceRepaymentDto>> PageRepaymentsAsync(
            IQueryable<AdvanceRepayment> query,
            int page,
            int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 200);
            int total = await query.CountAsync();

            var rows = await query
                .OrderByDescending(r => r.CreatedDate)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var names = await LoadEmployeeNamesAsync(rows.Select(r => r.ReceivedByEmployeeID));

            return new PagedResultDto<AdvanceRepaymentDto>
            {
                TotalCount = total,
                Page = page,
                PageSize = pageSize,
                Items = rows.Select(r => new AdvanceRepaymentDto
                {
                    ID = r.ID,
                    AdvanceID = r.AdvanceID,
                    AdvanceCode = r.Advance?.AdvanceCode ?? string.Empty,
                    EmployeeID = r.EmployeeID,
                    EmployeeName = FormatEmployeeName(r.Employee),
                    Amount = r.Amount,
                    RepaymentDate = r.RepaymentDate,
                    RepaymentSource = r.RepaymentSource,
                    PaymentMode = r.PaymentMode,
                    TransactionReference = r.TransactionReference,
                    Remarks = r.Remarks,
                    PaymentProofPath = r.PaymentProofPath,
                    Status = r.Status,
                    ReceivedByName = r.ReceivedByEmployeeID.HasValue && names.TryGetValue(r.ReceivedByEmployeeID.Value, out var n) ? n : null,
                    CreatedDate = r.CreatedDate,
                    IsReversal = r.IsReversal,
                    ReversedRepaymentID = r.ReversedRepaymentID,
                    IsReversed = r.IsReversed,
                    ReversalReason = r.ReversalReason
                }).ToList()
            };
        }

        public async Task<AdvanceDashboardStatsDto> GetDashboardStatsAsync(int? scopedEmployeeId)
        {
            var query = _context.Tbl_Advances.AsNoTracking().Where(a => !a.IsDeleted);
            if (scopedEmployeeId.HasValue)
                query = query.Where(a => a.EmployeeID == scopedEmployeeId.Value);

            var list = await query.ToListAsync();

            return new AdvanceDashboardStatsDto
            {
                TotalRequests = list.Count,
                PendingRequests = list.Count(a => a.Status == AdvanceConstants.Statuses.Pending),
                AwaitingAcceptanceCount = list.Count(a => a.Status == AdvanceConstants.Statuses.AwaitingEmployeeAcceptance),
                ApprovedPendingDisbursement = list.Count(a => a.Status == AdvanceConstants.Statuses.Approved),
                ActiveAdvances = list.Count(a => a.Status == AdvanceConstants.Statuses.Disbursed || a.Status == AdvanceConstants.Statuses.PartiallyRepaid),
                ClosedAdvances = list.Count(a => a.Status == AdvanceConstants.Statuses.Closed),
                TotalDisbursedAmount = list.Sum(a => a.DisbursedAmount),
                TotalRepaidAmount = list.Sum(a => a.RepaidAmount),
                TotalOutstandingAmount = list.Sum(a => a.OutstandingAmount)
            };
        }
    }
}

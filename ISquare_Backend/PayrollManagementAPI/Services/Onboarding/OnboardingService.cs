using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.Onboarding;
using CompanyPlatform.Core.Models.HRMS;
using Employee = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using OnboardingModel = CompanyPlatform.Core.Models.HRMS.Onboarding;
using CompanyPlatform.CRM.Services.Notification;

namespace PayrollManagementAPI.Services.Onboarding
{
    public class OnboardingService : IOnboardingService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<OnboardingService> _logger;
        private readonly INotificationService? _notificationService;
        private readonly IUserConnectionService? _userConnectionService;
        private readonly IHubContext<NotificationHub>? _hubContext;

        public OnboardingService(
            ApplicationDBContext context,
            ILogger<OnboardingService> logger,
            INotificationService? notificationService = null,
            IUserConnectionService? userConnectionService = null,
            IHubContext<NotificationHub>? hubContext = null)
        {
            _context = context;
            _logger = logger;
            _notificationService = notificationService;
            _userConnectionService = userConnectionService;
            _hubContext = hubContext;
        }

        public async Task<IEnumerable<OnboardingSummaryDto>> GetAllAsync()
        {
            var records = await _context.Tbl_Onboardings
                .AsNoTracking()
                .Where(o => !o.IsDeleted)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Department)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Designation)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.WorkLocation)
                .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                .OrderByDescending(o => o.CreatedDate)
                .ToListAsync();

            return records.Select(MapToSummaryDto).ToList();
        }

        public async Task<OnboardingDetailDto?> GetByIdAsync(int id)
        {
            var record = await _context.Tbl_Onboardings
                .AsNoTracking()
                .Where(o => o.ID == id && !o.IsDeleted)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Department)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Designation)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.WorkLocation)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.ReportingToManager)
                .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                    .ThenInclude(ci => ci.ChecklistMaster)
                .FirstOrDefaultAsync();

            if (record == null)
                return null;

            var uploadedDocNames = await GetUploadedDocumentNamesAsync(record.EmployeeID);
            return MapToDetailDto(record, uploadedDocNames);
        }

        public async Task<OnboardingDetailDto> InitiateAsync(InitiateOnboardingDto dto)
        {
            var employee = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.ID == dto.EmployeeID && !e.IsDeleted && e.IsActive);

            if (employee == null)
                throw new KeyNotFoundException($"Active employee with ID {dto.EmployeeID} was not found.");

            if (dto.ProbationEndDate.HasValue && dto.ProbationEndDate.Value.Date < dto.JoiningDate.Date)
                throw new ArgumentException("Probation End Date cannot be earlier than Joining Date.");

            var hasActiveOnboarding = await _context.Tbl_Onboardings
                .AnyAsync(o => o.EmployeeID == dto.EmployeeID && !o.IsDeleted && o.Status != "Cancelled");

            if (hasActiveOnboarding)
                throw new InvalidOperationException("An active onboarding record already exists for this employee.");

            var strategy = _context.Database.CreateExecutionStrategy();
            int createdOnboardingId = 0;

            await strategy.ExecuteAsync(async () =>
            {
                await using var transaction = await _context.Database.BeginTransactionAsync();
                try
                {
                    List<OnboardingChecklistMaster> masterItems;
                    if (dto.ChecklistMasterIds != null)
                    {
                        var requestedIds = dto.ChecklistMasterIds
                            .Where(id => id > 0)
                            .Distinct()
                            .ToList();

                        if (requestedIds.Count > 0)
                        {
                            var validRequestedCount = await _context.Tbl_OnboardingChecklistMasters
                                .AsNoTracking()
                                .CountAsync(c => !c.IsDeleted && c.IsActive && requestedIds.Contains(c.ID));

                            if (validRequestedCount != requestedIds.Count)
                                throw new ArgumentException("One or more selected checklist items are invalid or inactive.");
                        }

                        masterItems = await _context.Tbl_OnboardingChecklistMasters
                            .AsNoTracking()
                            .Where(c => !c.IsDeleted && c.IsActive && (c.IsMandatory || requestedIds.Contains(c.ID)))
                            .OrderBy(c => c.Category)
                            .ThenBy(c => c.ChecklistName)
                            .ToListAsync();
                    }
                    else
                    {
                        masterItems = await _context.Tbl_OnboardingChecklistMasters
                            .AsNoTracking()
                            .Where(c => !c.IsDeleted && c.IsActive)
                            .OrderBy(c => c.Category)
                            .ThenBy(c => c.ChecklistName)
                            .ToListAsync();
                    }

                    var onboarding = new OnboardingModel
                    {
                        EmployeeID = dto.EmployeeID,
                        JoiningDate = DateTime.SpecifyKind(dto.JoiningDate, DateTimeKind.Unspecified),
                        OfferAcceptedDate = dto.OfferAcceptedDate.HasValue
                            ? DateTime.SpecifyKind(dto.OfferAcceptedDate.Value, DateTimeKind.Unspecified)
                            : null,
                        ProbationEndDate = dto.ProbationEndDate.HasValue
                            ? DateTime.SpecifyKind(dto.ProbationEndDate.Value, DateTimeKind.Unspecified)
                            : null,
                        Status = "Pending",
                        Progress = 0,
                        Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim(),
                        CreatedDate = DateTime.UtcNow,
                        IsDeleted = false
                    };

                    _context.Tbl_Onboardings.Add(onboarding);
                    await _context.SaveChangesAsync();

                    if (masterItems.Count > 0)
                    {
                        var assignedItems = masterItems.Select(master => new EmployeeOnboardingChecklist
                        {
                            OnboardingID = onboarding.ID,
                            ChecklistMasterID = master.ID,
                            IsCompleted = false,
                            CompletedDate = null,
                            Remarks = null,
                            IsDeleted = false
                        }).ToList();

                        await _context.Tbl_EmployeeOnboardingChecklists.AddRangeAsync(assignedItems);
                        await _context.SaveChangesAsync();
                    }

                    await transaction.CommitAsync();
                    createdOnboardingId = onboarding.ID;
                }
                catch
                {
                    await transaction.RollbackAsync();
                    throw;
                }
            });

            _logger.LogInformation("Initiated onboarding {OnboardingId} for employee {EmployeeId}", createdOnboardingId, dto.EmployeeID);

            return (await GetByIdAsync(createdOnboardingId))!;
        }

        public async Task<OnboardingDetailDto?> UpdateAsync(int id, UpdateOnboardingDto dto)
        {
            var entity = await _context.Tbl_Onboardings
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Department)
                .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                    .ThenInclude(ci => ci.ChecklistMaster)
                .FirstOrDefaultAsync(o => o.ID == id && !o.IsDeleted);

            if (entity == null)
                return null;

            if (dto.ProbationEndDate.HasValue && dto.ProbationEndDate.Value.Date < dto.JoiningDate.Date)
                throw new ArgumentException("Probation End Date cannot be earlier than Joining Date.");

            var previousStatus = entity.Status;

            entity.JoiningDate = DateTime.SpecifyKind(dto.JoiningDate, DateTimeKind.Unspecified);
            entity.OfferAcceptedDate = dto.OfferAcceptedDate.HasValue
                ? DateTime.SpecifyKind(dto.OfferAcceptedDate.Value, DateTimeKind.Unspecified)
                : null;
            entity.ProbationEndDate = dto.ProbationEndDate.HasValue
                ? DateTime.SpecifyKind(dto.ProbationEndDate.Value, DateTimeKind.Unspecified)
                : null;
            entity.Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim();

            if (!string.IsNullOrWhiteSpace(dto.Status))
            {
                var allowed = new[] { "Pending", "In Progress", "Completed", "Cancelled" };
                var matched = allowed.FirstOrDefault(s => s.Equals(dto.Status.Trim(), StringComparison.OrdinalIgnoreCase));
                if (matched == null)
                    throw new ArgumentException("Status must be Pending, In Progress, Completed, or Cancelled.");

                if (string.Equals(matched, "Completed", StringComparison.OrdinalIgnoreCase))
                {
                    var activeItems = entity.ChecklistItems.Where(ci => !ci.IsDeleted).ToList();
                    if (activeItems.Count == 0 || activeItems.Any(ci => !ci.IsCompleted))
                    {
                        throw new ArgumentException("Onboarding can only be marked as Completed when all assigned checklist items are completed.");
                    }

                    var uploadedDocNames = await GetUploadedDocumentNamesAsync(entity.EmployeeID);
                    var missingDocs = activeItems
                        .Where(ci => ci.ChecklistMaster?.RequiresDocument == true &&
                                     !HasMatchingDocument(uploadedDocNames, ci.ChecklistMaster.ChecklistName))
                        .Select(ci => ci.ChecklistMaster!.ChecklistName)
                        .ToList();

                    if (missingDocs.Count > 0)
                    {
                        throw new ArgumentException($"Cannot complete onboarding. Required document is missing for: {string.Join(", ", missingDocs)}.");
                    }
                }

                entity.Status = matched;
            }

            entity.UpdatedDate = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            if (!string.Equals(previousStatus, "Completed", StringComparison.OrdinalIgnoreCase) &&
                string.Equals(entity.Status, "Completed", StringComparison.OrdinalIgnoreCase))
            {
                await TryNotifyAdminsAndHrOnCompletionAsync(entity);
            }

            return await GetByIdAsync(id);
        }

        public async Task<OnboardingDetailDto?> UpdateChecklistItemAsync(
            int onboardingId,
            int checklistItemId,
            UpdateChecklistItemStatusDto dto)
        {
            var onboarding = await _context.Tbl_Onboardings
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Department)
                .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                    .ThenInclude(ci => ci.ChecklistMaster)
                .FirstOrDefaultAsync(o => o.ID == onboardingId && !o.IsDeleted);

            if (onboarding == null)
                return null;

            return await UpdateChecklistItemInternalAsync(onboarding, checklistItemId, dto);
        }

        public async Task<OnboardingDetailDto?> GetMyOnboardingAsync(int employeeId)
        {
            var record = await _context.Tbl_Onboardings
                .AsNoTracking()
                .Where(o => o.EmployeeID == employeeId && !o.IsDeleted && o.Status != "Cancelled")
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Department)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Designation)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.WorkLocation)
                .Include(o => o.Employee)
                    .ThenInclude(e => e.ReportingToManager)
                .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                    .ThenInclude(ci => ci.ChecklistMaster)
                .OrderByDescending(o => o.CreatedDate)
                .FirstOrDefaultAsync();

            if (record == null)
                return null;

            var uploadedDocNames = await GetUploadedDocumentNamesAsync(record.EmployeeID);
            return MapToDetailDto(record, uploadedDocNames);
        }

        public async Task<OnboardingDetailDto?> UpdateMyChecklistItemAsync(
            int employeeId,
            int checklistItemId,
            UpdateChecklistItemStatusDto dto)
        {
            var onboarding = await _context.Tbl_Onboardings
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Department)
                .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                    .ThenInclude(ci => ci.ChecklistMaster)
                .Where(o => o.EmployeeID == employeeId && !o.IsDeleted && o.Status != "Cancelled")
                .OrderByDescending(o => o.CreatedDate)
                .FirstOrDefaultAsync();

            if (onboarding == null)
                return null;

            return await UpdateChecklistItemInternalAsync(onboarding, checklistItemId, dto);
        }

        public async Task<OnboardingDetailDto?> CompleteMyOnboardingAsync(int employeeId)
        {
            var onboarding = await _context.Tbl_Onboardings
                .Include(o => o.Employee)
                    .ThenInclude(e => e.Department)
                .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                    .ThenInclude(ci => ci.ChecklistMaster)
                .Where(o => o.EmployeeID == employeeId && !o.IsDeleted && o.Status != "Cancelled")
                .OrderByDescending(o => o.CreatedDate)
                .FirstOrDefaultAsync();

            if (onboarding == null)
                return null;

            var activeItems = onboarding.ChecklistItems.Where(ci => !ci.IsDeleted).ToList();
            if (activeItems.Count == 0)
                throw new ArgumentException("No checklist items are assigned to this onboarding record.");

            var uploadedDocNames = await GetUploadedDocumentNamesAsync(onboarding.EmployeeID);

            var missingRequiredDocs = activeItems
                .Where(ci => ci.ChecklistMaster?.RequiresDocument == true &&
                             !HasMatchingDocument(uploadedDocNames, ci.ChecklistMaster.ChecklistName))
                .Select(ci => ci.ChecklistMaster!.ChecklistName)
                .ToList();

            if (missingRequiredDocs.Count > 0)
            {
                throw new ArgumentException(
                    $"Please upload the required document(s) before completing onboarding: {string.Join(", ", missingRequiredDocs)}.");
            }

            // Auto-complete document-required items that already have an uploaded document
            foreach (var ci in activeItems)
            {
                if (ci.ChecklistMaster?.RequiresDocument == true &&
                    HasMatchingDocument(uploadedDocNames, ci.ChecklistMaster.ChecklistName) &&
                    !ci.IsCompleted)
                {
                    ci.IsCompleted = true;
                    ci.CompletedDate = DateTime.UtcNow;
                }
            }

            var incompleteMandatoryItems = activeItems
                .Where(ci => (ci.ChecklistMaster?.IsMandatory ?? true) && !ci.IsCompleted)
                .Select(ci => ci.ChecklistMaster?.ChecklistName ?? $"Checklist #{ci.ChecklistMasterID}")
                .ToList();

            if (incompleteMandatoryItems.Count > 0)
            {
                throw new ArgumentException(
                    $"Please complete all mandatory checklist items before completing onboarding: {string.Join(", ", incompleteMandatoryItems)}.");
            }

            var previousStatus = onboarding.Status;
            onboarding.Progress = 100;
            onboarding.Status = "Completed";
            onboarding.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            if (!string.Equals(previousStatus, "Completed", StringComparison.OrdinalIgnoreCase))
            {
                await TryNotifyAdminsAndHrOnCompletionAsync(onboarding);
            }

            return await GetByIdAsync(onboarding.ID);
        }

        private async Task<OnboardingDetailDto?> UpdateChecklistItemInternalAsync(
            OnboardingModel onboarding,
            int checklistItemId,
            UpdateChecklistItemStatusDto dto)
        {
            var item = onboarding.ChecklistItems.FirstOrDefault(ci => ci.ID == checklistItemId && !ci.IsDeleted);
            if (item == null)
                return null;

            var uploadedDocNames = await GetUploadedDocumentNamesAsync(onboarding.EmployeeID);

            if (dto.IsCompleted &&
                item.ChecklistMaster?.RequiresDocument == true &&
                !HasMatchingDocument(uploadedDocNames, item.ChecklistMaster.ChecklistName))
            {
                throw new ArgumentException(
                    $"Please upload the required document for \"{item.ChecklistMaster.ChecklistName}\" before marking it as completed.");
            }

            var previousStatus = onboarding.Status;

            item.IsCompleted = dto.IsCompleted;
            item.CompletedDate = dto.IsCompleted ? DateTime.UtcNow : null;
            if (dto.Remarks != null)
            {
                item.Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim();
            }

            var totalCount = onboarding.ChecklistItems.Count;
            var completedCount = onboarding.ChecklistItems.Count(ci => ci.IsCompleted);

            onboarding.Progress = totalCount == 0
                ? 0
                : (int)Math.Round(completedCount * 100.0 / totalCount, MidpointRounding.AwayFromZero);

            if (!string.Equals(onboarding.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
            {
                var allMandatoryComplete = onboarding.ChecklistItems
                    .Where(ci => ci.ChecklistMaster?.IsMandatory ?? true)
                    .All(ci => ci.IsCompleted);

                var missingRequiredDocs = onboarding.ChecklistItems
                    .Any(ci => ci.ChecklistMaster?.RequiresDocument == true &&
                               !HasMatchingDocument(uploadedDocNames, ci.ChecklistMaster.ChecklistName));

                onboarding.Status = totalCount > 0 && completedCount == totalCount && allMandatoryComplete && !missingRequiredDocs
                    ? "Completed"
                    : completedCount > 0
                        ? "In Progress"
                        : "Pending";
            }

            onboarding.UpdatedDate = DateTime.UtcNow;
            await _context.SaveChangesAsync();

            _logger.LogInformation(
                "Updated checklist item {ItemId} for onboarding {OnboardingId}. Progress={Progress}%, Status={Status}",
                checklistItemId, onboarding.ID, onboarding.Progress, onboarding.Status);

            if (!string.Equals(previousStatus, "Completed", StringComparison.OrdinalIgnoreCase) &&
                string.Equals(onboarding.Status, "Completed", StringComparison.OrdinalIgnoreCase))
            {
                await TryNotifyAdminsAndHrOnCompletionAsync(onboarding);
            }

            return await GetByIdAsync(onboarding.ID);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var strategy = _context.Database.CreateExecutionStrategy();
            var deleted = false;

            await strategy.ExecuteAsync(async () =>
            {
                await using var transaction = await _context.Database.BeginTransactionAsync();
                try
                {
                    var onboarding = await _context.Tbl_Onboardings
                        .Include(o => o.ChecklistItems.Where(ci => !ci.IsDeleted))
                        .FirstOrDefaultAsync(o => o.ID == id && !o.IsDeleted);

                    if (onboarding == null)
                    {
                        await transaction.RollbackAsync();
                        return;
                    }

                    onboarding.IsDeleted = true;
                    onboarding.UpdatedDate = DateTime.UtcNow;

                    foreach (var item in onboarding.ChecklistItems)
                    {
                        item.IsDeleted = true;
                    }

                    await _context.SaveChangesAsync();
                    await transaction.CommitAsync();
                    deleted = true;
                }
                catch
                {
                    await transaction.RollbackAsync();
                    throw;
                }
            });

            return deleted;
        }

        private async Task<List<string>> GetUploadedDocumentNamesAsync(int employeeId)
        {
            return await _context.Tb_EmployeeDocuments
                .AsNoTracking()
                .Where(d => d.EmployeeID == employeeId && !d.IsDeleted)
                .Select(d => d.DocumentName)
                .ToListAsync();
        }

        private static bool HasMatchingDocument(IReadOnlyCollection<string> uploadedDocNames, string checklistName)
        {
            var target = checklistName?.Trim();
            if (string.IsNullOrWhiteSpace(target))
                return false;

            foreach (var raw in uploadedDocNames)
            {
                if (string.IsNullOrWhiteSpace(raw)) continue;
                var docName = raw.Trim();
                if (string.Equals(docName, target, StringComparison.OrdinalIgnoreCase) ||
                    docName.StartsWith($"{target} ", StringComparison.OrdinalIgnoreCase) ||
                    docName.StartsWith($"{target} (", StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }

            return false;
        }

        private async Task TryNotifyAdminsAndHrOnCompletionAsync(OnboardingModel onboarding)
        {
            if (_notificationService == null)
                return;

            try
            {
                const string entityType = "OnboardingCompleted";
                var alreadyNotified = await _context.Tbl_Notifications
                    .AsNoTracking()
                    .AnyAsync(n => n.EntityType == entityType && n.EntityId == onboarding.ID);

                if (alreadyNotified)
                    return;

                var roleIds = await _context.Roles
                    .AsNoTracking()
                    .Where(r => r.Name == "Admin" || r.Name == "HR")
                    .Select(r => r.Id)
                    .ToListAsync();

                if (roleIds.Count == 0)
                    return;

                var recipientUserIds = await _context.UserRoles
                    .AsNoTracking()
                    .Where(ur => roleIds.Contains(ur.RoleId))
                    .Select(ur => ur.UserId)
                    .Distinct()
                    .ToListAsync();

                if (recipientUserIds.Count == 0)
                    return;

                var recipientEmployeeIds = await _context.Users
                    .AsNoTracking()
                    .Where(u => recipientUserIds.Contains(u.Id) &&
                                u.EmployeeId > 0 &&
                                u.EmployeeId != onboarding.EmployeeID)
                    .Select(u => u.EmployeeId)
                    .Distinct()
                    .ToListAsync();

                if (recipientEmployeeIds.Count == 0)
                    return;

                var employee = onboarding.Employee ?? await _context.Tbl_Employee
                    .AsNoTracking()
                    .Include(e => e.Department)
                    .FirstOrDefaultAsync(e => e.ID == onboarding.EmployeeID);

                var employeeName = FormatEmployeeName(employee);
                if (string.IsNullOrWhiteSpace(employeeName))
                    employeeName = $"Employee #{onboarding.EmployeeID}";

                var employeeCode = employee?.EmployeeCode;
                var codePart = !string.IsNullOrWhiteSpace(employeeCode) ? $" ({employeeCode})" : string.Empty;
                var deptName = employee?.Department?.DepartmentName;
                var deptPart = !string.IsNullOrWhiteSpace(deptName) ? $" - {deptName}" : string.Empty;

                var message =
                    $"Onboarding completed for {employeeName}{codePart}{deptPart}. All required documents and checklist items are submitted.";

                foreach (var recipientId in recipientEmployeeIds)
                {
                    await _notificationService.CreateNotificationAsync(recipientId, message, entityType, onboarding.ID);
                    if (_userConnectionService != null && _hubContext != null)
                    {
                        var connectionId = _userConnectionService.GetUserConnection(recipientId);
                        if (!string.IsNullOrEmpty(connectionId))
                        {
                            await _hubContext.Clients.Client(connectionId).SendAsync("ReceiveNotification", message);
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send onboarding completion notifications for Onboarding ID {OnboardingId}.", onboarding.ID);
            }
        }

        private static string FormatEmployeeName(Employee? employee)
        {
            if (employee == null) return string.Empty;
            return string.Join(" ", new[] { employee.FirstName, employee.MiddleName, employee.LastName }
                .Where(p => !string.IsNullOrWhiteSpace(p) && p != "null"));
        }

        private static OnboardingSummaryDto MapToSummaryDto(OnboardingModel o)
        {
            var activeItems = o.ChecklistItems.Where(ci => !ci.IsDeleted).ToList();
            return new OnboardingSummaryDto
            {
                ID = o.ID,
                EmployeeID = o.EmployeeID,
                EmployeeCode = o.Employee?.EmployeeCode ?? string.Empty,
                EmployeeName = FormatEmployeeName(o.Employee),
                EmailAddress = o.Employee?.EmailAddress,
                MobileNumber = o.Employee?.MobileNumber,
                DepartmentName = o.Employee?.Department?.DepartmentName,
                DesignationName = o.Employee?.Designation?.DesignationName,
                WorkLocationName = o.Employee?.WorkLocation?.LocationName,
                JoiningDate = o.JoiningDate,
                OfferAcceptedDate = o.OfferAcceptedDate,
                ProbationEndDate = o.ProbationEndDate,
                Status = o.Status,
                Progress = o.Progress,
                Remarks = o.Remarks,
                TotalChecklistItems = activeItems.Count,
                CompletedChecklistItems = activeItems.Count(ci => ci.IsCompleted),
                CreatedDate = o.CreatedDate,
                UpdatedDate = o.UpdatedDate
            };
        }

        private static OnboardingDetailDto MapToDetailDto(OnboardingModel o, IReadOnlyCollection<string> uploadedDocNames)
        {
            var activeItems = o.ChecklistItems
                .Where(ci => !ci.IsDeleted)
                .OrderBy(ci => ci.ChecklistMaster?.Category ?? string.Empty)
                .ThenBy(ci => ci.ChecklistMaster?.ChecklistName ?? string.Empty)
                .Select(ci =>
                {
                    var checklistName = ci.ChecklistMaster?.ChecklistName ?? $"Checklist #{ci.ChecklistMasterID}";
                    var requiresDoc = ci.ChecklistMaster?.RequiresDocument ?? false;
                    return new EmployeeOnboardingChecklistItemDto
                    {
                        ID = ci.ID,
                        OnboardingID = ci.OnboardingID,
                        ChecklistMasterID = ci.ChecklistMasterID,
                        ChecklistName = checklistName,
                        Category = ci.ChecklistMaster?.Category ?? string.Empty,
                        Description = ci.ChecklistMaster?.Description,
                        IsMandatory = ci.ChecklistMaster?.IsMandatory ?? true,
                        RequiresDocument = requiresDoc,
                        HasUploadedDocument = requiresDoc && HasMatchingDocument(uploadedDocNames, checklistName),
                        IsCompleted = ci.IsCompleted,
                        CompletedDate = ci.CompletedDate,
                        Remarks = ci.Remarks
                    };
                })
                .ToList();

            return new OnboardingDetailDto
            {
                ID = o.ID,
                EmployeeID = o.EmployeeID,
                EmployeeCode = o.Employee?.EmployeeCode ?? string.Empty,
                EmployeeName = FormatEmployeeName(o.Employee),
                EmailAddress = o.Employee?.EmailAddress,
                MobileNumber = o.Employee?.MobileNumber,
                DepartmentName = o.Employee?.Department?.DepartmentName,
                DesignationName = o.Employee?.Designation?.DesignationName,
                WorkLocationName = o.Employee?.WorkLocation?.LocationName,
                ReportingToName = o.Employee?.ReportingToManager != null
                    ? FormatEmployeeName(o.Employee.ReportingToManager)
                    : null,
                JoiningDate = o.JoiningDate,
                OfferAcceptedDate = o.OfferAcceptedDate,
                ProbationEndDate = o.ProbationEndDate,
                Status = o.Status,
                Progress = o.Progress,
                Remarks = o.Remarks,
                TotalChecklistItems = activeItems.Count,
                CompletedChecklistItems = activeItems.Count(ci => ci.IsCompleted),
                CreatedDate = o.CreatedDate,
                UpdatedDate = o.UpdatedDate,
                ChecklistItems = activeItems
            };
        }
    }
}

using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.AssetMaster;
using PayrollManagementAPI.DTO.EmployeeAsset;
using CompanyPlatform.CRM.Services.ActivityLog;
using PayrollManagementAPI.Services.AssetMaster;
using CompanyPlatform.CRM.Services.Notification;
using EmployeeAssetModel = CompanyPlatform.Core.Models.CRM.EmployeeAsset;

namespace PayrollManagementAPI.Services.EmployeeAsset
{
    public static class EmployeeAllocationStatuses
    {
        public const string Allocated = "Allocated";
        public const string Returned = "Returned";
        public const string Lost = "Lost";
    }

    public class EmployeeAssetService : IEmployeeAssetService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<EmployeeAssetService> _logger;
        private readonly IActivityLogService? _activityLogService;
        private readonly INotificationService? _notificationService;
        private readonly IUserConnectionService? _userConnectionService;
        private readonly IHubContext<NotificationHub>? _hubContext;

        public EmployeeAssetService(
            ApplicationDBContext context,
            ILogger<EmployeeAssetService> logger,
            IActivityLogService? activityLogService = null,
            INotificationService? notificationService = null,
            IUserConnectionService? userConnectionService = null,
            IHubContext<NotificationHub>? hubContext = null)
        {
            _context = context;
            _logger = logger;
            _activityLogService = activityLogService;
            _notificationService = notificationService;
            _userConnectionService = userConnectionService;
            _hubContext = hubContext;
        }

        public async Task<EmployeeAssetDto> AssignAssetAsync(CreateEmployeeAssetDto dto, ClaimsPrincipal user)
        {
            if (dto == null)
                throw new ArgumentException("Request payload is required.");

            if (!dto.AllocationDate.HasValue || dto.AllocationDate.Value == default)
                throw new ArgumentException("Allocation Date is required.");

            var allocationDate = dto.AllocationDate.Value.Date;
            var expectedReturnDate = dto.ExpectedReturnDate?.Date;

            if (expectedReturnDate.HasValue && expectedReturnDate.Value < allocationDate)
                throw new ArgumentException("Expected return date cannot be earlier than allocation date.");

            var remarks = dto.Remarks?.Trim();
            if (remarks != null && remarks.Length > 2000)
                throw new ArgumentException("Remarks cannot exceed 2000 characters.");

            var actor = ExtractActorIdentity(user);

            await using var transaction = await _context.Database.BeginTransactionAsync();

            var employee = await _context.Tbl_Employee
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.ID == dto.EmployeeID && x.IsActive && !x.IsDeleted);

            if (employee == null)
                throw new ArgumentException("Employee not found, inactive, or deleted.");

            var asset = await _context.Tbl_AssetMasters
                .FirstOrDefaultAsync(x => x.AssetID == dto.AssetID && !x.IsDeleted);

            if (asset == null)
                throw new ArgumentException("Asset not found.");

            if (!asset.IsActive)
                throw new InvalidOperationException("Asset is inactive.");

            if (asset.AssetStatus != AssetMasterStatuses.Available)
                throw new InvalidOperationException($"Asset is currently '{asset.AssetStatus}' and not available for allocation.");

            bool alreadyAllocated = await _context.Tbl_EmployeeAssets
                .AnyAsync(ea => ea.AssetID == dto.AssetID &&
                                ea.AllocationStatus == EmployeeAllocationStatuses.Allocated &&
                                !ea.IsDeleted);

            if (alreadyAllocated)
                throw new InvalidOperationException("Asset already has an active allocation.");

            bool hasPreviousAllocations = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .AnyAsync(ea => ea.AssetID == dto.AssetID && !ea.IsDeleted);

            var nowUtc = DateTime.UtcNow;
            var employeeAsset = new EmployeeAssetModel
            {
                EmployeeID = dto.EmployeeID,
                AssetID = dto.AssetID,
                AllocationDate = allocationDate,
                ExpectedReturnDate = expectedReturnDate,
                AllocationStatus = EmployeeAllocationStatuses.Allocated,
                Remarks = string.IsNullOrWhiteSpace(remarks) ? null : remarks,
                AssignedByUserId = actor.UserId,
                AssignedByEmployeeId = actor.EmployeeId,
                AssignedByName = actor.DisplayName,
                CreatedDate = nowUtc,
                IsDeleted = false
            };

            _context.Tbl_EmployeeAssets.Add(employeeAsset);

            var previousAssetStatus = asset.AssetStatus;
            asset.AssetStatus = AssetMasterStatuses.Allocated;
            asset.UpdatedDate = nowUtc;

            try
            {
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (DbUpdateException ex)
            {
                await transaction.RollbackAsync();
                _logger.LogWarning(ex, "Concurrency conflict assigning AssetID {AssetId}.", dto.AssetID);
                throw new InvalidOperationException("Asset is already allocated or was modified by another request.");
            }

            var empName = $"{employee.FirstName} {employee.LastName}".Trim();
            var logDesc = hasPreviousAllocations
                ? $"Reassigned asset {asset.AssetCode} ({asset.AssetName}) to {empName} (EmpID: {employee.ID}). Status: {previousAssetStatus} -> {asset.AssetStatus}. Allocation ID: {employeeAsset.EmployeeAssetID}."
                : $"Assigned asset {asset.AssetCode} ({asset.AssetName}) to {empName} (EmpID: {employee.ID}). Status: {previousAssetStatus} -> {asset.AssetStatus}. Allocation ID: {employeeAsset.EmployeeAssetID}.";

            await TryLogActivityAsync("Assign", logDesc, employeeAsset.EmployeeAssetID, actor);
            await TryNotifyEmployeeAsync(
                employee.ID,
                $"Asset {asset.AssetCode} ({asset.AssetName}) has been allocated to you on {allocationDate:dd MMM yyyy}.",
                employeeAsset.EmployeeAssetID);

            return (await GetByIdAsync(employeeAsset.EmployeeAssetID))!;
        }

        public async Task<EmployeeAssetDto?> ReturnAssetAsync(
            int employeeAssetId,
            ReturnEmployeeAssetDto dto,
            ClaimsPrincipal user)
        {
            if (employeeAssetId <= 0)
                throw new ArgumentException("Valid EmployeeAssetID is required.");

            if (dto == null)
                throw new ArgumentException("Request payload is required.");

            if (!dto.ActualReturnDate.HasValue || dto.ActualReturnDate.Value == default)
                throw new ArgumentException("Actual Return Date is required.");

            var actualReturnDate = dto.ActualReturnDate.Value.Date;
            var rawCondition = dto.ReturnCondition?.Trim() ?? string.Empty;
            bool isUsable = rawCondition.Equals("Available", StringComparison.OrdinalIgnoreCase) ||
                            rawCondition.Equals("Good", StringComparison.OrdinalIgnoreCase);
            bool isDamaged = rawCondition.Equals("Under Repair", StringComparison.OrdinalIgnoreCase) ||
                             rawCondition.Equals("Damaged", StringComparison.OrdinalIgnoreCase);

            if (!isUsable && !isDamaged)
                throw new ArgumentException("Invalid return condition. Allowed values: Available (Good) or Under Repair (Damaged).");

            var returnRemarks = dto.ReturnRemarks?.Trim();
            if (isDamaged && string.IsNullOrWhiteSpace(returnRemarks))
                throw new ArgumentException("Return remarks are required when returning a damaged asset.");

            if (returnRemarks != null && returnRemarks.Length > 2000)
                throw new ArgumentException("Return remarks cannot exceed 2000 characters.");

            var actor = ExtractActorIdentity(user);

            await using var transaction = await _context.Database.BeginTransactionAsync();

            var allocation = await _context.Tbl_EmployeeAssets
                .Include(ea => ea.Asset)
                .Include(ea => ea.Employee)
                .FirstOrDefaultAsync(ea => ea.EmployeeAssetID == employeeAssetId && !ea.IsDeleted);

            if (allocation == null)
                return null;

            if (allocation.AllocationStatus != EmployeeAllocationStatuses.Allocated)
                throw new InvalidOperationException($"Allocation is already '{allocation.AllocationStatus}' and cannot be returned.");

            if (actualReturnDate < allocation.AllocationDate.Date)
                throw new ArgumentException("Actual Return Date cannot be earlier than Allocation Date.");

            var nowUtc = DateTime.UtcNow;
            var prevAssetStatus = allocation.Asset.AssetStatus;
            var targetAssetStatus = isDamaged ? AssetMasterStatuses.UnderRepair : AssetMasterStatuses.Available;

            allocation.AllocationStatus = EmployeeAllocationStatuses.Returned;
            allocation.ReturnedDate = actualReturnDate;
            allocation.ReturnCondition = isDamaged ? "Damaged" : "Good";
            allocation.ReturnRemarks = string.IsNullOrWhiteSpace(returnRemarks) ? null : returnRemarks;
            allocation.ReturnedByUserId = actor.UserId;
            allocation.ReturnedByEmployeeId = actor.EmployeeId;
            allocation.ReturnedByName = actor.DisplayName;
            allocation.UpdatedDate = nowUtc;

            allocation.Asset.AssetStatus = targetAssetStatus;
            allocation.Asset.UpdatedDate = nowUtc;

            try
            {
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (DbUpdateConcurrencyException ex)
            {
                await transaction.RollbackAsync();
                _logger.LogWarning(ex, "Concurrency conflict returning EmployeeAssetID {Id}.", employeeAssetId);
                throw new InvalidOperationException("The allocation was modified by another request. Please refresh and try again.");
            }

            var empName = allocation.Employee != null
                ? $"{allocation.Employee.FirstName} {allocation.Employee.LastName}".Trim()
                : $"Employee {allocation.EmployeeID}";

            var actionName = isDamaged ? "DamagedReturn" : "Return";
            var desc = $"Returned asset {allocation.Asset.AssetCode} ({allocation.Asset.AssetName}) from {empName} (EmpID: {allocation.EmployeeID}). Condition: {allocation.ReturnCondition}. Asset status: {prevAssetStatus} -> {targetAssetStatus}. Allocation ID: {allocation.EmployeeAssetID}.";

            await TryLogActivityAsync(actionName, desc, allocation.EmployeeAssetID, actor);
            await TryNotifyEmployeeAsync(
                allocation.EmployeeID,
                $"Your return of asset {allocation.Asset.AssetCode} ({allocation.Asset.AssetName}) was recorded ({allocation.ReturnCondition}).",
                allocation.EmployeeAssetID);

            return await GetByIdAsync(allocation.EmployeeAssetID);
        }

        public async Task<EmployeeAssetDto?> CloseLostAssetAsync(
            int employeeAssetId,
            CloseLostEmployeeAssetDto dto,
            ClaimsPrincipal user)
        {
            if (employeeAssetId <= 0)
                throw new ArgumentException("Valid EmployeeAssetID is required.");

            if (dto == null)
                throw new ArgumentException("Request payload is required.");

            if (!dto.ClosureDate.HasValue || dto.ClosureDate.Value == default)
                throw new ArgumentException("Closure Date is required.");

            var closureDate = dto.ClosureDate.Value.Date;
            var lossReason = dto.LossReason?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(lossReason))
                throw new ArgumentException("Loss reason is required.");

            if (lossReason.Length > 1000)
                throw new ArgumentException("Loss reason cannot exceed 1000 characters.");

            var actor = ExtractActorIdentity(user);

            await using var transaction = await _context.Database.BeginTransactionAsync();

            var allocation = await _context.Tbl_EmployeeAssets
                .Include(ea => ea.Asset)
                .Include(ea => ea.Employee)
                .FirstOrDefaultAsync(ea => ea.EmployeeAssetID == employeeAssetId && !ea.IsDeleted);

            if (allocation == null)
                return null;

            if (allocation.AllocationStatus != EmployeeAllocationStatuses.Allocated)
                throw new InvalidOperationException($"Allocation is already '{allocation.AllocationStatus}' and cannot be closed as Lost.");

            if (closureDate < allocation.AllocationDate.Date)
                throw new ArgumentException("Closure Date cannot be earlier than Allocation Date.");

            var nowUtc = DateTime.UtcNow;
            var prevAssetStatus = allocation.Asset.AssetStatus;

            allocation.AllocationStatus = EmployeeAllocationStatuses.Lost;
            allocation.ReturnCondition = "Lost";
            allocation.ReturnedDate = null; // Never set a false physical return date for lost assets
            allocation.ClosureDate = closureDate;
            allocation.LossReason = lossReason;
            allocation.ReturnRemarks = lossReason;
            allocation.ReturnedByUserId = actor.UserId;
            allocation.ReturnedByEmployeeId = actor.EmployeeId;
            allocation.ReturnedByName = actor.DisplayName;
            allocation.UpdatedDate = nowUtc;

            allocation.Asset.AssetStatus = AssetMasterStatuses.Lost;
            allocation.Asset.UpdatedDate = nowUtc;

            try
            {
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (DbUpdateConcurrencyException ex)
            {
                await transaction.RollbackAsync();
                _logger.LogWarning(ex, "Concurrency conflict closing lost EmployeeAssetID {Id}.", employeeAssetId);
                throw new InvalidOperationException("The allocation was modified by another request. Please refresh and try again.");
            }

            var empName = allocation.Employee != null
                ? $"{allocation.Employee.FirstName} {allocation.Employee.LastName}".Trim()
                : $"Employee {allocation.EmployeeID}";

            var desc = $"Closed allocation ID {allocation.EmployeeAssetID} as Lost for asset {allocation.Asset.AssetCode} ({allocation.Asset.AssetName}) assigned to {empName} (EmpID: {allocation.EmployeeID}). Asset status: {prevAssetStatus} -> {AssetMasterStatuses.Lost}. Reason: {lossReason}";

            await TryLogActivityAsync("LostClosure", desc, allocation.EmployeeAssetID, actor);
            await TryNotifyEmployeeAsync(
                allocation.EmployeeID,
                $"Allocation for asset {allocation.Asset.AssetCode} ({allocation.Asset.AssetName}) was closed as Lost.",
                allocation.EmployeeAssetID);

            return await GetByIdAsync(allocation.EmployeeAssetID);
        }

        public async Task<List<EmployeeAssetDto>> GetAllAsync()
        {
            return await GetAllocationHistoryAsync();
        }

        public async Task<List<EmployeeAssetDto>> GetActiveAllocationsAsync()
        {
            return await GetAllocationHistoryAsync(status: EmployeeAllocationStatuses.Allocated);
        }

        public async Task<EmployeeAssetDto?> GetByIdAsync(int employeeAssetId)
        {
            if (employeeAssetId <= 0) return null;

            var x = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .Include(e => e.Employee).ThenInclude(emp => emp.Department)
                .Include(e => e.Asset)
                .FirstOrDefaultAsync(e => e.EmployeeAssetID == employeeAssetId && !e.IsDeleted);

            return x == null ? null : MapToDto(x, GetBusinessToday());
        }

        public async Task<List<EmployeeAssetDto>> GetEmployeeAssetsAsync(int employeeId)
        {
            return await GetAllocationHistoryAsync(employeeId: employeeId);
        }

        public async Task<List<MyEmployeeAssetDto>> GetMyAssetsAsync(int employeeId)
        {
            var today = GetBusinessToday();

            var items = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .Include(ea => ea.Asset)
                .Where(ea => ea.EmployeeID == employeeId &&
                             ea.AllocationStatus == EmployeeAllocationStatuses.Allocated &&
                             !ea.IsDeleted)
                .OrderByDescending(ea => ea.AllocationDate)
                .ToListAsync();

            return items.Select(x => new MyEmployeeAssetDto
            {
                EmployeeAssetID = x.EmployeeAssetID,
                AssetID = x.AssetID,
                AssetCode = x.Asset.AssetCode,
                AssetName = x.Asset.AssetName,
                Category = x.Asset.Category,
                Brand = x.Asset.Brand,
                Model = x.Asset.Model,
                SerialNumber = x.Asset.SerialNumber,
                AllocationDate = x.AllocationDate,
                ExpectedReturnDate = x.ExpectedReturnDate,
                AllocationStatus = x.AllocationStatus,
                Remarks = x.Remarks,
                IsOverdue = x.ExpectedReturnDate.HasValue && x.ExpectedReturnDate.Value.Date < today
            }).ToList();
        }

        public async Task<List<EmployeeAssetDto>> GetAssetAllocationHistoryAsync(int assetId)
        {
            return await GetAllocationHistoryAsync(assetId: assetId);
        }

        public async Task<List<EmployeeAssetDto>> GetAllocationHistoryAsync(
            int? employeeId = null,
            int? assetId = null,
            string? search = null,
            string? status = null,
            DateTime? fromDate = null,
            DateTime? toDate = null,
            DateTime? returnFromDate = null,
            DateTime? returnToDate = null,
            bool? isOverdue = null)
        {
            var today = GetBusinessToday();

            var query = _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .Include(x => x.Employee).ThenInclude(emp => emp.Department)
                .Include(x => x.Asset)
                .Where(x => !x.IsDeleted);

            if (employeeId.HasValue && employeeId.Value > 0)
            {
                query = query.Where(x => x.EmployeeID == employeeId.Value);
            }

            if (assetId.HasValue && assetId.Value > 0)
            {
                query = query.Where(x => x.AssetID == assetId.Value);
            }

            if (!string.IsNullOrWhiteSpace(status))
            {
                var st = status.Trim();
                query = query.Where(x => x.AllocationStatus == st);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(x =>
                    x.Asset.AssetCode.Contains(term) ||
                    x.Asset.AssetName.Contains(term) ||
                    (x.Employee.EmployeeCode != null && x.Employee.EmployeeCode.Contains(term)) ||
                    x.Employee.FirstName.Contains(term) ||
                    x.Employee.LastName.Contains(term));
            }

            if (fromDate.HasValue)
            {
                var f = fromDate.Value.Date;
                query = query.Where(x => x.AllocationDate >= f);
            }

            if (toDate.HasValue)
            {
                var t = toDate.Value.Date;
                query = query.Where(x => x.AllocationDate <= t);
            }

            if (returnFromDate.HasValue)
            {
                var rf = returnFromDate.Value.Date;
                query = query.Where(x =>
                    (x.ReturnedDate != null && x.ReturnedDate >= rf) ||
                    (x.ClosureDate != null && x.ClosureDate >= rf));
            }

            if (returnToDate.HasValue)
            {
                var rt = returnToDate.Value.Date;
                query = query.Where(x =>
                    (x.ReturnedDate != null && x.ReturnedDate <= rt) ||
                    (x.ClosureDate != null && x.ClosureDate <= rt));
            }

            if (isOverdue.HasValue)
            {
                if (isOverdue.Value)
                {
                    query = query.Where(x =>
                        x.AllocationStatus == EmployeeAllocationStatuses.Allocated &&
                        x.ExpectedReturnDate != null &&
                        x.ExpectedReturnDate < today);
                }
                else
                {
                    query = query.Where(x =>
                        x.AllocationStatus != EmployeeAllocationStatuses.Allocated ||
                        x.ExpectedReturnDate == null ||
                        x.ExpectedReturnDate >= today);
                }
            }

            var data = await query
                .OrderByDescending(x => x.CreatedDate)
                .ThenByDescending(x => x.EmployeeAssetID)
                .ToListAsync();

            return data.Select(x => MapToDto(x, today)).ToList();
        }

        public async Task<List<AssetMasterDto>> GetAvailableAssetsForAllocationAsync()
        {
            var assets = await _context.Tbl_AssetMasters
                .AsNoTracking()
                .Where(a => !a.IsDeleted &&
                            a.IsActive &&
                            a.AssetStatus == AssetMasterStatuses.Available &&
                            !_context.Tbl_EmployeeAssets.Any(ea =>
                                ea.AssetID == a.AssetID &&
                                ea.AllocationStatus == EmployeeAllocationStatuses.Allocated &&
                                !ea.IsDeleted))
                .OrderBy(a => a.AssetName)
                .ToListAsync();

            return assets.Select(a => new AssetMasterDto
            {
                AssetID = a.AssetID,
                AssetCode = a.AssetCode,
                AssetName = a.AssetName,
                Category = a.Category,
                Brand = a.Brand,
                Model = a.Model,
                SerialNumber = a.SerialNumber,
                PurchaseDate = a.PurchaseDate,
                WarrantyExpiryDate = a.WarrantyExpiryDate,
                AssetStatus = a.AssetStatus,
                Remarks = a.Remarks,
                IsActive = a.IsActive,
                CreatedDate = a.CreatedDate,
                UpdatedDate = a.UpdatedDate
            }).ToList();
        }

        public async Task<List<EligibleEmployeeOptionDto>> GetEligibleEmployeesForAllocationAsync()
        {
            return await _context.Tbl_Employee
                .AsNoTracking()
                .Include(e => e.Department)
                .Where(e => e.IsActive && !e.IsDeleted)
                .OrderBy(e => e.FirstName)
                .ThenBy(e => e.LastName)
                .Select(e => new EligibleEmployeeOptionDto
                {
                    ID = e.ID,
                    EmployeeCode = e.EmployeeCode ?? string.Empty,
                    FullName = (e.FirstName + " " + e.LastName).Trim(),
                    DepartmentName = e.Department != null ? e.Department.DepartmentName : null
                })
                .ToListAsync();
        }

        public async Task<List<EmployeeAssetDropdownDto>> GetDropdownAsync()
        {
            return await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .Include(x => x.Employee)
                .Include(x => x.Asset)
                .Where(x => x.AllocationStatus == EmployeeAllocationStatuses.Allocated && !x.IsDeleted)
                .Select(x => new EmployeeAssetDropdownDto
                {
                    EmployeeAssetID = x.EmployeeAssetID,
                    EmployeeName = (x.Employee.FirstName + " " + x.Employee.LastName).Trim(),
                    AssetName = x.Asset.AssetName
                })
                .ToListAsync();
        }

        private static EmployeeAssetDto MapToDto(EmployeeAssetModel x, DateTime today)
        {
            bool overdue = x.AllocationStatus == EmployeeAllocationStatuses.Allocated &&
                           x.ExpectedReturnDate.HasValue &&
                           x.ExpectedReturnDate.Value.Date < today;

            return new EmployeeAssetDto
            {
                EmployeeAssetID = x.EmployeeAssetID,
                EmployeeID = x.EmployeeID,
                EmployeeCode = x.Employee?.EmployeeCode ?? string.Empty,
                EmployeeName = x.Employee != null
                    ? $"{x.Employee.FirstName} {x.Employee.LastName}".Trim()
                    : string.Empty,
                DepartmentName = x.Employee?.Department?.DepartmentName,

                AssetID = x.AssetID,
                AssetCode = x.Asset?.AssetCode ?? string.Empty,
                AssetName = x.Asset?.AssetName ?? string.Empty,
                Category = x.Asset?.Category ?? string.Empty,
                Brand = x.Asset?.Brand,
                Model = x.Asset?.Model,
                SerialNumber = x.Asset?.SerialNumber,
                CurrentAssetStatus = x.Asset?.AssetStatus ?? string.Empty,

                AllocationDate = x.AllocationDate,
                ExpectedReturnDate = x.ExpectedReturnDate,
                ActualReturnDate = x.ReturnedDate,
                ClosureDate = x.ClosureDate,

                AllocationStatus = x.AllocationStatus,
                ReturnCondition = x.ReturnCondition,

                Remarks = x.Remarks,
                ReturnRemarks = x.ReturnRemarks,
                LossReason = x.LossReason,

                AssignedByName = x.AssignedByName,
                ReturnedByName = x.ReturnedByName,

                IsOverdue = overdue,
                CreatedDate = x.CreatedDate,
                UpdatedDate = x.UpdatedDate
            };
        }

        private static DateTime GetBusinessToday()
        {
            var indiaTimeZone = TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
            return TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, indiaTimeZone).Date;
        }

        private static (string? UserId, int? EmployeeId, string DisplayName) ExtractActorIdentity(ClaimsPrincipal user)
        {
            var userId = user.FindFirstValue("UserId") ?? user.FindFirstValue(ClaimTypes.NameIdentifier);
            int? empId = int.TryParse(user.FindFirstValue("EmployeeId"), out var parsed) && parsed > 0 ? parsed : null;
            var firstName = user.FindFirstValue("FirstName") ?? string.Empty;
            var lastName = user.FindFirstValue("LastName") ?? string.Empty;
            var displayName = $"{firstName} {lastName}".Trim();
            if (string.IsNullOrWhiteSpace(displayName))
            {
                displayName = user.FindFirstValue(ClaimTypes.Email) ?? "System";
            }

            return (userId, empId, displayName);
        }

        private async Task TryLogActivityAsync(
            string action,
            string description,
            int referenceId,
            (string? UserId, int? EmployeeId, string DisplayName) actor)
        {
            if (_activityLogService == null) return;

            try
            {
                _logger.LogInformation(
                    "EmployeeAsset ActivityLog: {Action} - {Description} (RefId: {ReferenceId}, EmployeeId: {EmployeeId}, EmployeeName: {EmployeeName})",
                    action,
                    description,
                    referenceId,
                    actor.EmployeeId,
                    actor.DisplayName);
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to log ActivityLog for EmployeeAsset ID {Id}.", referenceId);
            }
        }

        private async Task TryNotifyEmployeeAsync(int employeeId, string message, int referenceId)
        {
            if (_notificationService == null) return;

            try
            {
                await _notificationService.CreateNotificationAsync(employeeId, message);
                if (_userConnectionService != null && _hubContext != null)
                {
                    var connectionId = _userConnectionService.GetUserConnection(employeeId);
                    if (!string.IsNullOrEmpty(connectionId))
                    {
                        await _hubContext.Clients.Client(connectionId).SendAsync("ReceiveNotification", message);
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send EmployeeAsset notification for ID {Id}.", referenceId);
            }
        }
    }
}

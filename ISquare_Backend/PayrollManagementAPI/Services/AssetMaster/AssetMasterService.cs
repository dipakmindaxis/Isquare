using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.AssetMaster;
using CompanyPlatform.CRM.Services.ActivityLog;
using AssetMasterModel = CompanyPlatform.Core.Models.CRM.AssetMaster;

namespace PayrollManagementAPI.Services.AssetMaster
{
    public static class AssetMasterStatuses
    {
        public const string Available = "Available";
        public const string Allocated = "Allocated";
        public const string UnderRepair = "Under Repair";
        public const string Lost = "Lost";
    }

    public class AssetMasterService : IAssetMasterService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<AssetMasterService> _logger;
        private readonly IActivityLogService? _activityLogService;

        public AssetMasterService(
            ApplicationDBContext context,
            ILogger<AssetMasterService> logger,
            IActivityLogService? activityLogService = null)
        {
            _context = context;
            _logger = logger;
            _activityLogService = activityLogService;
        }

        public async Task<IEnumerable<AssetMasterDto>> GetAllAssetsAsync(
            string? search = null,
            string? category = null,
            string? status = null)
        {
            _logger.LogInformation("Fetching assets with filters search={Search}, category={Category}, status={Status}.",
                search, category, status);

            var query = _context.Tbl_AssetMasters
                .AsNoTracking()
                .Where(a => !a.IsDeleted);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(a =>
                    a.AssetCode.Contains(term) ||
                    a.AssetName.Contains(term) ||
                    a.Category.Contains(term) ||
                    (a.Brand != null && a.Brand.Contains(term)) ||
                    (a.Model != null && a.Model.Contains(term)) ||
                    (a.SerialNumber != null && a.SerialNumber.Contains(term)));
            }

            if (!string.IsNullOrWhiteSpace(category))
            {
                var cat = category.Trim();
                query = query.Where(a => a.Category == cat);
            }

            if (!string.IsNullOrWhiteSpace(status))
            {
                var st = status.Trim();
                query = query.Where(a => a.AssetStatus == st);
            }

            var assets = await query
                .OrderByDescending(a => a.AssetID)
                .ToListAsync();

            if (assets.Count == 0)
            {
                return Enumerable.Empty<AssetMasterDto>();
            }

            var assetIds = assets.Select(a => a.AssetID).ToList();
            var activeAllocations = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .Include(ea => ea.Employee)
                .Where(ea => assetIds.Contains(ea.AssetID) &&
                             ea.AllocationStatus == AssetMasterStatuses.Allocated &&
                             !ea.IsDeleted)
                .ToDictionaryAsync(
                    ea => ea.AssetID,
                    ea => new CurrentAssetAllocationDto
                    {
                        EmployeeAssetID = ea.EmployeeAssetID,
                        EmployeeID = ea.EmployeeID,
                        EmployeeCode = ea.Employee != null ? ea.Employee.EmployeeCode ?? string.Empty : string.Empty,
                        EmployeeName = ea.Employee != null
                            ? $"{ea.Employee.FirstName} {ea.Employee.LastName}".Trim()
                            : string.Empty,
                        AllocationDate = ea.AllocationDate,
                        ExpectedReturnDate = ea.ExpectedReturnDate,
                        AllocationStatus = ea.AllocationStatus
                    });

            return assets.Select(a => MapToDto(a, activeAllocations.GetValueOrDefault(a.AssetID)));
        }

        public async Task<IEnumerable<AssetMasterDto>> GetAvailableAssetsAsync()
        {
            _logger.LogInformation("Fetching available active assets.");

            var assets = await _context.Tbl_AssetMasters
                .AsNoTracking()
                .Where(a => !a.IsDeleted &&
                            a.IsActive &&
                            a.AssetStatus == AssetMasterStatuses.Available &&
                            !_context.Tbl_EmployeeAssets.Any(ea =>
                                ea.AssetID == a.AssetID &&
                                ea.AllocationStatus == AssetMasterStatuses.Allocated &&
                                !ea.IsDeleted))
                .OrderBy(a => a.AssetName)
                .ToListAsync();

            return assets.Select(a => MapToDto(a, null));
        }

        public async Task<string> GetNextAssetCodePreviewAsync()
        {
            var connection = _context.Database.GetDbConnection();
            bool shouldClose = connection.State != ConnectionState.Open;
            if (shouldClose)
            {
                await connection.OpenAsync();
            }

            try
            {
                await using var command = connection.CreateCommand();
                command.CommandText = "SELECT CAST(current_value AS int) + CASE WHEN is_called = 1 THEN 1 ELSE 0 END FROM sys.sequences WHERE name = 'AssetCodeSeq'";
                command.Transaction = _context.Database.CurrentTransaction?.GetDbTransaction();
                var scalar = await command.ExecuteScalarAsync();
                int nextNumber = scalar != null && scalar != DBNull.Value
                    ? Convert.ToInt32(scalar)
                    : await GetMaxExistingAssetCodeNumberAsync() + 1;
                if (nextNumber <= 0)
                {
                    nextNumber = 1;
                }
                return FormatAssetCode(nextNumber);
            }
            finally
            {
                if (shouldClose)
                {
                    await connection.CloseAsync();
                }
            }
        }

        public async Task<AssetMasterDto?> GetAssetByIdAsync(int id)
        {
            if (id <= 0)
            {
                return null;
            }

            var asset = await _context.Tbl_AssetMasters
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.AssetID == id && !a.IsDeleted);

            if (asset == null)
            {
                return null;
            }

            var currentAllocation = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .Include(ea => ea.Employee)
                .Where(ea => ea.AssetID == id &&
                             ea.AllocationStatus == AssetMasterStatuses.Allocated &&
                             !ea.IsDeleted)
                .Select(ea => new CurrentAssetAllocationDto
                {
                    EmployeeAssetID = ea.EmployeeAssetID,
                    EmployeeID = ea.EmployeeID,
                    EmployeeCode = ea.Employee != null ? ea.Employee.EmployeeCode ?? string.Empty : string.Empty,
                    EmployeeName = ea.Employee != null
                        ? (ea.Employee.FirstName + " " + ea.Employee.LastName).Trim()
                        : string.Empty,
                    AllocationDate = ea.AllocationDate,
                    ExpectedReturnDate = ea.ExpectedReturnDate,
                    AllocationStatus = ea.AllocationStatus
                })
                .FirstOrDefaultAsync();

            return MapToDto(asset, currentAllocation);
        }

        public async Task<AssetMasterDto> CreateAssetAsync(CreateAssetMasterDto dto, ClaimsPrincipal user)
        {
            if (dto == null)
            {
                throw new ArgumentException("Request payload is required.");
            }

            var assetName = NormalizeRequiredText(dto.AssetName, "Asset name", 200);
            var category = NormalizeRequiredText(dto.Category, "Category", 100);
            var brand = NormalizeOptionalText(dto.Brand, 100);
            var model = NormalizeOptionalText(dto.Model, 100);
            var (serialNumber, normalizedSerial) = NormalizeSerialNumber(dto.SerialNumber);
            var remarks = NormalizeOptionalText(dto.Remarks, 2000);
            var purchaseDate = dto.PurchaseDate?.Date;
            var warrantyExpiryDate = dto.WarrantyExpiryDate?.Date;

            ValidateDates(purchaseDate, warrantyExpiryDate);

            if (normalizedSerial != null)
            {
                var duplicateSerial = await _context.Tbl_AssetMasters
                    .AsNoTracking()
                    .AnyAsync(a => a.SerialNumber != null && a.SerialNumber.Trim().ToUpper() == normalizedSerial);

                if (duplicateSerial)
                {
                    throw new InvalidOperationException($"Serial number '{serialNumber}' already exists.");
                }
            }

            var nextSeqValue = await GetNextAssetCodeSequenceValueAsync();

            var assetCode = FormatAssetCode(nextSeqValue);
            var now = DateTime.UtcNow;

            var entity = new AssetMasterModel
            {
                AssetCode = assetCode,
                AssetName = assetName,
                Category = category,
                Brand = brand,
                Model = model,
                SerialNumber = serialNumber,
                PurchaseDate = purchaseDate,
                WarrantyExpiryDate = warrantyExpiryDate,
                AssetStatus = AssetMasterStatuses.Available,
                Remarks = remarks,
                IsActive = true,
                IsDeleted = false,
                CreatedDate = now
            };

            _context.Tbl_AssetMasters.Add(entity);

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Unique constraint conflict while creating asset {AssetCode}.", assetCode);
                throw new InvalidOperationException(
                    normalizedSerial != null
                        ? "Asset could not be created due to a duplicate Asset Code or Serial Number."
                        : "Asset could not be created due to a duplicate Asset Code.");
            }

            await TryLogActivityAsync(
                "Create",
                $"Created asset {entity.AssetCode} ({entity.AssetName}).",
                entity.AssetID,
                user);

            return MapToDto(entity, null);
        }

        public async Task<AssetMasterDto?> UpdateAssetAsync(int id, UpdateAssetMasterDto dto, ClaimsPrincipal user)
        {
            if (id <= 0)
            {
                throw new ArgumentException("Valid Asset ID is required.");
            }

            if (dto == null)
            {
                throw new ArgumentException("Request payload is required.");
            }

            var entity = await _context.Tbl_AssetMasters
                .FirstOrDefaultAsync(a => a.AssetID == id && !a.IsDeleted);

            if (entity == null)
            {
                return null;
            }

            var assetName = NormalizeRequiredText(dto.AssetName, "Asset name", 200);
            var category = NormalizeRequiredText(dto.Category, "Category", 100);
            var brand = NormalizeOptionalText(dto.Brand, 100);
            var model = NormalizeOptionalText(dto.Model, 100);
            var (serialNumber, normalizedSerial) = NormalizeSerialNumber(dto.SerialNumber);
            var remarks = NormalizeOptionalText(dto.Remarks, 2000);
            var purchaseDate = dto.PurchaseDate?.Date;
            var warrantyExpiryDate = dto.WarrantyExpiryDate?.Date;

            ValidateDates(purchaseDate, warrantyExpiryDate);

            bool hasActiveAllocation = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .AnyAsync(ea => ea.AssetID == id &&
                                ea.AllocationStatus == AssetMasterStatuses.Allocated &&
                                !ea.IsDeleted);

            if ((hasActiveAllocation || entity.AssetStatus == AssetMasterStatuses.Allocated) &&
                !string.Equals(entity.SerialNumber?.Trim().ToUpperInvariant(), normalizedSerial, StringComparison.Ordinal))
            {
                throw new InvalidOperationException(
                    "Serial number cannot be modified while the asset has an active allocation.");
            }

            if (normalizedSerial != null)
            {
                var duplicateSerial = await _context.Tbl_AssetMasters
                    .AsNoTracking()
                    .AnyAsync(a => a.AssetID != id && a.SerialNumber != null && a.SerialNumber.Trim().ToUpper() == normalizedSerial);

                if (duplicateSerial)
                {
                    throw new InvalidOperationException($"Serial number '{serialNumber}' already exists.");
                }
            }

            entity.AssetName = assetName;
            entity.Category = category;
            entity.Brand = brand;
            entity.Model = model;
            entity.SerialNumber = serialNumber;
            entity.PurchaseDate = purchaseDate;
            entity.WarrantyExpiryDate = warrantyExpiryDate;
            entity.Remarks = remarks;
            entity.UpdatedDate = DateTime.UtcNow;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException ex)
            {
                _logger.LogWarning(ex, "Concurrency conflict updating asset ID {AssetId}.", id);
                throw new InvalidOperationException("The asset was modified by another user. Please refresh and try again.");
            }
            catch (DbUpdateException ex)
            {
                _logger.LogWarning(ex, "Unique constraint conflict updating asset ID {AssetId}.", id);
                throw new InvalidOperationException("Serial number already exists.");
            }

            await TryLogActivityAsync(
                "Update",
                $"Updated asset {entity.AssetCode} ({entity.AssetName}).",
                entity.AssetID,
                user);

            return await GetAssetByIdAsync(entity.AssetID);
        }

        public async Task<AssetMasterDto?> UpdateAssetStatusAsync(int id, UpdateAssetStatusDto dto, ClaimsPrincipal user)
        {
            if (id <= 0)
            {
                throw new ArgumentException("Valid Asset ID is required.");
            }

            if (dto == null)
            {
                throw new ArgumentException("Request payload is required.");
            }

            var targetStatus = dto.Status?.Trim() ?? string.Empty;
            var remarks = NormalizeRequiredText(dto.Remarks, "Remarks", 1000);

            if (targetStatus != AssetMasterStatuses.Available &&
                targetStatus != AssetMasterStatuses.Allocated &&
                targetStatus != AssetMasterStatuses.UnderRepair &&
                targetStatus != AssetMasterStatuses.Lost)
            {
                throw new ArgumentException("Invalid asset status. Allowed values: Available, Allocated, Under Repair, Lost.");
            }

            var entity = await _context.Tbl_AssetMasters
                .FirstOrDefaultAsync(a => a.AssetID == id && !a.IsDeleted);

            if (entity == null)
            {
                return null;
            }

            bool hasActiveAllocation = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .AnyAsync(ea => ea.AssetID == id &&
                                ea.AllocationStatus == AssetMasterStatuses.Allocated &&
                                !ea.IsDeleted);

            if (hasActiveAllocation || entity.AssetStatus == AssetMasterStatuses.Allocated || targetStatus == AssetMasterStatuses.Allocated)
            {
                throw new InvalidOperationException(
                    "Status transitions involving 'Allocated' must be performed through the Employee Asset allocation/return workflow.");
            }

            var previousStatus = entity.AssetStatus;
            bool isAllowedTransition =
                (previousStatus == AssetMasterStatuses.Available &&
                 (targetStatus == AssetMasterStatuses.UnderRepair || targetStatus == AssetMasterStatuses.Lost)) ||
                (previousStatus == AssetMasterStatuses.UnderRepair && targetStatus == AssetMasterStatuses.Available) ||
                (previousStatus == AssetMasterStatuses.Lost && targetStatus == AssetMasterStatuses.Available);

            if (!isAllowedTransition)
            {
                throw new InvalidOperationException(
                    $"Transition from '{previousStatus}' to '{targetStatus}' is not permitted.");
            }

            entity.AssetStatus = targetStatus;
            entity.Remarks = remarks;
            entity.UpdatedDate = DateTime.UtcNow;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException ex)
            {
                _logger.LogWarning(ex, "Concurrency conflict changing status for asset ID {AssetId}.", id);
                throw new InvalidOperationException("The asset was modified by another user. Please refresh and try again.");
            }

            await TryLogActivityAsync(
                "StatusChange",
                $"Changed asset {entity.AssetCode} status from '{previousStatus}' to '{targetStatus}'. Reason: {remarks}",
                entity.AssetID,
                user);

            return await GetAssetByIdAsync(entity.AssetID);
        }

        public async Task<bool> DeleteAssetAsync(int id, ClaimsPrincipal user)
        {
            if (id <= 0)
            {
                throw new ArgumentException("Valid Asset ID is required.");
            }

            var entity = await _context.Tbl_AssetMasters
                .FirstOrDefaultAsync(a => a.AssetID == id && !a.IsDeleted);

            if (entity == null)
            {
                return false;
            }

            bool hasActiveAllocation = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .AnyAsync(ea => ea.AssetID == id &&
                                ea.AllocationStatus == AssetMasterStatuses.Allocated &&
                                !ea.IsDeleted);

            if (hasActiveAllocation || entity.AssetStatus == AssetMasterStatuses.Allocated)
            {
                throw new InvalidOperationException("Cannot delete an asset that currently has an active allocation.");
            }

            bool hasAllocationHistory = await _context.Tbl_EmployeeAssets
                .AsNoTracking()
                .AnyAsync(ea => ea.AssetID == id && !ea.IsDeleted);

            if (hasAllocationHistory)
            {
                throw new InvalidOperationException(
                    "Cannot delete an asset with historical allocation records. Archive/deactivate the asset instead.");
            }

            entity.IsDeleted = true;
            entity.IsActive = false;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            await TryLogActivityAsync(
                "Delete",
                $"Soft-deleted asset {entity.AssetCode} ({entity.AssetName}).",
                entity.AssetID,
                user);

            return true;
        }

        private async Task<int> GetNextAssetCodeSequenceValueAsync()
        {
            var connection = _context.Database.GetDbConnection();
            bool shouldClose = connection.State != ConnectionState.Open;
            if (shouldClose)
            {
                await connection.OpenAsync();
            }

            try
            {
                var currentTransaction = _context.Database.CurrentTransaction?.GetDbTransaction();

                await using (var checkCmd = connection.CreateCommand())
                {
                    checkCmd.CommandText = "SELECT CASE WHEN OBJECT_ID(N'dbo.AssetCodeSeq', N'SO') IS NOT NULL THEN 1 ELSE 0 END";
                    checkCmd.Transaction = currentTransaction;
                    var existsScalar = await checkCmd.ExecuteScalarAsync();
                    bool sequenceExists = existsScalar != null && existsScalar != DBNull.Value && Convert.ToInt32(existsScalar) == 1;

                    if (sequenceExists)
                    {
                        await using var seqCmd = connection.CreateCommand();
                        seqCmd.CommandText = "SELECT NEXT VALUE FOR dbo.AssetCodeSeq";
                        seqCmd.Transaction = currentTransaction;
                        var scalar = await seqCmd.ExecuteScalarAsync();
                        return Convert.ToInt32(scalar);
                    }
                }

                int nextNumber = await GetMaxExistingAssetCodeNumberAsync() + 1;
                if (nextNumber <= 0)
                {
                    nextNumber = 1;
                }

                try
                {
                    await using var createCmd = connection.CreateCommand();
                    createCmd.CommandText = $"IF OBJECT_ID(N'dbo.AssetCodeSeq', N'SO') IS NULL CREATE SEQUENCE dbo.AssetCodeSeq AS INT START WITH {nextNumber} INCREMENT BY 1;";
                    createCmd.Transaction = currentTransaction;
                    await createCmd.ExecuteNonQueryAsync();

                    await using var seqCmd = connection.CreateCommand();
                    seqCmd.CommandText = "SELECT NEXT VALUE FOR dbo.AssetCodeSeq";
                    seqCmd.Transaction = currentTransaction;
                    var scalar = await seqCmd.ExecuteScalarAsync();
                    return Convert.ToInt32(scalar);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "dbo.AssetCodeSeq does not exist and could not be created; falling back to max AssetCode + 1.");
                    return nextNumber;
                }
            }
            finally
            {
                if (shouldClose)
                {
                    await connection.CloseAsync();
                }
            }
        }

        private async Task<int> GetMaxExistingAssetCodeNumberAsync()
        {
            var codes = await _context.Tbl_AssetMasters
                .AsNoTracking()
                .Select(a => a.AssetCode)
                .ToListAsync();

            int maxNumber = 0;
            foreach (var code in codes)
            {
                if (!string.IsNullOrWhiteSpace(code) &&
                    code.StartsWith("AST", StringComparison.OrdinalIgnoreCase) &&
                    int.TryParse(code.Substring(3), out int parsed) &&
                    parsed > maxNumber)
                {
                    maxNumber = parsed;
                }
            }

            return maxNumber;
        }

        private static string FormatAssetCode(int sequenceNumber)
        {
            return sequenceNumber <= 9999
                ? $"AST{sequenceNumber:D4}"
                : $"AST{sequenceNumber}";
        }

        private static string NormalizeRequiredText(string? value, string fieldName, int maxLength)
        {
            var trimmed = value?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(trimmed))
            {
                throw new ArgumentException($"{fieldName} is required and cannot be empty or whitespace.");
            }

            if (trimmed.Length > maxLength)
            {
                throw new ArgumentException($"{fieldName} cannot exceed {maxLength} characters.");
            }

            return trimmed;
        }

        private static string? NormalizeOptionalText(string? value, int maxLength)
        {
            var trimmed = value?.Trim();
            if (string.IsNullOrWhiteSpace(trimmed))
            {
                return null;
            }

            if (trimmed.Length > maxLength)
            {
                throw new ArgumentException($"Field value cannot exceed {maxLength} characters.");
            }

            return trimmed;
        }

        private static (string? SerialNumber, string? NormalizedSerialNumber) NormalizeSerialNumber(string? value)
        {
            var trimmed = value?.Trim();
            if (string.IsNullOrWhiteSpace(trimmed))
            {
                return (null, null);
            }

            if (trimmed.Length > 100)
            {
                throw new ArgumentException("Serial number cannot exceed 100 characters.");
            }

            return (trimmed, trimmed.ToUpperInvariant());
        }

        private static void ValidateDates(DateTime? purchaseDate, DateTime? warrantyExpiryDate)
        {
            if (purchaseDate.HasValue && warrantyExpiryDate.HasValue && warrantyExpiryDate.Value < purchaseDate.Value)
            {
                throw new ArgumentException("Warranty expiry date cannot be earlier than purchase date.");
            }
        }

        private static AssetMasterDto MapToDto(AssetMasterModel entity, CurrentAssetAllocationDto? currentAllocation)
        {
            return new AssetMasterDto
            {
                AssetID = entity.AssetID,
                AssetCode = entity.AssetCode,
                AssetName = entity.AssetName,
                Category = entity.Category,
                Brand = entity.Brand,
                Model = entity.Model,
                SerialNumber = entity.SerialNumber,
                PurchaseDate = entity.PurchaseDate,
                WarrantyExpiryDate = entity.WarrantyExpiryDate,
                AssetStatus = entity.AssetStatus,
                Remarks = entity.Remarks,
                IsActive = entity.IsActive,
                CreatedDate = entity.CreatedDate,
                UpdatedDate = entity.UpdatedDate,
                CurrentAllocation = currentAllocation
            };
        }

        private async Task TryLogActivityAsync(string action, string description, int assetId, ClaimsPrincipal user)
        {
            if (_activityLogService == null)
            {
                return;
            }

            try
            {
                _ = int.TryParse(user.FindFirstValue("EmployeeId"), out var empId);
                var firstName = user.FindFirstValue("FirstName") ?? string.Empty;
                var lastName = user.FindFirstValue("LastName") ?? string.Empty;
                var fullName = $"{firstName} {lastName}".Trim();
                if (string.IsNullOrWhiteSpace(fullName))
                {
                    fullName = user.FindFirstValue(ClaimTypes.Email) ?? "System";
                }

                _logger.LogInformation(
                    "AssetMaster ActivityLog: {Action} - {Description} (AssetId: {AssetId}, EmployeeId: {EmployeeId}, EmployeeName: {EmployeeName})",
                    action,
                    description,
                    assetId,
                    empId > 0 ? empId : null,
                    fullName);
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to log ActivityLog for AssetMaster ID {AssetId}.", assetId);
            }
        }
    }
}


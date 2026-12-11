using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.StatutorySetting;
using CompanyPlatform.CRM.Services.ActivityLog;
using StatutorySettingModel = CompanyPlatform.Core.Models.HRMS.StatutorySetting;

namespace PayrollManagementAPI.Services.StatutorySetting
{
    public class StatutorySettingService : IStatutorySettingService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<StatutorySettingService> _logger;
        private readonly IActivityLogService? _activityLogService;

        public StatutorySettingService(
            ApplicationDBContext context,
            ILogger<StatutorySettingService> logger,
            IActivityLogService? activityLogService = null)
        {
            _context = context;
            _logger = logger;
            _activityLogService = activityLogService;
        }

        public static string NormalizeSettingName(string settingName) =>
            settingName.Trim().ToUpperInvariant();

        public async Task<IEnumerable<StatutorySettingDto>> GetAllSettingsAsync(
            string? search = null,
            DateOnly? effectiveAsOf = null,
            CancellationToken cancellationToken = default)
        {
            var query = _context.Tbl_StatutorySettings
                .AsNoTracking()
                .Where(s => !s.IsDeleted);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(s => s.SettingName.Contains(term));
            }

            if (effectiveAsOf.HasValue)
            {
                var cutoff = effectiveAsOf.Value.ToDateTime(TimeOnly.MinValue);
                query = query.Where(s => s.EffectiveDate <= cutoff);
            }

            var items = await query
                .OrderBy(s => s.SettingName)
                .ThenByDescending(s => s.EffectiveDate)
                .ThenByDescending(s => s.ID)
                .ToListAsync(cancellationToken);

            return items.Select(MapToDto);
        }

        public async Task<StatutorySettingDto?> GetSettingByIdAsync(
            int id,
            CancellationToken cancellationToken = default)
        {
            if (id <= 0)
            {
                return null;
            }

            var entity = await _context.Tbl_StatutorySettings
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.ID == id && !s.IsDeleted, cancellationToken);

            return entity == null ? null : MapToDto(entity);
        }

        public async Task<StatutorySettingServiceResult<StatutorySettingDto>> GetApplicableSettingAsync(
            string? name,
            DateOnly? asOfDate,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(name))
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(400, "Setting name is required.");
            }

            if (!asOfDate.HasValue)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(400, "A valid asOfDate is required.");
            }

            var normalizedName = NormalizeSettingName(name);
            if (normalizedName.Length > 100)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(400, "Setting name cannot exceed 100 characters.");
            }

            var targetDate = asOfDate.Value.ToDateTime(TimeOnly.MinValue);

            var entity = await _context.Tbl_StatutorySettings
                .AsNoTracking()
                .Where(s => !s.IsDeleted &&
                            s.NormalizedSettingName == normalizedName &&
                            s.EffectiveDate <= targetDate)
                .OrderByDescending(s => s.EffectiveDate)
                .ThenByDescending(s => s.ID)
                .FirstOrDefaultAsync(cancellationToken);

            if (entity == null)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(
                    404,
                    $"No applicable statutory setting found for '{name.Trim()}' as of {asOfDate.Value:yyyy-MM-dd}.");
            }

            return StatutorySettingServiceResult<StatutorySettingDto>.Ok(MapToDto(entity));
        }

        public async Task<StatutorySettingServiceResult<StatutorySettingDto>> CreateSettingAsync(
            CreateStatutorySettingDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default)
        {
            var validationError = ValidateInputs(dto.SettingName, dto.SettingValue, dto.EffectiveDate, out var trimmedName, out var normalizedName, out var trimmedValue, out var effectiveDate);
            if (validationError != null)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(400, validationError);
            }

            var duplicateExists = await _context.Tbl_StatutorySettings
                .AsNoTracking()
                .AnyAsync(s => !s.IsDeleted &&
                               s.NormalizedSettingName == normalizedName &&
                               s.EffectiveDate == effectiveDate,
                    cancellationToken);

            if (duplicateExists)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(
                    409,
                    $"An active statutory setting '{trimmedName}' with effective date {effectiveDate:yyyy-MM-dd} already exists.");
            }

            var entity = new StatutorySettingModel
            {
                SettingName = trimmedName,
                NormalizedSettingName = normalizedName,
                SettingValue = trimmedValue,
                EffectiveDate = effectiveDate,
                IsDeleted = false,
                CreatedDate = DateTime.UtcNow,
                UpdatedDate = null
            };

            _context.Tbl_StatutorySettings.Add(entity);

            try
            {
                await _context.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex))
            {
                _logger.LogWarning(ex, "Duplicate statutory setting conflict for {NormalizedName} on {EffectiveDate:yyyy-MM-dd}.", normalizedName, effectiveDate);
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(
                    409,
                    $"An active statutory setting '{trimmedName}' with effective date {effectiveDate:yyyy-MM-dd} already exists.");
            }

            await TryLogActivityAsync(
                "Create",
                $"Created statutory setting '{entity.SettingName}' (ID: {entity.ID}, Value: '{entity.SettingValue}', EffectiveDate: {entity.EffectiveDate:yyyy-MM-dd}).",
                entity.ID,
                user);

            return StatutorySettingServiceResult<StatutorySettingDto>.Ok(MapToDto(entity), 201);
        }

        public async Task<StatutorySettingServiceResult<StatutorySettingDto>> UpdateSettingAsync(
            int id,
            UpdateStatutorySettingDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default)
        {
            if (id <= 0)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(404, $"Statutory setting with ID {id} not found.");
            }

            var validationError = ValidateInputs(dto.SettingName, dto.SettingValue, dto.EffectiveDate, out var trimmedName, out var normalizedName, out var trimmedValue, out var effectiveDate);
            if (validationError != null)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(400, validationError);
            }

            var entity = await _context.Tbl_StatutorySettings
                .FirstOrDefaultAsync(s => s.ID == id && !s.IsDeleted, cancellationToken);

            if (entity == null)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(404, $"Statutory setting with ID {id} not found.");
            }

            if (!string.IsNullOrWhiteSpace(dto.RowVersion))
            {
                if (!TryDecodeRowVersion(dto.RowVersion, out var clientRowVersion))
                {
                    return StatutorySettingServiceResult<StatutorySettingDto>.Fail(400, "Invalid RowVersion concurrency token.");
                }

                if (!clientRowVersion.SequenceEqual(entity.RowVersion))
                {
                    return StatutorySettingServiceResult<StatutorySettingDto>.Fail(
                        409,
                        "The statutory setting was modified by another user. Please refresh and try again.");
                }

                _context.Entry(entity).Property(x => x.RowVersion).OriginalValue = clientRowVersion;
            }

            var duplicateExists = await _context.Tbl_StatutorySettings
                .AsNoTracking()
                .AnyAsync(s => s.ID != id &&
                               !s.IsDeleted &&
                               s.NormalizedSettingName == normalizedName &&
                               s.EffectiveDate == effectiveDate,
                    cancellationToken);

            if (duplicateExists)
            {
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(
                    409,
                    $"Another active statutory setting '{trimmedName}' with effective date {effectiveDate:yyyy-MM-dd} already exists.");
            }

            var oldName = entity.SettingName;
            var oldValue = entity.SettingValue;
            var oldDate = entity.EffectiveDate;

            entity.SettingName = trimmedName;
            entity.NormalizedSettingName = normalizedName;
            entity.SettingValue = trimmedValue;
            entity.EffectiveDate = effectiveDate;
            entity.UpdatedDate = DateTime.UtcNow;

            try
            {
                await _context.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException ex)
            {
                _logger.LogWarning(ex, "Concurrency conflict updating statutory setting ID {Id}.", id);
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(
                    409,
                    "The statutory setting was modified or deleted by another user. Please refresh and try again.");
            }
            catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex))
            {
                _logger.LogWarning(ex, "Duplicate statutory setting conflict updating ID {Id}.", id);
                return StatutorySettingServiceResult<StatutorySettingDto>.Fail(
                    409,
                    $"Another active statutory setting '{trimmedName}' with effective date {effectiveDate:yyyy-MM-dd} already exists.");
            }

            await TryLogActivityAsync(
                "Update",
                $"Updated statutory setting ID {entity.ID}: Name '{oldName}' -> '{entity.SettingName}', Value '{oldValue}' -> '{entity.SettingValue}', EffectiveDate {oldDate:yyyy-MM-dd} -> {entity.EffectiveDate:yyyy-MM-dd}.",
                entity.ID,
                user);

            return StatutorySettingServiceResult<StatutorySettingDto>.Ok(MapToDto(entity));
        }

        public async Task<StatutorySettingServiceResult<bool>> DeleteSettingAsync(
            int id,
            string? rowVersion,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default)
        {
            if (id <= 0)
            {
                return StatutorySettingServiceResult<bool>.Fail(404, $"Statutory setting with ID {id} not found.");
            }

            var entity = await _context.Tbl_StatutorySettings
                .FirstOrDefaultAsync(s => s.ID == id && !s.IsDeleted, cancellationToken);

            if (entity == null)
            {
                return StatutorySettingServiceResult<bool>.Fail(404, $"Statutory setting with ID {id} not found.");
            }

            if (!string.IsNullOrWhiteSpace(rowVersion))
            {
                if (!TryDecodeRowVersion(rowVersion, out var clientRowVersion))
                {
                    return StatutorySettingServiceResult<bool>.Fail(400, "Invalid RowVersion concurrency token.");
                }

                if (!clientRowVersion.SequenceEqual(entity.RowVersion))
                {
                    return StatutorySettingServiceResult<bool>.Fail(
                        409,
                        "The statutory setting was modified by another user. Please refresh and try again.");
                }

                _context.Entry(entity).Property(x => x.RowVersion).OriginalValue = clientRowVersion;
            }

            entity.IsDeleted = true;
            entity.UpdatedDate = DateTime.UtcNow;

            try
            {
                await _context.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException ex)
            {
                _logger.LogWarning(ex, "Concurrency conflict deleting statutory setting ID {Id}.", id);
                return StatutorySettingServiceResult<bool>.Fail(
                    409,
                    "The statutory setting was modified or deleted by another user. Please refresh and try again.");
            }

            await TryLogActivityAsync(
                "Delete",
                $"Soft-deleted statutory setting '{entity.SettingName}' (ID: {entity.ID}, Value: '{entity.SettingValue}', EffectiveDate: {entity.EffectiveDate:yyyy-MM-dd}).",
                entity.ID,
                user);

            return StatutorySettingServiceResult<bool>.Ok(true, 204);
        }

        private static string? ValidateInputs(
            string? rawName,
            string? rawValue,
            DateOnly? rawEffectiveDate,
            out string trimmedName,
            out string normalizedName,
            out string trimmedValue,
            out DateTime effectiveDate)
        {
            trimmedName = rawName?.Trim() ?? string.Empty;
            normalizedName = string.Empty;
            trimmedValue = rawValue?.Trim() ?? string.Empty;
            effectiveDate = default;

            if (string.IsNullOrWhiteSpace(trimmedName))
            {
                return "Setting name is required and cannot be whitespace.";
            }

            if (trimmedName.Length > 100)
            {
                return "Setting name cannot exceed 100 characters.";
            }

            normalizedName = NormalizeSettingName(trimmedName);
            if (normalizedName.Length > 100)
            {
                return "Normalized setting name cannot exceed 100 characters.";
            }

            if (string.IsNullOrWhiteSpace(trimmedValue))
            {
                return "Setting value is required and cannot be whitespace.";
            }

            if (trimmedValue.Length > 100)
            {
                return "Setting value cannot exceed 100 characters.";
            }

            if (!rawEffectiveDate.HasValue)
            {
                return "Effective date is required.";
            }

            effectiveDate = rawEffectiveDate.Value.ToDateTime(TimeOnly.MinValue);
            return null;
        }

        private static bool TryDecodeRowVersion(string rowVersionBase64, out byte[] bytes)
        {
            try
            {
                bytes = Convert.FromBase64String(rowVersionBase64.Trim());
                return bytes.Length > 0;
            }
            catch (FormatException)
            {
                bytes = Array.Empty<byte>();
                return false;
            }
        }

        private static bool IsUniqueConstraintViolation(DbUpdateException ex)
        {
            if (ex.InnerException is SqlException sqlEx)
            {
                return sqlEx.Number == 2601 || sqlEx.Number == 2627;
            }
            return false;
        }

        private static StatutorySettingDto MapToDto(StatutorySettingModel entity) => new()
        {
            Id = entity.ID,
            SettingName = entity.SettingName,
            SettingValue = entity.SettingValue,
            EffectiveDate = DateOnly.FromDateTime(entity.EffectiveDate),
            CreatedDate = entity.CreatedDate,
            UpdatedDate = entity.UpdatedDate,
            RowVersion = entity.RowVersion.Length > 0 ? Convert.ToBase64String(entity.RowVersion) : string.Empty
        };

        private async Task TryLogActivityAsync(string action, string description, int settingId, ClaimsPrincipal user)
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
                    "StatutorySetting ActivityLog: {Action} - {Description} (SettingId: {SettingId}, EmployeeId: {EmployeeId}, EmployeeName: {EmployeeName})",
                    action,
                    description,
                    settingId,
                    empId > 0 ? empId : null,
                    fullName);
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to log ActivityLog for StatutorySetting ID {SettingId}.", settingId);
            }
        }
    }
}


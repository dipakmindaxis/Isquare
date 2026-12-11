using System;
using System.Collections.Generic;
using System.Data;
using System.Globalization;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.IncomeTaxSlab;
using CompanyPlatform.CRM.Services.ActivityLog;
using IncomeTaxSlabModel = CompanyPlatform.Core.Models.HRMS.IncomeTaxSlab;

namespace PayrollManagementAPI.Services.IncomeTaxSlab
{
    public class IncomeTaxSlabService : IIncomeTaxSlabService
    {
        private const decimal MaxMonetaryAmount = 9999999999999999.99m;

        private readonly ApplicationDBContext _context;
        private readonly ILogger<IncomeTaxSlabService> _logger;
        private readonly IActivityLogService? _activityLogService;

        public IncomeTaxSlabService(
            ApplicationDBContext context,
            ILogger<IncomeTaxSlabService> logger,
            IActivityLogService? activityLogService = null)
        {
            _context = context;
            _logger = logger;
            _activityLogService = activityLogService;
        }

        public async Task<IEnumerable<IncomeTaxSlabDto>> GetAllSlabsAsync(
            string? search = null,
            CancellationToken cancellationToken = default)
        {
            var items = await _context.Tbl_IncomeTaxSlabs
                .AsNoTracking()
                .Where(s => !s.IsDeleted)
                .OrderBy(s => s.FromAmount)
                .ThenBy(s => s.ToAmount ?? decimal.MaxValue)
                .ThenBy(s => s.ID)
                .ToListAsync(cancellationToken);

            var dtos = items.Select(MapToDto);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLowerInvariant();
                dtos = dtos.Where(s =>
                    s.FromAmount.ToString(CultureInfo.InvariantCulture).Contains(term) ||
                    (s.ToAmount.HasValue
                        ? s.ToAmount.Value.ToString(CultureInfo.InvariantCulture).Contains(term)
                        : "and above".Contains(term)) ||
                    s.Rate.ToString(CultureInfo.InvariantCulture).Contains(term));
            }

            return dtos.ToList();
        }

        public async Task<IncomeTaxSlabDto?> GetSlabByIdAsync(
            int id,
            CancellationToken cancellationToken = default)
        {
            if (id <= 0)
            {
                return null;
            }

            var entity = await _context.Tbl_IncomeTaxSlabs
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.ID == id && !s.IsDeleted, cancellationToken);

            return entity == null ? null : MapToDto(entity);
        }

        public async Task<IncomeTaxSlabServiceResult<IncomeTaxSlabDto>> CreateSlabAsync(
            CreateIncomeTaxSlabDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default)
        {
            if (dto == null)
            {
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(400, "Request body is required.");
            }

            if (!ValidateInputs(dto.FromAmount, dto.ToAmount, dto.Rate,
                    out var fromAmount, out var toAmount, out var rate, out var validationError))
            {
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(400, validationError);
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                cancellationToken);

            try
            {
                var overlapError = await CheckOverlapAsync(fromAmount, toAmount, null, cancellationToken);
                if (overlapError != null)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(409, overlapError);
                }

                var entity = new IncomeTaxSlabModel
                {
                    FromAmount = fromAmount,
                    ToAmount = toAmount,
                    Rate = rate,
                    IsDeleted = false,
                    CreatedDate = DateTime.UtcNow
                };

                _context.Tbl_IncomeTaxSlabs.Add(entity);
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);

                await TryLogActivityAsync(
                    "Create",
                    $"Created income tax slab ({FormatRange(entity.FromAmount, entity.ToAmount)}, Rate: {entity.Rate:0.##}%).",
                    entity.ID,
                    user);

                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Ok(MapToDto(entity), 201);
            }
            catch (DbUpdateException ex) when (IsConcurrencyOrConflictException(ex))
            {
                await transaction.RollbackAsync(cancellationToken);
                _logger.LogWarning(ex, "Conflict while creating income tax slab.");
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(
                    409,
                    "The income tax slab conflicts with an existing active slab range. Please refresh and try again.");
            }
        }

        public async Task<IncomeTaxSlabServiceResult<IncomeTaxSlabDto>> UpdateSlabAsync(
            int id,
            UpdateIncomeTaxSlabDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default)
        {
            if (id <= 0)
            {
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(400, "Valid Income Tax Slab ID is required.");
            }

            if (dto == null)
            {
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(400, "Request body is required.");
            }

            if (!ValidateInputs(dto.FromAmount, dto.ToAmount, dto.Rate,
                    out var fromAmount, out var toAmount, out var rate, out var validationError))
            {
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(400, validationError);
            }

            if (!TryDecodeRowVersion(dto.RowVersion, out var clientRowVersion))
            {
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(
                    409,
                    "Concurrency token (RowVersion) is missing or invalid. Please reload and try again.");
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                cancellationToken);

            try
            {
                var entity = await _context.Tbl_IncomeTaxSlabs
                    .FirstOrDefaultAsync(s => s.ID == id && !s.IsDeleted, cancellationToken);

                if (entity == null)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(404, $"Income tax slab with ID {id} not found.");
                }

                if (!entity.RowVersion.SequenceEqual(clientRowVersion))
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(
                        409,
                        "This income tax slab was modified by another user. Please reload and try again.");
                }

                var overlapError = await CheckOverlapAsync(fromAmount, toAmount, id, cancellationToken);
                if (overlapError != null)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(409, overlapError);
                }

                var oldRange = FormatRange(entity.FromAmount, entity.ToAmount);
                var oldRate = entity.Rate;

                entity.FromAmount = fromAmount;
                entity.ToAmount = toAmount;
                entity.Rate = rate;
                entity.UpdatedDate = DateTime.UtcNow;

                _context.Entry(entity).Property(x => x.RowVersion).OriginalValue = clientRowVersion;
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);

                var newRange = FormatRange(entity.FromAmount, entity.ToAmount);
                await TryLogActivityAsync(
                    "Update",
                    $"Updated income tax slab #{entity.ID} from ({oldRange}, {oldRate:0.##}%) to ({newRange}, {entity.Rate:0.##}%).",
                    entity.ID,
                    user);

                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Ok(MapToDto(entity), 200);
            }
            catch (DbUpdateConcurrencyException ex)
            {
                await transaction.RollbackAsync(cancellationToken);
                _logger.LogWarning(ex, "Concurrency conflict updating income tax slab {Id}.", id);
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(
                    409,
                    "This income tax slab was modified or deleted by another user. Please reload and try again.");
            }
            catch (DbUpdateException ex) when (IsConcurrencyOrConflictException(ex))
            {
                await transaction.RollbackAsync(cancellationToken);
                _logger.LogWarning(ex, "Conflict updating income tax slab {Id}.", id);
                return IncomeTaxSlabServiceResult<IncomeTaxSlabDto>.Fail(
                    409,
                    "The income tax slab conflicts with an existing active slab range. Please refresh and try again.");
            }
        }

        public async Task<IncomeTaxSlabServiceResult<bool>> DeleteSlabAsync(
            int id,
            string? rowVersion,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default)
        {
            if (id <= 0)
            {
                return IncomeTaxSlabServiceResult<bool>.Fail(400, "Valid Income Tax Slab ID is required.");
            }

            if (!TryDecodeRowVersion(rowVersion, out var clientRowVersion))
            {
                return IncomeTaxSlabServiceResult<bool>.Fail(
                    409,
                    "Concurrency token (RowVersion) is missing or invalid. Please reload and try again.");
            }

            try
            {
                var entity = await _context.Tbl_IncomeTaxSlabs
                    .FirstOrDefaultAsync(s => s.ID == id && !s.IsDeleted, cancellationToken);

                if (entity == null)
                {
                    return IncomeTaxSlabServiceResult<bool>.Fail(404, $"Income tax slab with ID {id} not found.");
                }

                if (!entity.RowVersion.SequenceEqual(clientRowVersion))
                {
                    return IncomeTaxSlabServiceResult<bool>.Fail(
                        409,
                        "This income tax slab was modified by another user. Please reload and try again.");
                }

                entity.IsDeleted = true;
                entity.UpdatedDate = DateTime.UtcNow;

                _context.Entry(entity).Property(x => x.RowVersion).OriginalValue = clientRowVersion;
                await _context.SaveChangesAsync(cancellationToken);

                await TryLogActivityAsync(
                    "Delete",
                    $"Deleted income tax slab #{entity.ID} ({FormatRange(entity.FromAmount, entity.ToAmount)}, Rate: {entity.Rate:0.##}%).",
                    entity.ID,
                    user);

                return IncomeTaxSlabServiceResult<bool>.Ok(true, 200);
            }
            catch (DbUpdateConcurrencyException ex)
            {
                _logger.LogWarning(ex, "Concurrency conflict deleting income tax slab {Id}.", id);
                return IncomeTaxSlabServiceResult<bool>.Fail(
                    409,
                    "This income tax slab was modified or deleted by another user. Please reload and try again.");
            }
        }

        private async Task<string?> CheckOverlapAsync(
            decimal fromAmount,
            decimal? toAmount,
            int? excludeId,
            CancellationToken cancellationToken)
        {
            var overlapping = await _context.Tbl_IncomeTaxSlabs
                .AsNoTracking()
                .Where(s => !s.IsDeleted && (!excludeId.HasValue || s.ID != excludeId.Value))
                .Where(s =>
                    (s.ToAmount == null || fromAmount < s.ToAmount.Value) &&
                    (toAmount == null || s.FromAmount < toAmount.Value))
                .OrderBy(s => s.FromAmount)
                .FirstOrDefaultAsync(cancellationToken);

            if (overlapping == null)
            {
                return null;
            }

            if (overlapping.FromAmount == fromAmount && overlapping.ToAmount == toAmount)
            {
                return "An income tax slab with this exact range already exists.";
            }

            if (overlapping.ToAmount == null && toAmount == null)
            {
                return "An active open-ended ('And Above') income tax slab already exists.";
            }

            return $"The specified range overlaps with an existing slab ({FormatRange(overlapping.FromAmount, overlapping.ToAmount)}).";
        }

        private static bool ValidateInputs(
            decimal? fromAmount,
            decimal? toAmount,
            decimal? rate,
            out decimal validFrom,
            out decimal? validTo,
            out decimal validRate,
            out string errorMessage)
        {
            validFrom = 0;
            validTo = null;
            validRate = 0;
            errorMessage = string.Empty;

            if (!fromAmount.HasValue)
            {
                errorMessage = "From Amount is required.";
                return false;
            }

            if (fromAmount.Value < 0)
            {
                errorMessage = "From Amount cannot be negative.";
                return false;
            }

            if (fromAmount.Value > MaxMonetaryAmount)
            {
                errorMessage = "From Amount exceeds the maximum supported monetary value.";
                return false;
            }

            if (!HasAtMostTwoDecimalPlaces(fromAmount.Value))
            {
                errorMessage = "From Amount can have at most two decimal places.";
                return false;
            }

            if (toAmount.HasValue)
            {
                if (toAmount.Value < 0)
                {
                    errorMessage = "To Amount cannot be negative.";
                    return false;
                }

                if (toAmount.Value > MaxMonetaryAmount)
                {
                    errorMessage = "To Amount exceeds the maximum supported monetary value.";
                    return false;
                }

                if (!HasAtMostTwoDecimalPlaces(toAmount.Value))
                {
                    errorMessage = "To Amount can have at most two decimal places.";
                    return false;
                }

                if (toAmount.Value <= fromAmount.Value)
                {
                    errorMessage = "To Amount must be greater than From Amount.";
                    return false;
                }
            }

            if (!rate.HasValue)
            {
                errorMessage = "Rate is required.";
                return false;
            }

            if (rate.Value < 0 || rate.Value > 100)
            {
                errorMessage = "Rate must be between 0 and 100.";
                return false;
            }

            if (!HasAtMostTwoDecimalPlaces(rate.Value))
            {
                errorMessage = "Rate can have at most two decimal places.";
                return false;
            }

            validFrom = decimal.Round(fromAmount.Value, 2, MidpointRounding.AwayFromZero);
            validTo = toAmount.HasValue ? decimal.Round(toAmount.Value, 2, MidpointRounding.AwayFromZero) : null;
            validRate = decimal.Round(rate.Value, 2, MidpointRounding.AwayFromZero);
            return true;
        }

        private static bool HasAtMostTwoDecimalPlaces(decimal value) =>
            decimal.Round(value, 2, MidpointRounding.AwayFromZero) == value;

        private static bool TryDecodeRowVersion(string? rowVersion, out byte[] bytes)
        {
            bytes = Array.Empty<byte>();
            if (string.IsNullOrWhiteSpace(rowVersion))
            {
                return false;
            }

            try
            {
                bytes = Convert.FromBase64String(rowVersion.Trim());
                return bytes.Length > 0;
            }
            catch (FormatException)
            {
                return false;
            }
        }

        private static bool IsConcurrencyOrConflictException(DbUpdateException ex)
        {
            if (ex.InnerException is SqlException sqlEx)
            {
                return sqlEx.Number == 2601 || sqlEx.Number == 2627 || sqlEx.Number == 1205;
            }

            return false;
        }

        private static string FormatRange(decimal fromAmount, decimal? toAmount)
        {
            var fromText = fromAmount.ToString("0.##", CultureInfo.InvariantCulture);
            return toAmount.HasValue
                ? $"{fromText} - {toAmount.Value.ToString("0.##", CultureInfo.InvariantCulture)}"
                : $"{fromText} and above";
        }

        private static IncomeTaxSlabDto MapToDto(IncomeTaxSlabModel entity) => new()
        {
            Id = entity.ID,
            FromAmount = entity.FromAmount,
            ToAmount = entity.ToAmount,
            Rate = entity.Rate,
            CreatedDate = DateTime.SpecifyKind(entity.CreatedDate, DateTimeKind.Utc),
            UpdatedDate = entity.UpdatedDate.HasValue
                ? DateTime.SpecifyKind(entity.UpdatedDate.Value, DateTimeKind.Utc)
                : null,
            RowVersion = entity.RowVersion != null && entity.RowVersion.Length > 0
                ? Convert.ToBase64String(entity.RowVersion)
                : string.Empty
        };

        private async Task TryLogActivityAsync(
            string activityType,
            string description,
            int slabId,
            ClaimsPrincipal user)
        {
            if (_activityLogService == null)
            {
                return;
            }

            try
            {
                int? empId = int.TryParse(user.FindFirstValue("EmployeeId"), out var parsedId) && parsedId > 0
                    ? parsedId
                    : null;
                var firstName = user.FindFirstValue("FirstName") ?? string.Empty;
                var lastName = user.FindFirstValue("LastName") ?? string.Empty;
                var empName = $"{firstName} {lastName}".Trim();
                if (string.IsNullOrWhiteSpace(empName))
                {
                    empName = user.FindFirstValue(ClaimTypes.Email) ?? "System";
                }

                _logger.LogInformation(
                    "IncomeTaxSlab {ActivityType}: {Description} (SlabId: {SlabId}, EmployeeId: {EmployeeId}, EmployeeName: {EmployeeName})",
                    activityType,
                    description,
                    slabId,
                    empId,
                    empName);
                await Task.CompletedTask;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to record ActivityLog for IncomeTaxSlab {SlabId}.", slabId);
            }
        }
    }
}


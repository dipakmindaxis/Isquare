using CompanyPlatform.Core.Data;
using CompanyPlatform.CRM.DTO.QuotationStatus;
using Microsoft.EntityFrameworkCore;
using QuotationStatusModel = CompanyPlatform.Core.Models.CRM.QuotationStatus;

namespace CompanyPlatform.CRM.Services.QuotationStatus
{
    public class QuotationStatusService : IQuotationStatusService
    {
        private readonly ApplicationDBContext _context;

        public QuotationStatusService(ApplicationDBContext context)
        {
            _context = context;
        }

        private static QuotationStatusResponseDto MapToDto(QuotationStatusModel entity)
        {
            return new QuotationStatusResponseDto
            {
                QuotationStatusId = entity.QuotationStatusId,
                QuotationStatusCode = entity.QuotationStatusCode,
                QuotationStatusName = entity.QuotationStatusName,
                QuotationStatusDescription = entity.QuotationStatusDescription,
                QuotationStatusSortOrder = entity.QuotationStatusSortOrder,
                QuotationStatusIsActive = entity.QuotationStatusIsActive,
                QuotationStatusIsDeleted = entity.QuotationStatusIsDeleted,
                QuotationStatusCreatedAt = entity.QuotationStatusCreatedAt,
                QuotationStatusUpdatedAt = entity.QuotationStatusUpdatedAt
            };
        }

        public async Task<IEnumerable<QuotationStatusResponseDto>> GetAllAsync()
        {
            return await _context.QuotationStatuses
                .OrderBy(s => s.QuotationStatusSortOrder ?? int.MaxValue)
                .ThenBy(s => s.QuotationStatusName)
                .Select(s => MapToDto(s))
                .ToListAsync();
        }

        public async Task<IEnumerable<QuotationStatusResponseDto>> GetActiveForDropdownAsync()
        {
            return await _context.QuotationStatuses
                .Where(s => s.QuotationStatusIsActive)
                .OrderBy(s => s.QuotationStatusSortOrder ?? int.MaxValue)
                .ThenBy(s => s.QuotationStatusName)
                .Select(s => MapToDto(s))
                .ToListAsync();
        }

        public async Task<QuotationStatusResponseDto?> GetByIdAsync(int id)
        {
            var entity = await _context.QuotationStatuses
                .FirstOrDefaultAsync(s => s.QuotationStatusId == id);
            return entity == null ? null : MapToDto(entity);
        }

        public async Task<QuotationStatusResponseDto> CreateAsync(QuotationStatusCreateDto dto)
        {
            var code = dto.QuotationStatusCode.Trim();
            var name = dto.QuotationStatusName.Trim();

            bool duplicateCode = await _context.QuotationStatuses
                .IgnoreQueryFilters()
                .AnyAsync(s => !s.QuotationStatusIsDeleted && s.QuotationStatusCode == code);
            if (duplicateCode)
            {
                throw new InvalidOperationException($"Quotation Status code '{code}' already exists.");
            }

            bool duplicateName = await _context.QuotationStatuses
                .AnyAsync(s => s.QuotationStatusName == name);
            if (duplicateName)
            {
                throw new InvalidOperationException($"Quotation Status name '{name}' already exists.");
            }

            var entity = new QuotationStatusModel
            {
                QuotationStatusCode = code,
                QuotationStatusName = name,
                QuotationStatusDescription = dto.QuotationStatusDescription?.Trim(),
                QuotationStatusSortOrder = dto.QuotationStatusSortOrder,
                QuotationStatusIsActive = dto.QuotationStatusIsActive,
                QuotationStatusIsDeleted = false,
                QuotationStatusCreatedAt = DateTime.UtcNow
            };

            await _context.QuotationStatuses.AddAsync(entity);
            await _context.SaveChangesAsync();

            return MapToDto(entity);
        }

        public async Task<QuotationStatusResponseDto?> UpdateAsync(int id, QuotationStatusUpdateDto dto)
        {
            var entity = await _context.QuotationStatuses
                .FirstOrDefaultAsync(s => s.QuotationStatusId == id);
            if (entity == null) return null;

            var name = dto.QuotationStatusName.Trim();
            bool duplicateName = await _context.QuotationStatuses
                .AnyAsync(s => s.QuotationStatusId != id && s.QuotationStatusName == name);
            if (duplicateName)
            {
                throw new InvalidOperationException($"Quotation Status name '{name}' already exists.");
            }

            entity.QuotationStatusName = name;
            entity.QuotationStatusDescription = dto.QuotationStatusDescription?.Trim();
            entity.QuotationStatusSortOrder = dto.QuotationStatusSortOrder;
            entity.QuotationStatusIsActive = dto.QuotationStatusIsActive;
            entity.QuotationStatusUpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return MapToDto(entity);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _context.QuotationStatuses
                .FirstOrDefaultAsync(s => s.QuotationStatusId == id);
            if (entity == null) return false;

            entity.QuotationStatusIsDeleted = true;
            entity.QuotationStatusIsActive = false;
            entity.QuotationStatusUpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return true;
        }
    }
}

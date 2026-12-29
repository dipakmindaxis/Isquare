using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.CRM.DTO;
using Microsoft.EntityFrameworkCore;

namespace CompanyPlatform.Services
{
    public class SectorService : ISectorService
    {
        private readonly ApplicationDBContext _context;

        public SectorService(ApplicationDBContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<SectorResponseDto>> GetAllAsync()
        {
            var categoryCounts = await _context.ProductCategories
                .AsNoTracking()
                .Where(c => !c.ProductCategoryIsDeleted && c.SectorId.HasValue)
                .GroupBy(c => c.SectorId!.Value)
                .Select(g => new { SectorId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.SectorId, x => x.Count);

            var sectors = await _context.Sectors
                .AsNoTracking()
                .Where(s => !s.IsDeleted)
                .OrderBy(s => s.SortOrder ?? int.MaxValue)
                .ThenBy(s => s.SectorName)
                .ToListAsync();

            return sectors.Select(s => MapToDto(s, categoryCounts.TryGetValue(s.SectorId, out var cnt) ? cnt : 0));
        }

        public async Task<IEnumerable<SectorResponseDto>> GetActiveForDropdownAsync()
        {
            return await _context.Sectors
                .AsNoTracking()
                .Where(s => s.IsActive && !s.IsDeleted)
                .OrderBy(s => s.SortOrder ?? int.MaxValue)
                .ThenBy(s => s.SectorName)
                .Select(s => MapToDto(s, 0))
                .ToListAsync();
        }

        public async Task<SectorResponseDto?> GetByIdAsync(int id)
        {
            var entity = await _context.Sectors
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.SectorId == id && !s.IsDeleted);

            if (entity == null)
                return null;

            var catCount = await _context.ProductCategories
                .AsNoTracking()
                .CountAsync(c => c.SectorId == id && !c.ProductCategoryIsDeleted);

            return MapToDto(entity, catCount);
        }

        public async Task<SectorResponseDto> CreateAsync(SectorCreateDto dto, int createdBy = 0)
        {
            var normalizedName = (dto.SectorName ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(normalizedName))
                throw new ArgumentException("Sector Name is required.");

            var exists = await _context.Sectors
                .AnyAsync(s => !s.IsDeleted && s.SectorName.ToLower() == normalizedName.ToLower());

            if (exists)
                throw new InvalidOperationException($"Sector '{normalizedName}' already exists.");

            var entity = new Sector
            {
                SectorName = normalizedName,
                Description = dto.Description?.Trim(),
                SortOrder = dto.SortOrder,
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedAt = DateTime.UtcNow,
                CreatedBy = createdBy
            };

            await _context.Sectors.AddAsync(entity);
            await _context.SaveChangesAsync();

            return MapToDto(entity, 0);
        }

        public async Task<SectorResponseDto?> UpdateAsync(int id, SectorUpdateDto dto, int? updatedBy = null)
        {
            var entity = await _context.Sectors
                .FirstOrDefaultAsync(s => s.SectorId == id && !s.IsDeleted);

            if (entity == null)
                return null;

            var normalizedName = (dto.SectorName ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(normalizedName))
                throw new ArgumentException("Sector Name is required.");

            var duplicate = await _context.Sectors
                .AnyAsync(s => !s.IsDeleted && s.SectorId != id && s.SectorName.ToLower() == normalizedName.ToLower());

            if (duplicate)
                throw new InvalidOperationException($"Sector '{normalizedName}' already exists.");

            entity.SectorName = normalizedName;
            entity.Description = dto.Description?.Trim();
            entity.SortOrder = dto.SortOrder;
            entity.IsActive = dto.IsActive;
            entity.UpdatedAt = DateTime.UtcNow;
            if (updatedBy.HasValue)
                entity.UpdatedBy = updatedBy.Value;

            await _context.SaveChangesAsync();

            var catCount = await _context.ProductCategories
                .AsNoTracking()
                .CountAsync(c => c.SectorId == id && !c.ProductCategoryIsDeleted);

            return MapToDto(entity, catCount);
        }

        public async Task<bool> DeleteAsync(int id, int? deletedBy = null)
        {
            var entity = await _context.Sectors
                .FirstOrDefaultAsync(s => s.SectorId == id && !s.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.IsActive = false;
            entity.UpdatedAt = DateTime.UtcNow;
            if (deletedBy.HasValue)
                entity.UpdatedBy = deletedBy.Value;

            await _context.SaveChangesAsync();
            return true;
        }

        private static SectorResponseDto MapToDto(Sector entity, int categoryCount)
        {
            return new SectorResponseDto
            {
                SectorId = entity.SectorId,
                SectorName = entity.SectorName,
                Description = entity.Description,
                SortOrder = entity.SortOrder,
                IsActive = entity.IsActive,
                IsDeleted = entity.IsDeleted,
                CreatedAt = entity.CreatedAt,
                UpdatedAt = entity.UpdatedAt,
                CategoryCount = categoryCount
            };
        }
    }
}

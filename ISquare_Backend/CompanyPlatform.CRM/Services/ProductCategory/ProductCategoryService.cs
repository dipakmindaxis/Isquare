using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.CRM.DTO;
using Microsoft.EntityFrameworkCore;

namespace CompanyPlatform.Services
{
    public class ProductCategoryService : IProductCategoryService
    {
        private readonly ApplicationDBContext _context;

        public ProductCategoryService(ApplicationDBContext context)
        {
            _context = context;
        }

        // Get all non-deleted categories (Admin master list)
        public async Task<IEnumerable<ProductCategoryResponseDto>> GetAllAsync(int? sectorId = null)
        {
            var query = _context.ProductCategories
                .AsNoTracking()
                .Include(p => p.Sector)
                .Where(p => !p.ProductCategoryIsDeleted);

            if (sectorId.HasValue && sectorId.Value > 0)
            {
                query = query.Where(p => p.SectorId == sectorId.Value);
            }

            return await query
                .OrderBy(p => p.ProductCategorySortOrder ?? int.MaxValue)
                .ThenBy(p => p.ProductCategoryName)
                .Select(p => MapToDto(p))
                .ToListAsync();
        }

        // Get only active, non-deleted categories for dropdowns
        public async Task<IEnumerable<ProductCategoryResponseDto>> GetActiveForDropdownAsync(int? sectorId = null)
        {
            var query = _context.ProductCategories
                .AsNoTracking()
                .Include(p => p.Sector)
                .Where(p => p.ProductCategoryIsActive && !p.ProductCategoryIsDeleted);

            if (sectorId.HasValue && sectorId.Value > 0)
            {
                query = query.Where(p => p.SectorId == sectorId.Value);
            }

            return await query
                .OrderBy(p => p.ProductCategorySortOrder ?? int.MaxValue)
                .ThenBy(p => p.ProductCategoryName)
                .Select(p => MapToDto(p))
                .ToListAsync();
        }

        public async Task<ProductCategoryResponseDto?> GetByIdAsync(int id)
        {
            var entity = await _context.ProductCategories
                .AsNoTracking()
                .Include(p => p.Sector)
                .FirstOrDefaultAsync(p => p.ProductCategoryId == id && !p.ProductCategoryIsDeleted);
            if (entity == null)
            {
                return null;
            }

            return MapToDto(entity);
        }

        public async Task<ProductCategoryResponseDto> CreateAsync(ProductCategoryCreateDto dto)
        {
            // Verify code uniqueness among active/non-deleted records
            var exists = await _context.ProductCategories
                .AnyAsync(p => p.ProductCategoryCode.ToLower() == dto.ProductCategoryCode.Trim().ToLower() && !p.ProductCategoryIsDeleted);

            if (exists)
            {
                throw new InvalidOperationException($"Product Category with Code '{dto.ProductCategoryCode}' already exists.");
            }

            if (dto.SectorId.HasValue && dto.SectorId.Value > 0)
            {
                var sectorValid = await _context.Sectors
                    .AnyAsync(s => s.SectorId == dto.SectorId.Value && !s.IsDeleted && s.IsActive);
                if (!sectorValid)
                {
                    throw new InvalidOperationException("Selected Sector was not found or is inactive.");
                }
            }

            var entity = new ProductCategory
            {
                ProductCategoryCode = dto.ProductCategoryCode.Trim().ToUpper(),
                ProductCategoryName = dto.ProductCategoryName.Trim(),
                ProductCategoryDescription = dto.ProductCategoryDescription?.Trim(),
                SectorId = dto.SectorId.HasValue && dto.SectorId.Value > 0 ? dto.SectorId.Value : null,
                ProductCategorySortOrder = dto.ProductCategorySortOrder,
                ProductCategoryIsActive = dto.ProductCategoryIsActive,
                ProductCategoryIsDeleted = false,
                ProductCategoryCreatedAt = DateTime.UtcNow,
            };

            await _context.ProductCategories.AddAsync(entity);
            await _context.SaveChangesAsync();

            var created = await _context.ProductCategories
                .AsNoTracking()
                .Include(p => p.Sector)
                .FirstAsync(p => p.ProductCategoryId == entity.ProductCategoryId);

            return MapToDto(created);
        }

        public async Task<ProductCategoryResponseDto?> UpdateAsync(int id, ProductCategoryUpdateDto dto)
        {
            var entity = await _context.ProductCategories.FindAsync(id);
            if (entity == null || entity.ProductCategoryIsDeleted)
            {
                return null;
            }

            if (dto.SectorId.HasValue && dto.SectorId.Value > 0)
            {
                var sectorValid = await _context.Sectors
                    .AnyAsync(s => s.SectorId == dto.SectorId.Value && !s.IsDeleted && s.IsActive);
                if (!sectorValid)
                {
                    throw new InvalidOperationException("Selected Sector was not found or is inactive.");
                }
            }

            entity.ProductCategoryName = dto.ProductCategoryName.Trim();
            entity.ProductCategoryDescription = dto.ProductCategoryDescription?.Trim();
            entity.SectorId = dto.SectorId.HasValue && dto.SectorId.Value > 0 ? dto.SectorId.Value : null;
            entity.ProductCategorySortOrder = dto.ProductCategorySortOrder;
            entity.ProductCategoryIsActive = dto.ProductCategoryIsActive;
            entity.ProductCategoryUpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            var updated = await _context.ProductCategories
                .AsNoTracking()
                .Include(p => p.Sector)
                .FirstAsync(p => p.ProductCategoryId == entity.ProductCategoryId);

            return MapToDto(updated);
        }

        // Soft delete logic
        public async Task<bool> DeleteAsync(int id, int? deletedBy = null)
        {
            var entity = await _context.ProductCategories.FindAsync(id);
            if (entity == null || entity.ProductCategoryIsDeleted)
            {
                return false;
            }

            entity.ProductCategoryIsDeleted = true;
            entity.ProductCategoryIsActive = false; // Deactivate on delete
            entity.ProductCategoryUpdatedAt = DateTime.UtcNow;
            if (deletedBy.HasValue)
            {
                entity.ProductCategoryUpdatedBy = deletedBy.Value;
            }

            await _context.SaveChangesAsync();
            return true;
        }

        // Mapping Helper
        private static ProductCategoryResponseDto MapToDto(ProductCategory entity)
        {
            return new ProductCategoryResponseDto
            {
                ProductCategoryId = entity.ProductCategoryId,
                ProductCategoryCode = entity.ProductCategoryCode,
                ProductCategoryName = entity.ProductCategoryName,
                ProductCategoryDescription = entity.ProductCategoryDescription,
                SectorId = entity.SectorId,
                SectorName = entity.Sector != null && !entity.Sector.IsDeleted ? entity.Sector.SectorName : null,
                ProductCategorySortOrder = entity.ProductCategorySortOrder,
                ProductCategoryIsActive = entity.ProductCategoryIsActive,
                ProductCategoryIsDeleted = entity.ProductCategoryIsDeleted,
                ProductCategoryCreatedAt = entity.ProductCategoryCreatedAt,
                ProductCategoryUpdatedAt = entity.ProductCategoryUpdatedAt,
            };
        }
    }
}
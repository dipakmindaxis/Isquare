using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.ExpenseType;
using ExpenseTypeModel = CompanyPlatform.Core.Models.HRMS.ExpenseType;

namespace PayrollManagementAPI.Services.ExpenseType
{
    public class ExpenseTypeService : IExpenseTypeService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<ExpenseTypeService> _logger;

        public ExpenseTypeService(ApplicationDBContext context, ILogger<ExpenseTypeService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<IEnumerable<ExpenseTypeDto>> GetAllAsync()
        {
            return await _context.Tbl_ExpenseTypes
                .AsNoTracking()
                .Where(e => !e.IsDeleted)
                .OrderBy(e => e.ExpenseTypeName)
                .Select(e => new ExpenseTypeDto
                {
                    Id = e.Id,
                    ExpenseTypeName = e.ExpenseTypeName,
                    IsDeleted = e.IsDeleted
                })
                .ToListAsync();
        }

        public async Task<ExpenseTypeDto?> GetByIdAsync(int id)
        {
            var entity = await _context.Tbl_ExpenseTypes
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == id && !e.IsDeleted);

            return entity == null ? null : MapToDto(entity);
        }

        public async Task<ExpenseTypeDto> CreateAsync(ExpenseTypeDto dto)
        {
            var name = NormalizeName(dto.ExpenseTypeName);
            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Expense Type Name is required.");

            var exists = await _context.Tbl_ExpenseTypes
                .AnyAsync(e => !e.IsDeleted && e.ExpenseTypeName.ToLower() == name.ToLower());

            if (exists)
                throw new InvalidOperationException("An expense type with this name already exists.");

            var entity = new ExpenseTypeModel
            {
                ExpenseTypeName = name,
                CreatedDate = DateTime.UtcNow,
                IsDeleted = false
            };

            _context.Tbl_ExpenseTypes.Add(entity);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Created Expense Type {Id}: {Name}", entity.Id, entity.ExpenseTypeName);
            return MapToDto(entity);
        }

        public async Task<ExpenseTypeDto?> UpdateAsync(int id, ExpenseTypeDto dto)
        {
            var entity = await _context.Tbl_ExpenseTypes
                .FirstOrDefaultAsync(e => e.Id == id && !e.IsDeleted);

            if (entity == null)
                return null;

            var name = NormalizeName(dto.ExpenseTypeName);
            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Expense Type Name is required.");

            var duplicate = await _context.Tbl_ExpenseTypes
                .AnyAsync(e => e.Id != id && !e.IsDeleted && e.ExpenseTypeName.ToLower() == name.ToLower());

            if (duplicate)
                throw new InvalidOperationException("Another expense type with this name already exists.");

            entity.ExpenseTypeName = name;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _logger.LogInformation("Updated Expense Type {Id}", id);
            return MapToDto(entity);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _context.Tbl_ExpenseTypes
                .FirstOrDefaultAsync(e => e.Id == id && !e.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _logger.LogInformation("Soft-deleted Expense Type {Id}", id);
            return true;
        }

        private static string NormalizeName(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return string.Empty;
            return string.Join(" ", value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        }

        private static ExpenseTypeDto MapToDto(ExpenseTypeModel entity) => new()
        {
            Id = entity.Id,
            ExpenseTypeName = entity.ExpenseTypeName,
            IsDeleted = entity.IsDeleted
        };
    }
}

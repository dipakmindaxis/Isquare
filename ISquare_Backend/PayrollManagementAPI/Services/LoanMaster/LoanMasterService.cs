using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.LoanMaster;
using LoanMasterModel = CompanyPlatform.Core.Models.HRMS.LoanMaster;

namespace PayrollManagementAPI.Services.LoanMaster
{
    public class LoanMasterService : ILoanMasterService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<LoanMasterService> _logger;

        public LoanMasterService(ApplicationDBContext context, ILogger<LoanMasterService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<IEnumerable<LoanMasterViewDto>> GetAllAsync()
        {
            return await _context.Tbl_LoanMasters
                .AsNoTracking()
                .Where(l => !l.IsDeleted)
                .OrderBy(l => l.LoanTypeName)
                .Select(l => new LoanMasterViewDto
                {
                    ID = l.ID,
                    LoanTypeName = l.LoanTypeName,
                    Description = l.Description,
                    IsDeleted = l.IsDeleted
                })
                .ToListAsync();
        }

        public async Task<LoanMasterViewDto?> GetByIdAsync(int id)
        {
            var entity = await _context.Tbl_LoanMasters
                .AsNoTracking()
                .FirstOrDefaultAsync(l => l.ID == id && !l.IsDeleted);

            return entity == null ? null : MapToDto(entity);
        }

        public async Task<LoanMasterViewDto> CreateAsync(LoanMasterCreateDto dto)
        {
            var name = NormalizeName(dto.LoanTypeName);
            var description = dto.Description?.Trim() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Loan Type Name is required.");

            if (string.IsNullOrWhiteSpace(description))
                throw new ArgumentException("Description is required.");

            var exists = await _context.Tbl_LoanMasters
                .AnyAsync(l => !l.IsDeleted && l.LoanTypeName.ToLower() == name.ToLower());

            if (exists)
                throw new InvalidOperationException("A loan type with this name already exists.");

            var entity = new LoanMasterModel
            {
                LoanTypeName = name,
                Description = description,
                CreatedDate = DateTime.UtcNow,
                IsDeleted = false
            };

            _context.Tbl_LoanMasters.Add(entity);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Created Loan Type {Id}: {Name}", entity.ID, entity.LoanTypeName);
            return MapToDto(entity);
        }

        public async Task<LoanMasterViewDto?> UpdateAsync(int id, LoanMasterUpdateDto dto)
        {
            var entity = await _context.Tbl_LoanMasters
                .FirstOrDefaultAsync(l => l.ID == id && !l.IsDeleted);

            if (entity == null)
                return null;

            var name = NormalizeName(dto.LoanTypeName);
            var description = dto.Description?.Trim() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Loan Type Name is required.");

            if (string.IsNullOrWhiteSpace(description))
                throw new ArgumentException("Description is required.");

            var duplicate = await _context.Tbl_LoanMasters
                .AnyAsync(l => l.ID != id && !l.IsDeleted && l.LoanTypeName.ToLower() == name.ToLower());

            if (duplicate)
                throw new InvalidOperationException("Another loan type with this name already exists.");

            entity.LoanTypeName = name;
            entity.Description = description;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _logger.LogInformation("Updated Loan Type {Id}", id);
            return MapToDto(entity);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _context.Tbl_LoanMasters
                .FirstOrDefaultAsync(l => l.ID == id && !l.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _logger.LogInformation("Soft-deleted Loan Type {Id}", id);
            return true;
        }

        private static string NormalizeName(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return string.Empty;
            return string.Join(" ", value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        }

        private static LoanMasterViewDto MapToDto(LoanMasterModel entity) => new()
        {
            ID = entity.ID,
            LoanTypeName = entity.LoanTypeName,
            Description = entity.Description,
            IsDeleted = entity.IsDeleted
        };
    }
}

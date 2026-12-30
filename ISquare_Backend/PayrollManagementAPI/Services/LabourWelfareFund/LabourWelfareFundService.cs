using CompanyPlatform.Core.Data;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.LabourWelfareFund;
using LwfModel = CompanyPlatform.Core.Models.HRMS.LabourWelfareFund;

namespace PayrollManagementAPI.Services.LabourWelfareFund
{
    public class LabourWelfareFundService : ILabourWelfareFundService
    {
        private readonly ApplicationDBContext _context;

        public LabourWelfareFundService(ApplicationDBContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<LabourWelfareFundDto>> GetAllAsync()
        {
            var items = await _context.Tbl_LabourWelfareFunds
                .AsNoTracking()
                .Include(x => x.State)
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.Id)
                .ToListAsync();

            return items.Select(MapToDto).ToList();
        }

        public async Task<LabourWelfareFundDto?> GetByIdAsync(int id)
        {
            var item = await _context.Tbl_LabourWelfareFunds
                .AsNoTracking()
                .Include(x => x.State)
                .FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);

            return item == null ? null : MapToDto(item);
        }

        public async Task<LabourWelfareFundDto> CreateAsync(CreateUpdateLabourWelfareFundDto dto)
        {
            var entity = new LwfModel
            {
                StateId = dto.StateId.HasValue && dto.StateId.Value > 0 ? dto.StateId.Value : null,
                EmployeeContribution = dto.EmployeeContribution,
                EmployerContribution = dto.EmployerContribution,
                DeductionFrequency = dto.DeductionFrequency.Trim(),
                DeductionMonth = string.IsNullOrWhiteSpace(dto.DeductionMonth) ? null : dto.DeductionMonth.Trim(),
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedDate = DateTime.UtcNow
            };

            _context.Tbl_LabourWelfareFunds.Add(entity);
            await _context.SaveChangesAsync();

            return (await GetByIdAsync(entity.Id))!;
        }

        public async Task<LabourWelfareFundDto?> UpdateAsync(int id, CreateUpdateLabourWelfareFundDto dto)
        {
            var entity = await _context.Tbl_LabourWelfareFunds
                .FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);

            if (entity == null)
                return null;

            entity.StateId = dto.StateId.HasValue && dto.StateId.Value > 0 ? dto.StateId.Value : null;
            entity.EmployeeContribution = dto.EmployeeContribution;
            entity.EmployerContribution = dto.EmployerContribution;
            entity.DeductionFrequency = dto.DeductionFrequency.Trim();
            entity.DeductionMonth = string.IsNullOrWhiteSpace(dto.DeductionMonth) ? null : dto.DeductionMonth.Trim();
            entity.IsActive = dto.IsActive;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            return await GetByIdAsync(entity.Id);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _context.Tbl_LabourWelfareFunds
                .FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.IsActive = false;
            entity.UpdatedDate = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return true;
        }

        private static LabourWelfareFundDto MapToDto(LwfModel x) => new()
        {
            Id = x.Id,
            StateId = x.StateId,
            StateName = x.State?.StateName ?? "All States",
            EmployeeContribution = x.EmployeeContribution,
            EmployerContribution = x.EmployerContribution,
            DeductionFrequency = x.DeductionFrequency,
            DeductionMonth = x.DeductionMonth,
            IsActive = x.IsActive
        };
    }
}

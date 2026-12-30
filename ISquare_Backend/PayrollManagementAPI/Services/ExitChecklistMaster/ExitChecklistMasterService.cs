using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.EntityFrameworkCore;
using PayrollManagementAPI.DTO.ExitChecklistMaster;

namespace PayrollManagementAPI.Services.ExitChecklistMaster
{
    public class ExitChecklistMasterService : IExitChecklistMasterService
    {
        private readonly ApplicationDBContext _context;

        public ExitChecklistMasterService(ApplicationDBContext context)
        {
            _context = context;
        }

        // Get All
        public async Task<IEnumerable<ExitChecklistMasterDto>> GetAllAsync()
        {
            return await _context.ExitChecklistMasters
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.Id)
                .Select(x => new ExitChecklistMasterDto
                {
                    Id = x.Id,
                    ChecklistName = x.ChecklistName,
                    Description = x.Description,
                    IsMandatory = x.IsMandatory,
                    IsActive = x.IsActive
                })
                .ToListAsync();
        }

        // Get By Id
        public async Task<ExitChecklistMasterDto?> GetByIdAsync(int id)
        {
            return await _context.ExitChecklistMasters
                .Where(x => x.Id == id && !x.IsDeleted)
                .Select(x => new ExitChecklistMasterDto
                {
                    Id = x.Id,
                    ChecklistName = x.ChecklistName,
                    Description = x.Description,
                    IsMandatory = x.IsMandatory,
                    IsActive = x.IsActive
                })
                .FirstOrDefaultAsync();
        }

        // Create
        public async Task<ExitChecklistMasterDto> CreateAsync(
            CreateExitChecklistMasterDto dto)
        {
            var entity = new CompanyPlatform.Core.Models.HRMS.ExitChecklistMaster
            {
                ChecklistName = dto.ChecklistName,
                Description = dto.Description,
                IsMandatory = dto.IsMandatory,
                IsActive = dto.IsActive,
                IsDeleted = false,
                CreatedDate = DateTime.Now
            };

            _context.ExitChecklistMasters.Add(entity);
            await _context.SaveChangesAsync();

            return new ExitChecklistMasterDto
            {
                Id = entity.Id,
                ChecklistName = entity.ChecklistName,
                Description = entity.Description,
                IsMandatory = entity.IsMandatory,
                IsActive = entity.IsActive
            };
        }

        // Update
        public async Task<ExitChecklistMasterDto?> UpdateAsync(
            int id,
            CreateExitChecklistMasterDto dto)
        {
            var entity = await _context.ExitChecklistMasters
                .FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);

            if (entity == null)
                return null;

            entity.ChecklistName = dto.ChecklistName;
            entity.Description = dto.Description;
            entity.IsMandatory = dto.IsMandatory;
            entity.IsActive = dto.IsActive;
            entity.UpdatedDate = DateTime.Now;

            await _context.SaveChangesAsync();

            return new ExitChecklistMasterDto
            {
                Id = entity.Id,
                ChecklistName = entity.ChecklistName,
                Description = entity.Description,
                IsMandatory = entity.IsMandatory,
                IsActive = entity.IsActive
            };
        }

        // Soft Delete
        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _context.ExitChecklistMasters
                .FirstOrDefaultAsync(x => x.Id == id && !x.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.UpdatedDate = DateTime.Now;

            await _context.SaveChangesAsync();

            return true;
        }
    }
}
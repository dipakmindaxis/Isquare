using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.Onboarding;
using CompanyPlatform.Core.Models.HRMS;

namespace PayrollManagementAPI.Services.Onboarding
{
    public class OnboardingChecklistMasterService : IOnboardingChecklistMasterService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<OnboardingChecklistMasterService> _logger;

        public OnboardingChecklistMasterService(
            ApplicationDBContext context,
            ILogger<OnboardingChecklistMasterService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<IEnumerable<OnboardingChecklistMasterDto>> GetAllAsync(bool activeOnly = false)
        {
            var query = _context.Tbl_OnboardingChecklistMasters
                .AsNoTracking()
                .Where(c => !c.IsDeleted);

            if (activeOnly)
            {
                query = query.Where(c => c.IsActive);
            }

            return await query
                .OrderBy(c => c.Category)
                .ThenBy(c => c.ChecklistName)
                .Select(c => MapToDto(c))
                .ToListAsync();
        }

        public async Task<OnboardingChecklistMasterDto?> GetByIdAsync(int id)
        {
            var item = await _context.Tbl_OnboardingChecklistMasters
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.ID == id && !c.IsDeleted);

            return item == null ? null : MapToDto(item);
        }

        public async Task<OnboardingChecklistMasterDto> CreateAsync(CreateUpdateOnboardingChecklistMasterDto dto)
        {
            var checklistName = dto.ChecklistName.Trim();
            var category = dto.Category.Trim();

            if (string.IsNullOrWhiteSpace(checklistName))
                throw new ArgumentException("Checklist Name is required.");

            if (string.IsNullOrWhiteSpace(category))
                throw new ArgumentException("Category / Section is required.");

            await EnsureNotEmployeeNameAsync(checklistName);

            var exists = await _context.Tbl_OnboardingChecklistMasters
                .AnyAsync(c =>
                    !c.IsDeleted &&
                    c.ChecklistName.ToLower() == checklistName.ToLower() &&
                    c.Category.ToLower() == category.ToLower());

            if (exists)
                throw new InvalidOperationException("A checklist item with this name already exists in the selected category.");

            var entity = new OnboardingChecklistMaster
            {
                ChecklistName = checklistName,
                Category = category,
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
                IsMandatory = dto.IsMandatory,
                RequiresDocument = dto.RequiresDocument,
                IsActive = dto.IsActive,
                CreatedDate = DateTime.UtcNow,
                IsDeleted = false
            };

            _context.Tbl_OnboardingChecklistMasters.Add(entity);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Created onboarding checklist master item {Id}: {Name}", entity.ID, entity.ChecklistName);
            return MapToDto(entity);
        }

        public async Task<OnboardingChecklistMasterDto?> UpdateAsync(int id, CreateUpdateOnboardingChecklistMasterDto dto)
        {
            var entity = await _context.Tbl_OnboardingChecklistMasters
                .FirstOrDefaultAsync(c => c.ID == id && !c.IsDeleted);

            if (entity == null)
                return null;

            var checklistName = dto.ChecklistName.Trim();
            var category = dto.Category.Trim();

            if (string.IsNullOrWhiteSpace(checklistName))
                throw new ArgumentException("Checklist Name is required.");

            if (string.IsNullOrWhiteSpace(category))
                throw new ArgumentException("Category / Section is required.");

            await EnsureNotEmployeeNameAsync(checklistName);

            var duplicate = await _context.Tbl_OnboardingChecklistMasters
                .AnyAsync(c =>
                    c.ID != id &&
                    !c.IsDeleted &&
                    c.ChecklistName.ToLower() == checklistName.ToLower() &&
                    c.Category.ToLower() == category.ToLower());

            if (duplicate)
                throw new InvalidOperationException("Another checklist item with this name already exists in the selected category.");

            entity.ChecklistName = checklistName;
            entity.Category = category;
            entity.Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim();
            entity.IsMandatory = dto.IsMandatory;
            entity.RequiresDocument = dto.RequiresDocument;
            entity.IsActive = dto.IsActive;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            _logger.LogInformation("Updated onboarding checklist master item {Id}", id);
            return MapToDto(entity);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _context.Tbl_OnboardingChecklistMasters
                .FirstOrDefaultAsync(c => c.ID == id && !c.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.IsActive = false;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _logger.LogInformation("Soft-deleted onboarding checklist master item {Id}", id);
            return true;
        }

        private async Task EnsureNotEmployeeNameAsync(string checklistName)
        {
            var normalizedInput = NormalizeWhitespace(checklistName);
            if (string.IsNullOrWhiteSpace(normalizedInput))
                return;

            var employeeNameParts = await _context.Tbl_Employee
                .AsNoTracking()
                .Where(e => !e.IsDeleted)
                .Select(e => new { e.FirstName, e.MiddleName, e.LastName })
                .ToListAsync();

            foreach (var emp in employeeNameParts)
            {
                var fullParts = new[] { emp.FirstName, emp.MiddleName, emp.LastName }
                    .Where(p => !string.IsNullOrWhiteSpace(p) && !p.Equals("null", StringComparison.OrdinalIgnoreCase))
                    .Select(p => p!.Trim());
                var fullName = NormalizeWhitespace(string.Join(" ", fullParts));

                var firstLastParts = new[] { emp.FirstName, emp.LastName }
                    .Where(p => !string.IsNullOrWhiteSpace(p) && !p.Equals("null", StringComparison.OrdinalIgnoreCase))
                    .Select(p => p!.Trim());
                var firstLastName = NormalizeWhitespace(string.Join(" ", firstLastParts));

                if ((!string.IsNullOrEmpty(fullName) && string.Equals(normalizedInput, fullName, StringComparison.OrdinalIgnoreCase)) ||
                    (!string.IsNullOrEmpty(firstLastName) && string.Equals(normalizedInput, firstLastName, StringComparison.OrdinalIgnoreCase)))
                {
                    throw new ArgumentException("Checklist Name must represent an onboarding task and cannot be an employee name.");
                }
            }
        }

        private static string NormalizeWhitespace(string value)
        {
            return string.Join(" ", value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        }

        private static OnboardingChecklistMasterDto MapToDto(OnboardingChecklistMaster c)
        {
            return new OnboardingChecklistMasterDto
            {
                ID = c.ID,
                ChecklistName = c.ChecklistName,
                Category = c.Category,
                Description = c.Description,
                IsMandatory = c.IsMandatory,
                RequiresDocument = c.RequiresDocument,
                IsActive = c.IsActive,
                CreatedDate = c.CreatedDate,
                UpdatedDate = c.UpdatedDate
            };
        }
    }
}

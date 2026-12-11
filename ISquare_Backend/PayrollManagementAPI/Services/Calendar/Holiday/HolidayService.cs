
using Microsoft.EntityFrameworkCore;
using CompanyPlatform.Core.Data;
using PayrollManagementAPI.DTO.Holiday;

namespace PayrollManagementAPI.Services.Holiday
{
    public class HolidayService : IHolidayService
    {
        private readonly ApplicationDBContext _context;
        private readonly ILogger<HolidayService> _logger;

        public HolidayService(ApplicationDBContext context, ILogger<HolidayService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<IEnumerable<HolidayDto>> GetAllAsync(int? year = null)
        {
            var query = _context.Tbl_Holidays
                .AsNoTracking()
                .Where(h => !h.IsDeleted);

            if (year.HasValue && year.Value > 0)
            {
                query = query.Where(h => h.Year == year.Value);
            }

            return await query
                .OrderBy(h => h.Date)
                .ThenBy(h => h.Description)
                .Select(h => new HolidayDto
                {
                    Id = h.Id,
                    Date = h.Date,
                    Description = h.Description,
                    Year = h.Year,
                    IsDeleted = h.IsDeleted
                })
                .ToListAsync();
        }

        public async Task<HolidayDto?> GetByIdAsync(int id)
        {
            var entity = await _context.Tbl_Holidays
                .AsNoTracking()
                .FirstOrDefaultAsync(h => h.Id == id && !h.IsDeleted);

            return entity == null ? null : MapToDto(entity);
        }

        public async Task<HolidayDto> CreateAsync(HolidayDto dto)
        {
            var description = NormalizeText(dto.Description);
            if (string.IsNullOrWhiteSpace(description))
                throw new ArgumentException("Holiday description is required.");

            var holidayDate = DateTime.SpecifyKind(dto.Date.Date, DateTimeKind.Unspecified);
            var exists = await _context.Tbl_Holidays
                .AnyAsync(h =>
                    !h.IsDeleted &&
                    h.Date == holidayDate &&
                    h.Description.ToLower() == description.ToLower());

            if (exists)
                throw new InvalidOperationException("A holiday with this description already exists on the selected date.");

            var entity = new CompanyPlatform.Core.Models.HRMS.Holiday
            {
                Date = holidayDate,
                Description = description,
                Year = holidayDate.Year,
                CreatedDate = DateTime.UtcNow,
                IsDeleted = false
            };

            _context.Tbl_Holidays.Add(entity);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Created Holiday {Id}: {Description} on {Date}", entity.Id, entity.Description, entity.Date);
            return MapToDto(entity);
        }

        public async Task<HolidayDto?> UpdateAsync(int id, HolidayDto dto)
        {
            var entity = await _context.Tbl_Holidays
                .FirstOrDefaultAsync(h => h.Id == id && !h.IsDeleted);

            if (entity == null)
                return null;

            var description = NormalizeText(dto.Description);
            if (string.IsNullOrWhiteSpace(description))
                throw new ArgumentException("Holiday description is required.");

            var holidayDate = DateTime.SpecifyKind(dto.Date.Date, DateTimeKind.Unspecified);
            var duplicate = await _context.Tbl_Holidays
                .AnyAsync(h =>
                    h.Id != id &&
                    !h.IsDeleted &&
                    h.Date == holidayDate &&
                    h.Description.ToLower() == description.ToLower());

            if (duplicate)
                throw new InvalidOperationException("Another holiday with this description already exists on the selected date.");

            entity.Date = holidayDate;
            entity.Description = description;
            entity.Year = holidayDate.Year;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _logger.LogInformation("Updated Holiday {Id}", id);
            return MapToDto(entity);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _context.Tbl_Holidays
                .FirstOrDefaultAsync(h => h.Id == id && !h.IsDeleted);

            if (entity == null)
                return false;

            entity.IsDeleted = true;
            entity.UpdatedDate = DateTime.UtcNow;

            await _context.SaveChangesAsync();
            _logger.LogInformation("Soft-deleted Holiday {Id}", id);
            return true;
        }

        private static string NormalizeText(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return string.Empty;
            return string.Join(" ", value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        }

        private static HolidayDto MapToDto(CompanyPlatform.Core.Models.HRMS.Holiday entity) => new()
        {
            Id = entity.Id,
            Date = entity.Date,
            Description = entity.Description,
            Year = entity.Year,
            IsDeleted = entity.IsDeleted
        };
    }
}

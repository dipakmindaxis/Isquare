using PayrollManagementAPI.DTO.Holiday;

namespace PayrollManagementAPI.Services.Holiday
{
    public interface IHolidayService
    {
        Task<IEnumerable<HolidayDto>> GetAllAsync(int? year = null);
        Task<HolidayDto?> GetByIdAsync(int id);
        Task<HolidayDto> CreateAsync(HolidayDto dto);
        Task<HolidayDto?> UpdateAsync(int id, HolidayDto dto);
        Task<bool> DeleteAsync(int id);
    }
}
using CompanyPlatform.CRM.DTO;

namespace CompanyPlatform.Core.Models.CRM
{
    public interface ISectorService
    {
        Task<IEnumerable<SectorResponseDto>> GetAllAsync();
        Task<IEnumerable<SectorResponseDto>> GetActiveForDropdownAsync();
        Task<SectorResponseDto?> GetByIdAsync(int id);
        Task<SectorResponseDto> CreateAsync(SectorCreateDto dto, int createdBy = 0);
        Task<SectorResponseDto?> UpdateAsync(int id, SectorUpdateDto dto, int? updatedBy = null);
        Task<bool> DeleteAsync(int id, int? deletedBy = null);
    }
}

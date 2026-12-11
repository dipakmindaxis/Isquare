using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;
using PayrollManagementAPI.DTO.AssetMaster;

namespace PayrollManagementAPI.Services.AssetMaster
{
    public interface IAssetMasterService
    {
        Task<IEnumerable<AssetMasterDto>> GetAllAssetsAsync(string? search = null, string? category = null, string? status = null);
        Task<IEnumerable<AssetMasterDto>> GetAvailableAssetsAsync();
        Task<string> GetNextAssetCodePreviewAsync();
        Task<AssetMasterDto?> GetAssetByIdAsync(int id);
        Task<AssetMasterDto> CreateAssetAsync(CreateAssetMasterDto dto, ClaimsPrincipal user);
        Task<AssetMasterDto?> UpdateAssetAsync(int id, UpdateAssetMasterDto dto, ClaimsPrincipal user);
        Task<AssetMasterDto?> UpdateAssetStatusAsync(int id, UpdateAssetStatusDto dto, ClaimsPrincipal user);
        Task<bool> DeleteAssetAsync(int id, ClaimsPrincipal user);
    }
}


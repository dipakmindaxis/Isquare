using System.Collections.Generic;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using PayrollManagementAPI.DTO.IncomeTaxSlab;

namespace PayrollManagementAPI.Services.IncomeTaxSlab
{
    public class IncomeTaxSlabServiceResult<T>
    {
        public bool Success { get; init; }
        public int StatusCode { get; init; }
        public string? ErrorMessage { get; init; }
        public T? Data { get; init; }

        public static IncomeTaxSlabServiceResult<T> Ok(T data, int statusCode = 200) =>
            new() { Success = true, StatusCode = statusCode, Data = data };

        public static IncomeTaxSlabServiceResult<T> Fail(int statusCode, string message) =>
            new() { Success = false, StatusCode = statusCode, ErrorMessage = message };
    }

    public interface IIncomeTaxSlabService
    {
        Task<IEnumerable<IncomeTaxSlabDto>> GetAllSlabsAsync(
            string? search = null,
            CancellationToken cancellationToken = default);

        Task<IncomeTaxSlabDto?> GetSlabByIdAsync(
            int id,
            CancellationToken cancellationToken = default);

        Task<IncomeTaxSlabServiceResult<IncomeTaxSlabDto>> CreateSlabAsync(
            CreateIncomeTaxSlabDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default);

        Task<IncomeTaxSlabServiceResult<IncomeTaxSlabDto>> UpdateSlabAsync(
            int id,
            UpdateIncomeTaxSlabDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default);

        Task<IncomeTaxSlabServiceResult<bool>> DeleteSlabAsync(
            int id,
            string? rowVersion,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default);
    }
}


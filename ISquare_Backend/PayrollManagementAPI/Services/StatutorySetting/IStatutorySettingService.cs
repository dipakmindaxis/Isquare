using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using PayrollManagementAPI.DTO.StatutorySetting;

namespace PayrollManagementAPI.Services.StatutorySetting
{
    public sealed class StatutorySettingServiceResult<T>
    {
        public bool Success { get; init; }
        public int StatusCode { get; init; }
        public string? ErrorMessage { get; init; }
        public T? Data { get; init; }

        public static StatutorySettingServiceResult<T> Ok(T data, int statusCode = 200) =>
            new() { Success = true, StatusCode = statusCode, Data = data };

        public static StatutorySettingServiceResult<T> Fail(int statusCode, string message) =>
            new() { Success = false, StatusCode = statusCode, ErrorMessage = message };
    }

    public interface IStatutorySettingService
    {
        Task<IEnumerable<StatutorySettingDto>> GetAllSettingsAsync(
            string? search = null,
            DateOnly? effectiveAsOf = null,
            CancellationToken cancellationToken = default);

        Task<StatutorySettingDto?> GetSettingByIdAsync(
            int id,
            CancellationToken cancellationToken = default);

        Task<StatutorySettingServiceResult<StatutorySettingDto>> GetApplicableSettingAsync(
            string? name,
            DateOnly? asOfDate,
            CancellationToken cancellationToken = default);

        Task<StatutorySettingServiceResult<StatutorySettingDto>> CreateSettingAsync(
            CreateStatutorySettingDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default);

        Task<StatutorySettingServiceResult<StatutorySettingDto>> UpdateSettingAsync(
            int id,
            UpdateStatutorySettingDto dto,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default);

        Task<StatutorySettingServiceResult<bool>> DeleteSettingAsync(
            int id,
            string? rowVersion,
            ClaimsPrincipal user,
            CancellationToken cancellationToken = default);
    }
}


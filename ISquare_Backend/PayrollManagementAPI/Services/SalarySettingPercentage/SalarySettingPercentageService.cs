
using CompanyPlatform.Core.Repository;
using PayrollManagementAPI.DTO.SalarySettingPercentage;
using SalaryComponentModel = CompanyPlatform.Core.Models.CRM.SalaryComponent;
using SalarySettingModel = CompanyPlatform.Core.Models.HRMS.SalarySettingPercentage;

namespace PayrollManagementAPI.Services.SalarySettingPercentage
{
    public class SalarySettingPercentageService
        : ISalarySettingPercentageService
    {
        private readonly IRepositories<SalarySettingModel> _repository;
        private readonly IRepositories<SalaryComponentModel> _componentRepository;
        private readonly ILogger<SalarySettingPercentageService> _logger;

        public SalarySettingPercentageService(
            IRepositories<SalarySettingModel> repository,
            IRepositories<SalaryComponentModel> componentRepository,
            ILogger<SalarySettingPercentageService> logger)
        {
            _repository = repository;
            _componentRepository = componentRepository;
            _logger = logger;
        }

        public async Task<IEnumerable<SalarySettingPercentageDto>> GetAllAsync()
        {
            var settings = await _repository.GetAll();
            var components = await _componentRepository.GetAll();

            var componentLookup = components
                .Where(x => !x.IsDeleted)
                .ToDictionary(x => x.Id, x => x.ComponentName);

            return settings
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.EffectiveFrom)
                .Select(x => MapToDto(
                    x,
                    componentLookup.TryGetValue(x.ComponentId, out var name)
                        ? name
                        : "Unavailable"))
                .ToList();
        }

        public async Task<SalarySettingPercentageDto> GetByIdAsync(int id)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return null;

            var component = await _componentRepository.GetByIdAsync(
                entity.ComponentId);

            return MapToDto(
                entity,
                component != null && !component.IsDeleted
                    ? component.ComponentName
                    : "Unavailable");
        }

        public async Task<SalarySettingPercentageDto> CreateAsync(
            SalarySettingPercentageCreateUpdateDto dto)
        {
            ValidateSetting(dto);

            var component = await GetValidComponentAsync(dto.ComponentId);

            var entity = new SalarySettingModel
            {
                ComponentId = dto.ComponentId,
                CalculationBase = dto.CalculationBase.Trim(),
                Percentage = dto.Percentage,
                EffectiveFrom = dto.EffectiveFrom.Date,
                EffectiveTo = dto.EffectiveTo?.Date,
                IsActive = dto.IsActive,
                IsDeleted = false
            };

            await _repository.Create(entity);

            return MapToDto(entity, component.ComponentName);
        }

        public async Task<bool> UpdateAsync(
            int id,
            SalarySettingPercentageCreateUpdateDto dto)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return false;

            ValidateSetting(dto);

            await GetValidComponentAsync(dto.ComponentId);

            entity.ComponentId = dto.ComponentId;
            entity.CalculationBase = dto.CalculationBase.Trim();
            entity.Percentage = dto.Percentage;
            entity.EffectiveFrom = dto.EffectiveFrom.Date;
            entity.EffectiveTo = dto.EffectiveTo?.Date;
            entity.IsActive = dto.IsActive;

            await _repository.Update(entity);

            return true;
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return false;

            entity.IsDeleted = true;

            await _repository.SoftDelete(entity);

            return true;
        }

        private async Task<SalaryComponentModel> GetValidComponentAsync(
            int componentId)
        {
            var component = await _componentRepository.GetByIdAsync(componentId);

            if (component == null || component.IsDeleted)
            {
                throw new ArgumentException(
                    "Selected Salary Component was not found or is deleted.");
            }

            return component;
        }

        private static void ValidateSetting(
            SalarySettingPercentageCreateUpdateDto dto)
        {
            if (dto == null)
                throw new ArgumentNullException(nameof(dto));

            if (dto.ComponentId <= 0)
                throw new ArgumentException("Please select a Salary Component.");

            if (dto.Percentage <= 0 || dto.Percentage > 100)
                throw new ArgumentException(
                    "Percentage must be greater than 0 and cannot exceed 100.");

            if (string.IsNullOrWhiteSpace(dto.CalculationBase))
                throw new ArgumentException("Calculation Base is required.");

            if (dto.EffectiveFrom == default)
                throw new ArgumentException("Effective From date is required.");

            if (dto.EffectiveTo.HasValue &&
                dto.EffectiveTo.Value.Date < dto.EffectiveFrom.Date)
            {
                throw new ArgumentException(
                    "Effective To date must be greater than or equal to Effective From date.");
            }
        }

        private static SalarySettingPercentageDto MapToDto(
            SalarySettingModel entity,
            string componentName)
        {
            return new SalarySettingPercentageDto
            {
                Id = entity.Id,
                ComponentId = entity.ComponentId,
                ComponentName = componentName,
                Percentage = entity.Percentage,
                CalculationBase = entity.CalculationBase,
                IsActive = entity.IsActive,
                EffectiveFrom = entity.EffectiveFrom,
                EffectiveTo = entity.EffectiveTo,
                IsDeleted = entity.IsDeleted
            };
        }
    }
}

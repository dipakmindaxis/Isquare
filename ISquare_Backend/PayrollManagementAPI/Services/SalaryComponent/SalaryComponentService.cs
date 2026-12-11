
using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Repository;
using PayrollManagementAPI.DTO.SalaryComponent;
using SalaryComponentModel = CompanyPlatform.Core.Models.CRM.SalaryComponent;

namespace PayrollManagementAPI.Services.SalaryComponent
{
    public class SalaryComponentService : ISalaryComponentService
    {
        private readonly IRepositories<SalaryComponentModel> _repository;
        private readonly ILogger<SalaryComponentService> _logger;

        public SalaryComponentService(
            IRepositories<SalaryComponentModel> repository,
            ILogger<SalaryComponentService> logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<IEnumerable<SalaryComponentDtos>>
            GetAllSalaryComponentsAsync()
        {
            var items = await _repository.GetAll();

            return items
                .Where(x => !x.IsDeleted)
                .OrderBy(x => x.ComponentName)
                .Select(x => new SalaryComponentDtos
                {
                    Id = x.Id,
                    ComponentName = x.ComponentName,
                    ComponentType = x.ComponentType,
                    IsTaxable = x.IsTaxable
                })
                .ToList();
        }

        public async Task<SalaryComponentDtos>
            GetSalaryComponentByIdAsync(int id)
        {
            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return null;

            return new SalaryComponentDtos
            {
                Id = item.Id,
                ComponentName = item.ComponentName,
                ComponentType = item.ComponentType,
                IsTaxable = item.IsTaxable
            };
        }

        public async Task<SalaryComponentDtos>
            CreateSalaryComponentAsync(SalaryComponentCreateDto dto)
        {
            var name = dto.ComponentName?.Trim();
            var type = NormalizeComponentType(dto.ComponentType);

            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Component name is required.");

            if (name.Length > 100)
                throw new ArgumentException(
                    "Component name cannot exceed 100 characters.");

            var items = await _repository.GetAll();

            if (items.Any(x =>
                !x.IsDeleted &&
                x.ComponentName.Trim().ToLower() == name.ToLower()))
            {
                throw new InvalidOperationException(
                    "This salary component already exists.");
            }

            var entity = new SalaryComponentModel
            {
                ComponentName = name,
                ComponentType = type,
                IsTaxable = dto.IsTaxable,
                IsDeleted = false
            };

            await _repository.Create(entity);

            _logger.LogInformation(
                "Created Salary Component with ID: {SalaryComponentId}",
                entity.Id);

            return new SalaryComponentDtos
            {
                Id = entity.Id,
                ComponentName = entity.ComponentName,
                ComponentType = entity.ComponentType,
                IsTaxable = entity.IsTaxable
            };
        }

        public async Task<bool> UpdateSalaryComponentAsync(
            int id, SalaryComponentCreateDto dto)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return false;

            var name = dto.ComponentName?.Trim();
            var type = NormalizeComponentType(dto.ComponentType);

            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Component name is required.");

            if (name.Length > 100)
                throw new ArgumentException(
                    "Component name cannot exceed 100 characters.");

            var items = await _repository.GetAll();

            if (items.Any(x =>
                x.Id != id &&
                !x.IsDeleted &&
                x.ComponentName.Trim().ToLower() == name.ToLower()))
            {
                throw new InvalidOperationException(
                    "This salary component already exists.");
            }

            entity.ComponentName = name;
            entity.ComponentType = type;
            entity.IsTaxable = dto.IsTaxable;

            await _repository.Update(entity);

            _logger.LogInformation(
                "Updated Salary Component with ID: {SalaryComponentId}", id);

            return true;
        }

        public async Task<bool> DeleteSalaryComponentAsync(int id)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return false;

            entity.IsDeleted = true;

            await _repository.Update(entity);

            _logger.LogInformation(
                "Deleted Salary Component with ID: {SalaryComponentId}", id);

            return true;
        }

        private static string NormalizeComponentType(string componentType)
        {
            if (string.IsNullOrWhiteSpace(componentType))
                throw new ArgumentException("Component type is required.");

            var type = componentType.Trim();

            if (type.Equals("Earning", StringComparison.OrdinalIgnoreCase))
                return "Earning";

            if (type.Equals("Deduction", StringComparison.OrdinalIgnoreCase))
                return "Deduction";

            throw new ArgumentException(
                "Component type must be either Earning or Deduction.");
        }
    }
}


using Microsoft.Extensions.Logging;
using CompanyPlatform.Core.Repository;
using PayrollManagementAPI.DTO.LeaveType;
using LeaveTypeEntity = CompanyPlatform.Core.Models.HRMS.LeaveType;

namespace PayrollManagementAPI.Services.LeaveType
{
    public class LeaveTypeService : ILeaveTypeService
    {
        private readonly IRepositories<LeaveTypeEntity> _repository;
        private readonly ILogger<LeaveTypeService> _logger;

        public LeaveTypeService(
            IRepositories<LeaveTypeEntity> repository,
            ILogger<LeaveTypeService> logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<IEnumerable<LeaveTypeViewDto>> GetAllLeaveTypesAsync()
        {
            var items = await _repository.GetAll();

            return items
                .Where(x => !x.IsDeleted)
                .OrderBy(x => x.LeaveTypeName)
                .Select(x => new LeaveTypeViewDto
                {
                    ID = x.ID,
                    LeaveTypeName = x.LeaveTypeName,
                    IsDeleted = x.IsDeleted
                });
        }

        public async Task<LeaveTypeViewDto> GetLeaveTypeByIdAsync(int id)
        {
            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return null;

            return new LeaveTypeViewDto
            {
                ID = item.ID,
                LeaveTypeName = item.LeaveTypeName,
                IsDeleted = item.IsDeleted
            };
        }

        public async Task<LeaveTypeViewDto> CreateLeaveTypeAsync(LeaveTypeCreateDto dto)
        {
            var name = dto.LeaveTypeName?.Trim();

            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Leave type name is required.");

            var items = await _repository.GetAll();

            if (items.Any(x =>
                !x.IsDeleted &&
                x.LeaveTypeName.Trim().ToLower() == name.ToLower()))
            {
                throw new InvalidOperationException("This leave type already exists.");
            }

            var entity = new LeaveTypeEntity
            {
                LeaveTypeName = name,
                IsDeleted = false
            };

            await _repository.Create(entity);

            _logger.LogInformation(
                "Created Leave Type with ID: {LeaveTypeId}", entity.ID);

            return new LeaveTypeViewDto
            {
                ID = entity.ID,
                LeaveTypeName = entity.LeaveTypeName,
                IsDeleted = entity.IsDeleted
            };
        }

        public async Task<bool> UpdateLeaveTypeAsync(int id, LeaveTypeCreateDto dto)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return false;

            var name = dto.LeaveTypeName?.Trim();

            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Leave type name is required.");

            var items = await _repository.GetAll();

            if (items.Any(x =>
                x.ID != id &&
                !x.IsDeleted &&
                x.LeaveTypeName.Trim().ToLower() == name.ToLower()))
            {
                throw new InvalidOperationException("This leave type already exists.");
            }

            entity.LeaveTypeName = name;

            await _repository.Update(entity);

            return true;
        }

        public async Task<bool> DeleteLeaveTypeAsync(int id)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return false;

            entity.IsDeleted = true;

            await _repository.Update(entity);

            return true;
        }
    }
}

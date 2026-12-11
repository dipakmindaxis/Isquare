
using CompanyPlatform.Core.Repository;
using PayrollManagementAPI.DTO.ProfessionalTaxSlab;
using ProfessionalTaxSlabModel = CompanyPlatform.Core.Models.HRMS.ProfessionalTaxSlab;
using StateModel = CompanyPlatform.Core.Models.CRM.State;

namespace PayrollManagementAPI.Services.ProfessionalTaxSlab
{
    public class ProfessionalTaxSlabService : IProfessionalTaxSlabService
    {
        private readonly IRepositories<ProfessionalTaxSlabModel> _repository;
        private readonly IRepositories<StateModel> _stateRepository;
        private readonly ILogger<ProfessionalTaxSlabService> _logger;

        public ProfessionalTaxSlabService(
            IRepositories<ProfessionalTaxSlabModel> repository,
            IRepositories<StateModel> stateRepository,
            ILogger<ProfessionalTaxSlabService> logger)
        {
            _repository = repository;
            _stateRepository = stateRepository;
            _logger = logger;
        }

        public async Task<IEnumerable<ProfessionalTaxSlabDto>> GetAllAsync()
        {
            var slabs = await _repository.GetAll();

            var states = await _stateRepository.GetAll();

            var stateLookup = states.ToDictionary(x => x.StateId);

            return slabs
                .Where(x => !x.IsDeleted)
                .OrderBy(x => stateLookup.ContainsKey(x.StateId)
                    ? stateLookup[x.StateId].StateName
                    : string.Empty)
                .ThenBy(x => x.MinGrossSalary)
                .Select(x => MapToDto(
                    x,
                    stateLookup.TryGetValue(x.StateId, out var state)
                        ? state.StateName
                        : string.Empty))
                .ToList();
        }

        public async Task<ProfessionalTaxSlabDto> GetByIdAsync(int id)
        {
            var slab = await _repository.GetByIdAsync(id);

            if (slab == null || slab.IsDeleted)
                return null;

            var state = await _stateRepository.GetByIdAsync(slab.StateId);

            return MapToDto(slab, state?.StateName ?? string.Empty);
        }

        public async Task<ProfessionalTaxSlabDto> CreateAsync(
            ProfessionalTaxSlabDto dto)
        {
            ValidateSlab(dto);

            var state = await _stateRepository.GetByIdAsync(dto.StateId);

            if (state == null || !state.IsActive)
                throw new ArgumentException("Selected state is invalid or inactive.");

            var entity = new ProfessionalTaxSlabModel
            {
                StateId = dto.StateId,
                Gender = dto.Gender.Trim(),
                MinGrossSalary = dto.MinGrossSalary,
                MaxGrossSalary = dto.MaxGrossSalary,
                MonthlyTaxAmount = dto.MonthlyTaxAmount,
                IsDeleted = false
            };

            await _repository.Create(entity);

            return MapToDto(entity, state.StateName);
        }

        public async Task<bool> UpdateAsync(
            int id,
            ProfessionalTaxSlabDto dto)
        {
            var entity = await _repository.GetByIdAsync(id);

            if (entity == null || entity.IsDeleted)
                return false;

            ValidateSlab(dto);

            var state = await _stateRepository.GetByIdAsync(dto.StateId);

            if (state == null || !state.IsActive)
                throw new ArgumentException("Selected state is invalid or inactive.");

            entity.StateId = dto.StateId;
            entity.Gender = dto.Gender.Trim();
            entity.MinGrossSalary = dto.MinGrossSalary;
            entity.MaxGrossSalary = dto.MaxGrossSalary;
            entity.MonthlyTaxAmount = dto.MonthlyTaxAmount;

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

        private static void ValidateSlab(ProfessionalTaxSlabDto dto)
        {
            if (dto == null)
                throw new ArgumentNullException(nameof(dto));

            if (dto.StateId <= 0)
                throw new ArgumentException("State is required.");

            if (string.IsNullOrWhiteSpace(dto.Gender))
                throw new ArgumentException("Gender is required.");

            if (dto.MinGrossSalary < 0)
                throw new ArgumentException(
                    "Minimum gross salary cannot be negative.");

            if (dto.MaxGrossSalary.HasValue &&
                dto.MaxGrossSalary.Value < dto.MinGrossSalary)
            {
                throw new ArgumentException(
                    "Maximum gross salary must be greater than or equal to minimum gross salary.");
            }

            if (dto.MonthlyTaxAmount < 0)
                throw new ArgumentException(
                    "Monthly tax amount cannot be negative.");
        }

        private static ProfessionalTaxSlabDto MapToDto(
            ProfessionalTaxSlabModel entity,
            string stateName)
        {
            return new ProfessionalTaxSlabDto
            {
                Id = entity.Id,
                StateId = entity.StateId,
                State = stateName,
                Gender = entity.Gender,
                MinGrossSalary = entity.MinGrossSalary,
                MaxGrossSalary = entity.MaxGrossSalary,
                MonthlyTaxAmount = entity.MonthlyTaxAmount
            };
        }
    }
}

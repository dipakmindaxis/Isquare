using Microsoft.Extensions.Logging;
using CompanyPlatform.CRM.DTO.CompanyProfile;
using CompanyPlatform.Core.Repository;
using CompanyProfileModel =
    CompanyPlatform.Core.Models.CRM.CompanyProfile;

namespace CompanyPlatform.CRM.Services.CompanyProfile
{
    public class CompanyProfileService : ICompanyProfileService
    {
        private readonly IRepositories<CompanyProfileModel> _repository;
        private readonly ILogger<CompanyProfileService> _logger;

        public CompanyProfileService(
            IRepositories<CompanyProfileModel> repository,
            ILogger<CompanyProfileService> logger)
        {
            _repository = repository;
            _logger = logger;
        }

        // ENTITY TO DTO
        private static CompanyProfileDto MapToDto(
            CompanyProfileModel item)
        {
            return new CompanyProfileDto
            {
                CompanyProfileId = item.CompanyProfileId,
                CompanyName = item.CompanyName,
                LegalName = item.LegalName,
                GSTIN = item.GSTIN,
                PAN = item.PAN,
                TAN = item.TAN,
                SignatoryName = item.SignatoryName,
                SignatoryDesignation = item.SignatoryDesignation,
                Address = item.Address,
                CitTdsAddress = item.CitTdsAddress,
                City = item.City,
                State = item.State,
                PINCode = item.PINCode,
                Country = item.Country,
                Email = item.Email,
                Phone = item.Phone,
                Website = item.Website,
                LogoPath = item.LogoPath,
                BankName = item.BankName,
                AccountHolderName = item.AccountHolderName,
                AccountNumber = item.AccountNumber,
                IFSCCode = item.IFSCCode,
                BranchName = item.BranchName,
                AccountType = item.AccountType,
                IsDefault = item.IsDefault,
                IsActive = item.IsActive,
                IsDeleted = item.IsDeleted
            };
        }

        // GET ALL
        public async Task<IEnumerable<CompanyProfileDto>> GetAllAsync()
        {
            _logger.LogInformation("Fetching company profiles.");

            var profiles = await _repository.GetAll();

            return profiles
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.IsDefault)
                .ThenBy(x => x.CompanyName)
                .Select(MapToDto)
                .ToList();
        }

        // GET BY ID
        public async Task<CompanyProfileDto?> GetByIdAsync(int id)
        {
            _logger.LogInformation(
                "Fetching company profile with ID: {Id}", id);

            var profile = await _repository.GetByIdAsync(id);

            if (profile == null || profile.IsDeleted)
                return null;

            return MapToDto(profile);
        }

        // CREATE
        public async Task<CompanyProfileDto> CreateAsync(
            CompanyProfileDto dto)
        {
            _logger.LogInformation(
                "Creating company profile: {CompanyName}",
                dto.CompanyName);

            Validate(dto);

            var profiles = await _repository.GetAll();

            if (dto.IsDefault &&
                profiles.Any(x => !x.IsDeleted && x.IsDefault))
            {
                throw new InvalidOperationException(
                    "A default company profile already exists. " +
                    "Update the existing profile or change its default status.");
            }

            var profile = new CompanyProfileModel
            {
                CompanyName = dto.CompanyName.Trim(),
                LegalName = dto.LegalName,
                GSTIN = dto.GSTIN,
                PAN = dto.PAN,
                TAN = dto.TAN,
                SignatoryName = dto.SignatoryName,
                SignatoryDesignation = dto.SignatoryDesignation,
                Address = dto.Address,
                CitTdsAddress = dto.CitTdsAddress,
                City = dto.City,
                State = dto.State,
                PINCode = dto.PINCode,
                Country = dto.Country,
                Email = dto.Email,
                Phone = dto.Phone,
                Website = dto.Website,
                LogoPath = dto.LogoPath,
                BankName = dto.BankName,
                AccountHolderName = dto.AccountHolderName,
                AccountNumber = dto.AccountNumber,
                IFSCCode = dto.IFSCCode,
                BranchName = dto.BranchName,
                AccountType = dto.AccountType,
                IsDefault = dto.IsDefault,
                IsActive = true,
                IsDeleted = false,
                CreatedAt = DateTime.UtcNow
            };

            await _repository.Create(profile);

            return MapToDto(profile);
        }

        // UPDATE
        public async Task<bool> UpdateAsync(
            int id, CompanyProfileDto dto)
        {
            _logger.LogInformation(
                "Updating company profile with ID: {Id}", id);

            var profile = await _repository.GetByIdAsync(id);

            if (profile == null || profile.IsDeleted)
                return false;

            Validate(dto);

            var profiles = await _repository.GetAll();

            if (dto.IsDefault &&
                profiles.Any(x =>
                    x.CompanyProfileId != id &&
                    !x.IsDeleted &&
                    x.IsDefault))
            {
                throw new InvalidOperationException(
                    "Another default company profile already exists.");
            }

            profile.CompanyName = dto.CompanyName.Trim();
            if (dto.LegalName != null) profile.LegalName = dto.LegalName;
            if (dto.GSTIN != null) profile.GSTIN = dto.GSTIN;
            if (dto.PAN != null) profile.PAN = dto.PAN;
            if (dto.TAN != null) profile.TAN = dto.TAN;
            if (dto.SignatoryName != null) profile.SignatoryName = dto.SignatoryName;
            if (dto.SignatoryDesignation != null) profile.SignatoryDesignation = dto.SignatoryDesignation;
            if (dto.Address != null) profile.Address = dto.Address;
            if (dto.CitTdsAddress != null) profile.CitTdsAddress = dto.CitTdsAddress;
            if (dto.City != null) profile.City = dto.City;
            if (dto.State != null) profile.State = dto.State;
            if (dto.PINCode != null) profile.PINCode = dto.PINCode;
            if (dto.Country != null) profile.Country = dto.Country;
            if (dto.Email != null) profile.Email = dto.Email;
            if (dto.Phone != null) profile.Phone = dto.Phone;
            if (dto.Website != null) profile.Website = dto.Website;
            if (dto.LogoPath != null) profile.LogoPath = dto.LogoPath;
            if (dto.BankName != null) profile.BankName = dto.BankName;
            if (dto.AccountHolderName != null) profile.AccountHolderName = dto.AccountHolderName;
            if (dto.AccountNumber != null) profile.AccountNumber = dto.AccountNumber;
            if (dto.IFSCCode != null) profile.IFSCCode = dto.IFSCCode;
            if (dto.BranchName != null) profile.BranchName = dto.BranchName;
            if (dto.AccountType != null) profile.AccountType = dto.AccountType;
            profile.IsDefault = dto.IsDefault;
            profile.IsActive = dto.IsActive;
            profile.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(profile);

            return true;
        }

        // DELETE - SOFT DELETE
        public async Task<bool> DeleteAsync(int id)
        {
            _logger.LogInformation(
                "Deleting company profile with ID: {Id}", id);

            var profile = await _repository.GetByIdAsync(id);

            if (profile == null || profile.IsDeleted)
                return false;

            if (profile.IsDefault)
            {
                throw new InvalidOperationException(
                    "The default company profile cannot be deleted. " +
                    "Set another profile as default first.");
            }

            profile.IsDeleted = true;
            profile.IsActive = false;
            profile.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(profile);

            return true;
        }

        // VALIDATION
        private static void Validate(CompanyProfileDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.CompanyName))
            {
                throw new ArgumentException(
                    "Company name is required.");
            }

            if (!string.IsNullOrWhiteSpace(dto.Email) &&
                !new System.ComponentModel.DataAnnotations
                    .EmailAddressAttribute().IsValid(dto.Email))
            {
                throw new ArgumentException(
                    "Please provide a valid email address.");
            }
        }
    }
}
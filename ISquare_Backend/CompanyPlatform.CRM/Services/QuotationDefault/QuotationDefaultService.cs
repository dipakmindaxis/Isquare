using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using CompanyPlatform.CRM.DTO.Quotation;
using CompanyPlatform.Core.Repository;
using QuotationDefaultModel =
    CompanyPlatform.Core.Models.CRM.QuotationDefault;

namespace CompanyPlatform.CRM.Services.Quotation
{
    public class QuotationDefaultService : IQuotationDefaultService
    {
        private readonly IRepositories<QuotationDefaultModel> _repository;
        private readonly ILogger<QuotationDefaultService> _logger;

        public QuotationDefaultService(
            IRepositories<QuotationDefaultModel> repository,
            ILogger<QuotationDefaultService> logger)
        {
            _repository = repository;
            _logger = logger;
        }

        // ENTITY TO DTO
        private static QuotationDefaultDto MapToDto(
            QuotationDefaultModel item)
        {
            return new QuotationDefaultDto
            {
                QuotationDefaultId = item.QuotationDefaultId,
                DefaultDeliveryPeriod = item.DefaultDeliveryPeriod,
                PaymentTermId = item.PaymentTermId,
                StandardWarranty = item.StandardWarranty,
                QuotationValidity = item.QuotationValidity,
                StandardTermsAndConditions =
                    item.StandardTermsAndConditions,
                CompanyName = string.IsNullOrWhiteSpace(item.CompanyName)
                    ? "ISQUARE SAFETY EQUIPMENTS PRIVATE LIMITED"
                    : item.CompanyName,
                GSTNumber = string.IsNullOrWhiteSpace(item.GSTNumber)
                    ? "27AAFCI1067H1ZM"
                    : item.GSTNumber,
                CompanyAddress = string.IsNullOrWhiteSpace(item.CompanyAddress)
                    ? "Sr. No. 434/4A, Office B1/13, Goyal Residency B, Kasarwadi, Pune – 411034, Maharashtra, India."
                    : item.CompanyAddress,
                CompanyLogoPath = item.CompanyLogoPath,
                ContactNumber1 = string.IsNullOrWhiteSpace(item.ContactNumber1)
                    ? "8484879312"
                    : item.ContactNumber1,
                ContactNumber2 = string.IsNullOrWhiteSpace(item.ContactNumber2)
                    ? "8484879313"
                    : item.ContactNumber2,
                Email = string.IsNullOrWhiteSpace(item.Email)
                    ? "sales@isquaresafety.com"
                    : item.Email,
                PANNumber = string.IsNullOrWhiteSpace(item.PANNumber)
                    ? "AAFCI1067H"
                    : item.PANNumber,
                IsActive = item.IsActive,
                IsDeleted = item.IsDeleted
            };
        }

        // GET ALL
        public async Task<IEnumerable<QuotationDefaultDto>> GetAllAsync()
        {
            _logger.LogInformation(
                "Fetching quotation default settings.");

            var items = await _repository.GetAll();

            return items
                .Where(x => !x.IsDeleted)
                .OrderBy(x => x.QuotationDefaultId)
                .Select(MapToDto)
                .ToList();
        }

        // GET BY ID
        public async Task<QuotationDefaultDto?> GetByIdAsync(int id)
        {
            _logger.LogInformation(
                "Fetching quotation defaults with ID: {Id}", id);

            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return null;

            return MapToDto(item);
        }

        // CREATE
        public async Task<QuotationDefaultDto> CreateAsync(
            QuotationDefaultDto dto)
        {
            _logger.LogInformation(
                "Creating quotation default settings.");

            Validate(dto);

            var items = await _repository.GetAll();

            if (items.Any(x => !x.IsDeleted && x.IsActive))
            {
                throw new InvalidOperationException(
                    "An active quotation default record already exists. " +
                    "Update the existing record instead.");
            }

            var item = new QuotationDefaultModel
            {
                DefaultDeliveryPeriod = dto.DefaultDeliveryPeriod,
                PaymentTermId = dto.PaymentTermId,
                StandardWarranty = dto.StandardWarranty,
                QuotationValidity = dto.QuotationValidity,
                StandardTermsAndConditions =
                    dto.StandardTermsAndConditions,
                CompanyName = dto.CompanyName?.Trim(),
                GSTNumber = dto.GSTNumber?.Trim().ToUpperInvariant(),
                CompanyAddress = dto.CompanyAddress?.Trim(),
                CompanyLogoPath = dto.CompanyLogoPath?.Trim(),
                ContactNumber1 = dto.ContactNumber1?.Trim(),
                ContactNumber2 = dto.ContactNumber2?.Trim(),
                Email = dto.Email?.Trim(),
                PANNumber = dto.PANNumber?.Trim().ToUpperInvariant(),
                IsActive = true,
                IsDeleted = false,
                CreatedAt = DateTime.UtcNow
            };

            await _repository.Create(item);

            return MapToDto(item);
        }

        // UPDATE
        public async Task<bool> UpdateAsync(
            int id, QuotationDefaultDto dto)
        {
            _logger.LogInformation(
                "Updating quotation defaults with ID: {Id}", id);

            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return false;

            Validate(dto);

            item.DefaultDeliveryPeriod = dto.DefaultDeliveryPeriod;
            item.PaymentTermId = dto.PaymentTermId;
            item.StandardWarranty = dto.StandardWarranty;
            item.QuotationValidity = dto.QuotationValidity;
            item.StandardTermsAndConditions =
                dto.StandardTermsAndConditions;
            item.CompanyName = dto.CompanyName?.Trim();
            item.GSTNumber = dto.GSTNumber?.Trim().ToUpperInvariant();
            item.CompanyAddress = dto.CompanyAddress?.Trim();
            item.CompanyLogoPath = dto.CompanyLogoPath?.Trim();
            item.ContactNumber1 = dto.ContactNumber1?.Trim();
            item.ContactNumber2 = dto.ContactNumber2?.Trim();
            item.Email = dto.Email?.Trim();
            item.PANNumber = dto.PANNumber?.Trim().ToUpperInvariant();
            item.IsActive = dto.IsActive;
            item.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(item);

            return true;
        }

        // DELETE - SOFT DELETE
        public async Task<bool> DeleteAsync(int id)
        {
            _logger.LogInformation(
                "Deleting quotation defaults with ID: {Id}", id);

            var item = await _repository.GetByIdAsync(id);

            if (item == null || item.IsDeleted)
                return false;

            item.IsDeleted = true;
            item.IsActive = false;
            item.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(item);

            return true;
        }

        // VALIDATION
        private static void Validate(QuotationDefaultDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.DefaultDeliveryPeriod))
                throw new ArgumentException(
                    "Default delivery period is required.");

            if (string.IsNullOrWhiteSpace(dto.StandardWarranty))
                throw new ArgumentException(
                    "Standard warranty is required.");

            if (string.IsNullOrWhiteSpace(dto.QuotationValidity))
                throw new ArgumentException(
                    "Quotation validity is required.");

            if (dto.PaymentTermId.HasValue &&
                dto.PaymentTermId.Value <= 0)
            {
                throw new ArgumentException(
                    "PaymentTermId must be a valid positive ID.");
            }

            if (!string.IsNullOrWhiteSpace(dto.Email) &&
                !Regex.IsMatch(dto.Email.Trim(), @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            {
                throw new ArgumentException("Invalid company email format.");
            }

            if (!string.IsNullOrWhiteSpace(dto.ContactNumber1) &&
                !Regex.IsMatch(dto.ContactNumber1.Trim(), @"^\+?[0-9\s\-]{7,20}$"))
            {
                throw new ArgumentException("Invalid Contact Number 1 format.");
            }

            if (!string.IsNullOrWhiteSpace(dto.ContactNumber2) &&
                !Regex.IsMatch(dto.ContactNumber2.Trim(), @"^\+?[0-9\s\-]{7,20}$"))
            {
                throw new ArgumentException("Invalid Contact Number 2 format.");
            }

            if (!string.IsNullOrWhiteSpace(dto.GSTNumber) &&
                !Regex.IsMatch(dto.GSTNumber.Trim().ToUpperInvariant(), @"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"))
            {
                throw new ArgumentException("Invalid GSTIN Number format (e.g., 27AAFCI1067H1ZM).");
            }

            if (!string.IsNullOrWhiteSpace(dto.PANNumber) &&
                !Regex.IsMatch(dto.PANNumber.Trim().ToUpperInvariant(), @"^[A-Z]{5}[0-9]{4}[A-Z]{1}$"))
            {
                throw new ArgumentException("Invalid PAN Number format (e.g., AAFCI1067H).");
            }
        }
    }
}
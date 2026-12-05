using Microsoft.Extensions.Logging;
using CompanyPlatform.CRM.DTO.Quotation;
using CompanyPlatform.Core.Repository;
using CompanyPlatform.CRM.Services.Notification;
using QuotationModel =
    CompanyPlatform.Core.Models.CRM.Quotation;
using EnquiryModel = CompanyPlatform.Core.Models.CRM.Enquiry;
using CompanyModel = CompanyPlatform.Core.Models.CRM.Company;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using BDEUserModel = CompanyPlatform.Core.Models.CRM.BDEUser;
using NotificationModel = CompanyPlatform.Core.Models.CRM.Notification.Notifications;

namespace CompanyPlatform.CRM.Services.Quotation
{
    public class QuotationService : IQuotationService
    {
        private readonly IRepositories<QuotationModel> _repository;
        private readonly IRepositories<EnquiryModel> _enquiryRepository;
        private readonly IRepositories<CompanyModel> _companyRepository;
        private readonly IRepositories<EmployeeModel> _employeeRepository;
        private readonly IRepositories<BDEUserModel> _bdeUserRepository;
        private readonly IRepositories<NotificationModel> _notificationRepository;
        private readonly INotificationHelper _notificationHelper;
        private readonly ILogger<QuotationService> _logger;

        public QuotationService(
            IRepositories<QuotationModel> repository,
            IRepositories<EnquiryModel> enquiryRepository,
            IRepositories<CompanyModel> companyRepository,
            IRepositories<EmployeeModel> employeeRepository,
            IRepositories<BDEUserModel> bdeUserRepository,
            IRepositories<NotificationModel> notificationRepository,
            INotificationHelper notificationHelper,
            ILogger<QuotationService> logger)
        {
            _repository = repository;
            _enquiryRepository = enquiryRepository;
            _companyRepository = companyRepository;
            _employeeRepository = employeeRepository;
            _bdeUserRepository = bdeUserRepository;
            _notificationRepository = notificationRepository;
            _notificationHelper = notificationHelper;
            _logger = logger;
        }

        // GENERATE QUOTATION NUMBER
        private async Task<string> GenerateNextQuotationNumberAsync()
        {
            var quotations = await _repository.GetAll();

            int year = DateTime.UtcNow.Year;
            int maxNumber = 0;

            string prefix = $"QT-{year}-";

            foreach (var quotation in quotations)
            {
                if (string.IsNullOrWhiteSpace(quotation.QuotationNumber))
                    continue;

                var number = quotation.QuotationNumber.Trim();

                if (number.StartsWith(
                    prefix,
                    StringComparison.OrdinalIgnoreCase))
                {
                    var numberPart = number.Substring(prefix.Length);

                    if (int.TryParse(numberPart, out int currentNumber))
                    {
                        if (currentNumber > maxNumber)
                            maxNumber = currentNumber;
                    }
                }
            }

            return $"{prefix}{maxNumber + 1:D3}";
        }

        // DTO MAPPING
        private static QuotationDto MapToDto(QuotationModel quotation)
        {
            return new QuotationDto
            {
                QuotationId = quotation.QuotationId,
                QuotationNumber = quotation.QuotationNumber,
                CustomerId = quotation.CustomerId,
                EnquiryId = quotation.EnquiryId,
                QuotationDate = quotation.QuotationDate,
                RevisionNumber = quotation.RevisionNumber,
                Status = quotation.Status,
                ApprovalStatus = quotation.ApprovalStatus,
                Subtotal = quotation.Subtotal,
                DiscountAmount = quotation.DiscountAmount,
                TaxableAmount = quotation.TaxableAmount,
                TaxAmount = quotation.TaxAmount,
                FreightCharges = quotation.FreightCharges,
                InstallationCharges = quotation.InstallationCharges,
                OtherCharges = quotation.OtherCharges,
                GrandTotal = quotation.GrandTotal,
                DeliveryPeriod = quotation.DeliveryPeriod,
                PaymentTermId = quotation.PaymentTermId,
                Warranty = quotation.Warranty,
                ValidUntil = quotation.ValidUntil,
                TermsAndConditions = quotation.TermsAndConditions,
                Subject = !string.IsNullOrWhiteSpace(quotation.Subject) ? quotation.Subject : "Offer for PPP",
                Greeting = !string.IsNullOrWhiteSpace(quotation.Greeting) ? quotation.Greeting : "Dear Sir/Madam,",
                Introduction = !string.IsNullOrWhiteSpace(quotation.Introduction) ? quotation.Introduction : "We take pleasure in submitting our competitive offer for your requirement.",
                IsActive = quotation.IsActive,
                IsDeleted = quotation.IsDeleted
            };
        }

        // GET ALL
        public async Task<IEnumerable<QuotationDto>>
            GetAllQuotationsAsync()
        {
            _logger.LogInformation("Fetching active quotations.");

            var quotations = await _repository.GetAll();

            return quotations
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.CreatedAt)
                .Select(MapToDto)
                .ToList();
        }

        // GET BY ID
        public async Task<QuotationDto?> GetQuotationByIdAsync(int id)
        {
            _logger.LogInformation(
                "Fetching quotation with ID: {QuotationId}", id);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return null;

            return MapToDto(quotation);
        }

        // CREATE
        public async Task<QuotationDto> CreateQuotationAsync(
            QuotationDto dto)
        {
            _logger.LogInformation(
                "Creating quotation for Customer ID: {CustomerId}",
                dto.CustomerId);

            var quotationNumber =
                await GenerateNextQuotationNumberAsync();

            var quotation = new QuotationModel
            {
                QuotationNumber = quotationNumber,
                CustomerId = dto.CustomerId,
                EnquiryId = dto.EnquiryId,
                QuotationDate = DateTime.UtcNow,
                RevisionNumber = 0,
                Status = "Draft",
                ApprovalStatus = "NotRequired",

                Subtotal = dto.Subtotal,
                DiscountAmount = dto.DiscountAmount,
                TaxableAmount = dto.TaxableAmount,
                TaxAmount = dto.TaxAmount,

                FreightCharges = dto.FreightCharges,
                InstallationCharges = dto.InstallationCharges,
                OtherCharges = dto.OtherCharges,
                GrandTotal = dto.GrandTotal,

                DeliveryPeriod = dto.DeliveryPeriod,
                PaymentTermId = dto.PaymentTermId,
                Warranty = dto.Warranty,
                ValidUntil = dto.ValidUntil,
                TermsAndConditions = dto.TermsAndConditions,
                Subject = !string.IsNullOrWhiteSpace(dto.Subject) ? dto.Subject : "Offer for PPP",
                Greeting = !string.IsNullOrWhiteSpace(dto.Greeting) ? dto.Greeting : "Dear Sir/Madam,",
                Introduction = !string.IsNullOrWhiteSpace(dto.Introduction) ? dto.Introduction : "We take pleasure in submitting our competitive offer for your requirement.",

                IsActive = true,
                IsDeleted = false,
                CreatedAt = DateTime.UtcNow
            };

            await _repository.Create(quotation);

            if (quotation.EnquiryId.HasValue && quotation.EnquiryId.Value > 0)
            {
                await NotifyEnquiryConvertedAsync(quotation.EnquiryId.Value);
            }

            await NotifyQuotationCreatedAsync(quotation);

            return MapToDto(quotation);
        }

        private async Task NotifyQuotationCreatedAsync(QuotationModel quotation)
        {
            try
            {
                int? bdeUserId = null;
                string? bdeUserName = null;

                if (quotation.EnquiryId.HasValue && quotation.EnquiryId.Value > 0)
                {
                    var enquiry = await _enquiryRepository.GetByIdAsync(quotation.EnquiryId.Value);
                    if (enquiry != null && !enquiry.IsDeleted)
                    {
                        bdeUserId = enquiry.BDEUserId;
                        bdeUserName = enquiry.BDEUserName;
                    }
                }

                var company = quotation.CustomerId > 0
                    ? await _companyRepository.GetByIdAsync(quotation.CustomerId)
                    : null;

                if (!bdeUserId.HasValue && company != null && !company.IsDeleted)
                {
                    bdeUserId = company.BDEUserId;
                }

                var salesExecEmpId = await ResolveSalesExecutiveEmployeeIdAsync(bdeUserId, bdeUserName);
                if (!salesExecEmpId.HasValue || salesExecEmpId.Value <= 0)
                    return;

                var companyName = company?.CompanyName ?? company?.CustomerName ?? $"Customer #{quotation.CustomerId}";
                await _notificationHelper.SendNotificationToEmployeeAsync(
                    salesExecEmpId.Value,
                    $"New quotation {quotation.QuotationNumber} for {companyName} has been created.",
                    "Quotation",
                    quotation.QuotationId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send New Quotation Created notification for Quotation {QuotationId}.", quotation.QuotationId);
            }
        }

        private async Task NotifyEnquiryConvertedAsync(int enquiryId)
        {
            try
            {
                var enquiry = await _enquiryRepository.GetByIdAsync(enquiryId);
                if (enquiry == null || enquiry.IsDeleted)
                    return;

                var salesExecEmpId = await ResolveSalesExecutiveEmployeeIdAsync(enquiry.BDEUserId, enquiry.BDEUserName);
                if (!salesExecEmpId.HasValue || salesExecEmpId.Value <= 0)
                    return;

                var existingNotifications = await _notificationRepository.GetAll();
                bool alreadyNotified = existingNotifications.Any(n =>
                    n.EmployeeId == salesExecEmpId.Value &&
                    n.EntityType == "Enquiry" &&
                    n.EntityId == enquiry.EnquiryId &&
                    n.Message.Contains("converted into a quotation", StringComparison.OrdinalIgnoreCase));

                if (alreadyNotified)
                    return;

                await _notificationHelper.SendNotificationToEmployeeAsync(
                    salesExecEmpId.Value,
                    $"Enquiry {enquiry.EnquiryNumber} has been converted into a quotation.",
                    "Enquiry",
                    enquiry.EnquiryId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send Enquiry converted notification for Enquiry {EnquiryId}.", enquiryId);
            }
        }

        private async Task<int?> ResolveSalesExecutiveEmployeeIdAsync(int? bdeUserId, string? bdeUserName)
        {
            var employees = (await _employeeRepository.GetAll()).Where(e => !e.IsDeleted).ToList();

            if (bdeUserId.HasValue && bdeUserId.Value > 0)
            {
                var bdeUsers = (await _bdeUserRepository.GetAll()).Where(b => !b.IsDeleted).ToList();
                var bde = bdeUsers.FirstOrDefault(b => b.ID == bdeUserId.Value);
                if (bde != null && (string.IsNullOrWhiteSpace(bdeUserName) || bde.Value.Trim().Equals(bdeUserName.Trim(), StringComparison.OrdinalIgnoreCase)))
                {
                    var matchedByCode = !string.IsNullOrWhiteSpace(bde.Code)
                        ? employees.FirstOrDefault(e => e.EmployeeCode.Trim().Equals(bde.Code.Trim(), StringComparison.OrdinalIgnoreCase))
                        : null;
                    if (matchedByCode != null) return matchedByCode.ID;

                    var matchedByName = employees.FirstOrDefault(e =>
                        $"{e.FirstName} {e.LastName}".Trim().Equals(bde.Value.Trim(), StringComparison.OrdinalIgnoreCase));
                    if (matchedByName != null) return matchedByName.ID;
                }

                var empById = employees.FirstOrDefault(e => e.ID == bdeUserId.Value);
                if (empById != null) return empById.ID;
            }

            if (!string.IsNullOrWhiteSpace(bdeUserName))
            {
                var empByName = employees.FirstOrDefault(e =>
                    $"{e.FirstName} {e.LastName}".Trim().Equals(bdeUserName.Trim(), StringComparison.OrdinalIgnoreCase));
                if (empByName != null) return empByName.ID;
            }

            return null;
        }

        // UPDATE
        public async Task<bool> UpdateQuotationAsync(
            int id, QuotationDto dto)
        {
            _logger.LogInformation(
                "Updating quotation with ID: {QuotationId}", id);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return false;

            // Update status if provided and valid, otherwise preserve current status.
            if (!string.IsNullOrWhiteSpace(dto.Status))
            {
                ValidateStatus(dto.Status);
                quotation.Status = NormalizeStatus(dto.Status);
            }

            quotation.CustomerId = dto.CustomerId;
            quotation.EnquiryId = dto.EnquiryId;

            quotation.Subtotal = dto.Subtotal;
            quotation.DiscountAmount = dto.DiscountAmount;
            quotation.TaxableAmount = dto.TaxableAmount;
            quotation.TaxAmount = dto.TaxAmount;

            quotation.FreightCharges = dto.FreightCharges;
            quotation.InstallationCharges = dto.InstallationCharges;
            quotation.OtherCharges = dto.OtherCharges;
            quotation.GrandTotal = dto.GrandTotal;

            quotation.DeliveryPeriod = dto.DeliveryPeriod;
            quotation.PaymentTermId = dto.PaymentTermId;
            quotation.Warranty = dto.Warranty;
            quotation.ValidUntil = dto.ValidUntil;
            quotation.TermsAndConditions = dto.TermsAndConditions;
            if (dto.Subject != null)
                quotation.Subject = dto.Subject;
            if (dto.Greeting != null)
                quotation.Greeting = dto.Greeting;
            if (dto.Introduction != null)
                quotation.Introduction = dto.Introduction;

            quotation.IsActive = dto.IsActive;
            quotation.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(quotation);

            return true;
        }

        // UPDATE STATUS
        public async Task<QuotationDto?> UpdateStatusAsync(
            int id, string status)
        {
            if (string.IsNullOrWhiteSpace(status))
                throw new ArgumentException("Status is required.");

            ValidateStatus(status);

            _logger.LogInformation(
                "Updating status of quotation with ID: {QuotationId} to {Status}",
                id, status);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return null;

            quotation.Status = NormalizeStatus(status);
            quotation.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(quotation);

            return MapToDto(quotation);
        }

        private static readonly HashSet<string> ValidStatuses =
            new(StringComparer.OrdinalIgnoreCase)
            {
                "Draft",
                "Sent",
                "UnderReview",
                "Approved",
                "Won",
                "Lost",
                "Cancelled",
                "Revised",
                "Expired"
            };

        private static void ValidateStatus(string status)
        {
            if (!ValidStatuses.Contains(status.Trim()))
            {
                throw new ArgumentException(
                    $"Invalid status '{status}'. Allowed statuses are: {string.Join(", ", ValidStatuses)}.");
            }
        }

        private static string NormalizeStatus(string status)
        {
            var trimmed = status.Trim();
            foreach (var valid in ValidStatuses)
            {
                if (valid.Equals(trimmed, StringComparison.OrdinalIgnoreCase))
                    return valid;
            }
            return trimmed;
        }

        // DELETE - SOFT DELETE
        public async Task<bool> DeleteQuotationAsync(int id)
        {
            _logger.LogInformation(
                "Deleting quotation with ID: {QuotationId}", id);

            var quotation = await _repository.GetByIdAsync(id);

            if (quotation == null || quotation.IsDeleted)
                return false;

            quotation.IsDeleted = true;
            quotation.IsActive = false;
            quotation.UpdatedAt = DateTime.UtcNow;

            await _repository.Update(quotation);

            return true;
        }
    }
}
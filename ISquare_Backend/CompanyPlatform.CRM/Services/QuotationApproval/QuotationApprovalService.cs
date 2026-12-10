using Microsoft.Extensions.Logging;
using CompanyPlatform.CRM.DTO.Quotation;
using CompanyPlatform.Core.Repository;
using CompanyPlatform.CRM.Services.Notification;

using QuotationApprovalModel =
    CompanyPlatform.Core.Models.CRM.QuotationApproval;

using QuotationModel =
    CompanyPlatform.Core.Models.CRM.Quotation;
using EnquiryModel = CompanyPlatform.Core.Models.CRM.Enquiry;
using CompanyModel = CompanyPlatform.Core.Models.CRM.Company;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;

namespace CompanyPlatform.CRM.Services.Quotation
{
    public class QuotationApprovalService : IQuotationApprovalService
    {
        private readonly IRepositories<QuotationApprovalModel>
            _approvalRepository;

        private readonly IRepositories<QuotationModel>
            _quotationRepository;

        private readonly IRepositories<EnquiryModel> _enquiryRepository;
        private readonly IRepositories<CompanyModel> _companyRepository;
        private readonly IRepositories<EmployeeModel> _employeeRepository;
        private readonly INotificationHelper _notificationHelper;
        private readonly ILogger<QuotationApprovalService> _logger;

        public QuotationApprovalService(
            IRepositories<QuotationApprovalModel> approvalRepository,
            IRepositories<QuotationModel> quotationRepository,
            IRepositories<EnquiryModel> enquiryRepository,
            IRepositories<CompanyModel> companyRepository,
            IRepositories<EmployeeModel> employeeRepository,
            INotificationHelper notificationHelper,
            ILogger<QuotationApprovalService> logger)
        {
            _approvalRepository = approvalRepository;
            _quotationRepository = quotationRepository;
            _enquiryRepository = enquiryRepository;
            _companyRepository = companyRepository;
            _employeeRepository = employeeRepository;
            _notificationHelper = notificationHelper;
            _logger = logger;
        }

        public async Task<IEnumerable<QuotationApprovalDto>> GetAllAsync()
        {
            var approvals = await _approvalRepository.GetAll();

            return approvals
                .Where(x => !x.IsDeleted)
                .OrderByDescending(x => x.RequestedAt)
                .Select(MapToDto)
                .ToList();
        }

        public async Task<QuotationApprovalDto?> GetByIdAsync(int id)
        {
            var approval =
                await _approvalRepository.GetByIdAsync(id);

            if (approval == null || approval.IsDeleted)
                return null;

            return MapToDto(approval);
        }

        public async Task<IEnumerable<QuotationApprovalDto>>
            GetByQuotationIdAsync(int quotationId)
        {
            var approvals = await _approvalRepository.GetAll();

            return approvals
                .Where(x =>
                    x.QuotationId == quotationId &&
                    !x.IsDeleted)
                .OrderByDescending(x => x.RequestedAt)
                .Select(MapToDto)
                .ToList();
        }

        public async Task<QuotationApprovalDto> CreateAsync(
            CreateQuotationApprovalDto dto,
            string? requestedBy)
        {
            var quotation =
                await _quotationRepository.GetByIdAsync(dto.QuotationId);

            if (quotation == null || quotation.IsDeleted)
                throw new KeyNotFoundException("Quotation not found.");

            if (string.Equals(
                quotation.ApprovalStatus,
                "Approved",
                StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "This quotation is already approved.");
            }

            var approvals = await _approvalRepository.GetAll();

            bool pendingExists = approvals.Any(x =>
                x.QuotationId == dto.QuotationId &&
                !x.IsDeleted &&
                string.Equals(
                    x.ApprovalStatus,
                    "Pending",
                    StringComparison.OrdinalIgnoreCase));

            if (pendingExists)
            {
                throw new InvalidOperationException(
                    "A pending approval request already exists.");
            }

            var now = DateTime.UtcNow;

            var approval = new QuotationApprovalModel
            {
                QuotationId = dto.QuotationId,
                ApprovalStatus = "Pending",
                ApprovalReason = dto.ApprovalReason,
                RequestedBy = requestedBy,
                RequestedAt = now,
                CreatedAt = now,
                IsActive = true,
                IsDeleted = false
            };

            await _approvalRepository.Create(approval);

            quotation.ApprovalStatus = "Pending";
            quotation.UpdatedAt = now;

            await _quotationRepository.Update(quotation);

            _logger.LogInformation(
                "Approval requested for quotation {QuotationId}",
                dto.QuotationId);

            await NotifyApprovalRequestedAsync(quotation, requestedBy);

            return MapToDto(approval);
        }

        public async Task<QuotationApprovalDto?> DecideAsync(
            int id,
            DecideQuotationApprovalDto dto,
            string? approvedBy)
        {
            var approval =
                await _approvalRepository.GetByIdAsync(id);

            if (approval == null || approval.IsDeleted)
                return null;

            if (!string.Equals(
                approval.ApprovalStatus,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "This approval request has already been processed.");
            }

            var decision = dto.Decision.Trim();

            if (!decision.Equals(
                    "Approved",
                    StringComparison.OrdinalIgnoreCase) &&
                !decision.Equals(
                    "Rejected",
                    StringComparison.OrdinalIgnoreCase))
            {
                throw new ArgumentException(
                    "Decision must be Approved or Rejected.");
            }

            var quotation =
                await _quotationRepository.GetByIdAsync(
                    approval.QuotationId);

            if (quotation == null || quotation.IsDeleted)
                throw new KeyNotFoundException("Quotation not found.");

            decision = decision.Equals(
                "Approved",
                StringComparison.OrdinalIgnoreCase)
                    ? "Approved"
                    : "Rejected";

            var now = DateTime.UtcNow;

            approval.ApprovalStatus = decision;
            approval.ApprovedBy = approvedBy;
            approval.ApprovedAt = now;
            approval.ApproverComments = dto.ApproverComments;
            approval.UpdatedAt = now;

            quotation.ApprovalStatus = decision;
            quotation.UpdatedAt = now;

            await _approvalRepository.Update(approval);
            await _quotationRepository.Update(quotation);

            _logger.LogInformation(
                "Approval {ApprovalId} processed: {Decision}",
                id,
                decision);

            await NotifyApprovalDecisionAsync(quotation, approval.RequestedBy, decision);

            return MapToDto(approval);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var approval =
                await _approvalRepository.GetByIdAsync(id);

            if (approval == null || approval.IsDeleted)
                return false;

            approval.IsDeleted = true;
            approval.IsActive = false;
            approval.UpdatedAt = DateTime.UtcNow;

            await _approvalRepository.Update(approval);

            return true;
        }

        private static QuotationApprovalDto MapToDto(
            QuotationApprovalModel model)
        {
            return new QuotationApprovalDto
            {
                QuotationApprovalId = model.QuotationApprovalId,
                QuotationId = model.QuotationId,
                ApprovalStatus = model.ApprovalStatus,
                ApprovalReason = model.ApprovalReason,
                RequestedBy = model.RequestedBy,
                RequestedAt = model.RequestedAt,
                ApprovedBy = model.ApprovedBy,
                ApprovedAt = model.ApprovedAt,
                ApproverComments = model.ApproverComments
            };
        }

        private async Task NotifyApprovalRequestedAsync(QuotationModel quotation, string? requestedBy)
        {
            try
            {
                var approverIds = await ResolveAuthorizedApproverIdsAsync(quotation, requestedBy);
                foreach (var approverId in approverIds)
                {
                    await _notificationHelper.SendNotificationToEmployeeAsync(
                        approverId,
                        $"Quotation {quotation.QuotationNumber} requires your approval.",
                        "Quotation",
                        quotation.QuotationId);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send Quotation Approval Requested notification for Quotation {QuotationId}.", quotation.QuotationId);
            }
        }

        private async Task NotifyApprovalDecisionAsync(QuotationModel quotation, string? requestedBy, string decision)
        {
            try
            {
                var requesterId = await ResolveEmployeeIdFromUserAsync(requestedBy);
                if (!requesterId.HasValue || requesterId.Value <= 0)
                    return;

                var message = decision.Equals("Approved", StringComparison.OrdinalIgnoreCase)
                    ? $"Your quotation {quotation.QuotationNumber} has been approved."
                    : $"Your quotation {quotation.QuotationNumber} has been rejected internally.";

                await _notificationHelper.SendNotificationToEmployeeAsync(
                    requesterId.Value,
                    message,
                    "Quotation",
                    quotation.QuotationId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send Quotation Approval Decision notification for Quotation {QuotationId}.", quotation.QuotationId);
            }
        }

        private async Task<HashSet<int>> ResolveAuthorizedApproverIdsAsync(QuotationModel quotation, string? requestedBy)
        {
            var approverIds = new HashSet<int>();
            var employees = (await _employeeRepository.GetAll()).Where(e => !e.IsDeleted).ToList();

            if (quotation.EnquiryId.HasValue && quotation.EnquiryId.Value > 0)
            {
                var enquiry = await _enquiryRepository.GetByIdAsync(quotation.EnquiryId.Value);
                if (enquiry != null && !enquiry.IsDeleted && enquiry.SalesManagerId.HasValue && enquiry.SalesManagerId.Value > 0)
                {
                    if (employees.Any(e => e.ID == enquiry.SalesManagerId.Value))
                    {
                        approverIds.Add(enquiry.SalesManagerId.Value);
                    }
                }
            }

            if (approverIds.Count == 0 && quotation.CustomerId > 0)
            {
                var company = await _companyRepository.GetByIdAsync(quotation.CustomerId);
                if (company != null && !company.IsDeleted)
                {
                    var directorId = company.DirectorId ?? company.SalesManagerId;
                    if (directorId.HasValue && directorId.Value > 0 && employees.Any(e => e.ID == directorId.Value))
                    {
                        approverIds.Add(directorId.Value);
                    }
                }
            }

            if (approverIds.Count == 0)
            {
                var requesterId = await ResolveEmployeeIdFromUserAsync(requestedBy);
                if (requesterId.HasValue)
                {
                    var requester = employees.FirstOrDefault(e => e.ID == requesterId.Value);
                    if (requester?.ReportingTo is int reportingTo && reportingTo > 0 && employees.Any(e => e.ID == reportingTo))
                    {
                        approverIds.Add(reportingTo);
                    }
                }
            }

            if (approverIds.Count == 0)
            {
                foreach (var director in employees.Where(e => e.DesignationID == 1))
                {
                    approverIds.Add(director.ID);
                }
            }

            return approverIds;
        }

        private async Task<int?> ResolveEmployeeIdFromUserAsync(string? userIdentifier)
        {
            if (string.IsNullOrWhiteSpace(userIdentifier))
                return null;

            var trimmed = userIdentifier.Trim();
            var employees = (await _employeeRepository.GetAll()).Where(e => !e.IsDeleted).ToList();

            var byUserId = employees.FirstOrDefault(e =>
                !string.IsNullOrWhiteSpace(e.UserId) &&
                e.UserId.Trim().Equals(trimmed, StringComparison.OrdinalIgnoreCase));
            if (byUserId != null) return byUserId.ID;

            if (int.TryParse(trimmed, out var parsedId) && parsedId > 0)
            {
                var byId = employees.FirstOrDefault(e => e.ID == parsedId);
                if (byId != null) return byId.ID;
            }

            var byName = employees.FirstOrDefault(e =>
                $"{e.FirstName} {e.LastName}".Trim().Equals(trimmed, StringComparison.OrdinalIgnoreCase));
            return byName?.ID;
        }
    }
}
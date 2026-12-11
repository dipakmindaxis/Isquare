using Microsoft.Extensions.Logging;
using CompanyPlatform.CRM.DTO.FollowUp;
using CompanyPlatform.Core.Repository;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.CRM.Services.Notification;
using FollowUpEntity = CompanyPlatform.Core.Models.CRM.FollowUp;
using CompanyModel = CompanyPlatform.Core.Models.CRM.Company;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using BDEUserModel = CompanyPlatform.Core.Models.CRM.BDEUser;
using CustomerStatusModel = CompanyPlatform.Core.Models.CRM.CustomerStatus;
using PriorityModel = CompanyPlatform.Core.Models.CRM.Priority;
namespace CompanyPlatform.CRM.Services.FollowUp
{
    public class FollowUpService : IFollowUpService
    {
        private readonly IRepositories<FollowUpEntity> _repository;
        private readonly IRepositories<CompanyModel> _companyRepository;
        private readonly IRepositories<EmployeeModel> _employeeRepository;
        private readonly IRepositories<BDEUserModel> _bdeUserRepository;
        private readonly IRepositories<CustomerStatusModel> _statusRepository;
        private readonly IRepositories<PriorityModel> _priorityRepository;
        private readonly INotificationHelper _notificationHelper;
        private readonly ILogger<FollowUpService> _logger;

        public FollowUpService(
            IRepositories<FollowUpEntity> repository,
            IRepositories<CompanyModel> companyRepository,
            IRepositories<EmployeeModel> employeeRepository,
            IRepositories<BDEUserModel> bdeUserRepository,
            IRepositories<CustomerStatusModel> statusRepository,
            IRepositories<PriorityModel> priorityRepository,
            INotificationHelper notificationHelper,
            ILogger<FollowUpService> logger)
        {
            _repository = repository;
            _companyRepository = companyRepository;
            _employeeRepository = employeeRepository;
            _bdeUserRepository = bdeUserRepository;
            _statusRepository = statusRepository;
            _priorityRepository = priorityRepository;
            _notificationHelper = notificationHelper;
            _logger = logger;
        }

        public async Task<IEnumerable<FollowUpDto>> GetAllFollowUpsAsync()
        {
            _logger.LogInformation("Fetching all FollowUps.");

            var followUps = await _repository.GetAll();

            return followUps
                .Where(x => x.IsActive)
                .Select(x => new FollowUpDto
                {
                    FollowUpId = x.FollowUpId,
                    CompanyId = x.CompanyId,
                    UserId = x.UserId,
                    FollowUpDate = x.FollowUpDate,
                    Remarks = x.Remarks,
                    StatusId = x.StatusId,
                    PriorityId = x.PriorityId,
                    NextFollowUpDate = x.NextFollowUpDate,
                    IsActive = x.IsActive,
                    IsDeleted = x.IsDeleted
                });
        }

        public async Task<FollowUpDto?> GetFollowUpByIdAsync(int id)
        {
            _logger.LogInformation("Fetching FollowUp with ID : {Id}", id);

            var followUp = await _repository.GetByIdAsync(id);

            if (followUp == null || !followUp.IsActive)
            {
                _logger.LogWarning("FollowUp not found.");
                return null;
            }

            return new FollowUpDto
            {
                FollowUpId = followUp.FollowUpId,
                CompanyId = followUp.CompanyId,
                UserId = followUp.UserId,
                FollowUpDate = followUp.FollowUpDate,
                Remarks = followUp.Remarks,
                StatusId = followUp.StatusId,
                PriorityId = followUp.PriorityId,
                NextFollowUpDate = followUp.NextFollowUpDate,
                IsActive = followUp.IsActive,
                IsDeleted = followUp.IsDeleted
            };
        }

        public async Task<FollowUpDto> CreateFollowUpAsync(FollowUpDto dto)
        {
            _logger.LogInformation("Creating FollowUp.");

            var followUp = new FollowUpEntity
            {
                CompanyId = dto.CompanyId,
                UserId = dto.UserId,
                FollowUpDate = dto.FollowUpDate,
                Remarks = dto.Remarks,
                StatusId = dto.StatusId,
                PriorityId = dto.PriorityId,
                NextFollowUpDate = dto.NextFollowUpDate,
                IsActive = true,
                IsDeleted = false
            };

            await _repository.Create(followUp);

            await NotifyFollowUpCreatedAsync(followUp);

            dto.FollowUpId = followUp.FollowUpId;
            dto.IsActive = followUp.IsActive;
            dto.IsDeleted = followUp.IsDeleted;

            return dto;
        }

        public async Task<bool> UpdateFollowUpAsync(int id, FollowUpDto dto)
        {
            _logger.LogInformation("Updating FollowUp.");

            var followUp = await _repository.GetByIdAsync(id);

            if (followUp == null || !followUp.IsActive)
                return false;

            // Capture previous values before mutation
            int oldUserId = followUp.UserId;
            DateTime oldFollowUpDate = followUp.FollowUpDate;
            DateTime? oldNextFollowUpDate = followUp.NextFollowUpDate;
            int oldStatusId = followUp.StatusId;
            int oldPriorityId = followUp.PriorityId;

            followUp.CompanyId = dto.CompanyId;
            followUp.UserId = dto.UserId;
            followUp.FollowUpDate = dto.FollowUpDate;
            followUp.Remarks = dto.Remarks;
            followUp.StatusId = dto.StatusId;
            followUp.PriorityId = dto.PriorityId;
            followUp.NextFollowUpDate = dto.NextFollowUpDate;

            await _repository.Update(followUp);

            await NotifyFollowUpUpdatedAsync(
                followUp,
                oldUserId,
                oldFollowUpDate,
                oldNextFollowUpDate,
                oldStatusId,
                oldPriorityId);

            return true;
        }

        public async Task<bool> DeleteFollowUpAsync(int id)
        {
            _logger.LogInformation("Deleting FollowUp.");

            var followUp = await _repository.GetByIdAsync(id);

            if (followUp == null)
                return false;

            followUp.IsActive = false;
            followUp.IsDeleted = true;

            await _repository.Update(followUp);

            return true;
        }

        private async Task NotifyFollowUpCreatedAsync(FollowUpEntity followUp)
        {
            try
            {
                var empId = await ResolveEmployeeIdAsync(followUp.UserId);
                if (!empId.HasValue || empId.Value <= 0)
                    return;

                var companyName = await ResolveCompanyNameAsync(followUp.CompanyId);
                var targetDate = (followUp.NextFollowUpDate ?? followUp.FollowUpDate).ToString("dd MMM yyyy");
                await SendFollowUpNotificationSafeAsync(
                    empId.Value,
                    $"A new follow-up for {companyName} has been assigned to you (Date: {targetDate}).",
                    followUp.FollowUpId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send creation notification for FollowUp {FollowUpId}.", followUp.FollowUpId);
            }
        }

        private async Task NotifyFollowUpUpdatedAsync(
            FollowUpEntity followUp,
            int oldUserId,
            DateTime oldFollowUpDate,
            DateTime? oldNextFollowUpDate,
            int oldStatusId,
            int oldPriorityId)
        {
            try
            {
                var companyName = await ResolveCompanyNameAsync(followUp.CompanyId);
                var oldEmpId = await ResolveEmployeeIdAsync(oldUserId);
                var newEmpId = await ResolveEmployeeIdAsync(followUp.UserId);

                // 1. Follow-Up Reassigned
                if (oldEmpId != newEmpId)
                {
                    if (newEmpId.HasValue && newEmpId.Value > 0)
                    {
                        var assignMsg = oldEmpId.HasValue && oldEmpId.Value > 0
                            ? $"Follow-up for {companyName} has been reassigned to you."
                            : $"Follow-up for {companyName} has been assigned to you.";
                        await SendFollowUpNotificationSafeAsync(newEmpId.Value, assignMsg, followUp.FollowUpId);
                    }

                    if (oldEmpId.HasValue && oldEmpId.Value > 0)
                    {
                        var newEmpName = await ResolveEmployeeDisplayNameAsync(newEmpId);
                        var prevMsg = !string.IsNullOrWhiteSpace(newEmpName)
                            ? $"Follow-up for {companyName} has been reassigned to {newEmpName}."
                            : $"Follow-up for {companyName} is no longer assigned to you.";
                        await SendFollowUpNotificationSafeAsync(oldEmpId.Value, prevMsg, followUp.FollowUpId);
                    }
                }

                // 2. Follow-Up Date / Next Follow-Up Date Changed
                bool followUpDateChanged = oldFollowUpDate.Date != followUp.FollowUpDate.Date;
                bool nextDateChanged = oldNextFollowUpDate?.Date != followUp.NextFollowUpDate?.Date;
                if ((followUpDateChanged || nextDateChanged) && newEmpId.HasValue && newEmpId.Value > 0)
                {
                    var effectiveDate = (followUp.NextFollowUpDate ?? followUp.FollowUpDate).ToString("dd MMM yyyy");
                    await SendFollowUpNotificationSafeAsync(
                        newEmpId.Value,
                        $"Follow-up schedule for {companyName} has been updated to {effectiveDate}.",
                        followUp.FollowUpId);
                }

                // 3. Status Changed
                if (oldStatusId != followUp.StatusId && newEmpId.HasValue && newEmpId.Value > 0)
                {
                    var status = await _statusRepository.GetByIdAsync(followUp.StatusId);
                    var statusName = status?.StatusName ?? "Updated";
                    await SendFollowUpNotificationSafeAsync(
                        newEmpId.Value,
                        $"Status for follow-up ({companyName}) has been updated to {statusName}.",
                        followUp.FollowUpId);
                }

                // 4. Priority Changed
                if (oldPriorityId != followUp.PriorityId && newEmpId.HasValue && newEmpId.Value > 0)
                {
                    var priority = await _priorityRepository.GetByIdAsync(followUp.PriorityId);
                    var priorityName = priority?.PriorityName ?? "Updated";
                    await SendFollowUpNotificationSafeAsync(
                        newEmpId.Value,
                        $"Priority for follow-up ({companyName}) has been changed to {priorityName}.",
                        followUp.FollowUpId);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send update notifications for FollowUp {FollowUpId}.", followUp.FollowUpId);
            }
        }

        private async Task<int?> ResolveEmployeeIdAsync(int candidateId)
        {
            if (candidateId <= 0)
                return null;

            var employees = (await _employeeRepository.GetAll()).Where(e => !e.IsDeleted).ToList();
            var bdeUsers = (await _bdeUserRepository.GetAll()).Where(b => !b.IsDeleted).ToList();

            var bde = bdeUsers.FirstOrDefault(b => b.ID == candidateId);
            if (bde != null)
            {
                var byCode = !string.IsNullOrWhiteSpace(bde.Code)
                    ? employees.FirstOrDefault(e => e.EmployeeCode.Trim().Equals(bde.Code.Trim(), StringComparison.OrdinalIgnoreCase))
                    : null;
                if (byCode != null) return byCode.ID;

                var byName = employees.FirstOrDefault(e =>
                    $"{e.FirstName} {e.LastName}".Trim().Equals(bde.Value.Trim(), StringComparison.OrdinalIgnoreCase));
                if (byName != null) return byName.ID;
            }

            var empById = employees.FirstOrDefault(e => e.ID == candidateId);
            return empById?.ID;
        }

        private async Task<string> ResolveCompanyNameAsync(int companyId)
        {
            var company = await _companyRepository.GetByIdAsync(companyId);
            return company?.CompanyName ?? company?.CustomerName ?? $"Company #{companyId}";
        }

        private async Task<string> ResolveEmployeeDisplayNameAsync(int? employeeId)
        {
            if (!employeeId.HasValue || employeeId.Value <= 0)
                return string.Empty;

            var emp = await _employeeRepository.GetByIdAsync(employeeId.Value);
            return emp != null && !emp.IsDeleted
                ? $"{emp.FirstName} {emp.LastName}".Trim()
                : string.Empty;
        }

        private async Task SendFollowUpNotificationSafeAsync(int employeeId, string message, int followUpId)
        {
            try
            {
                await _notificationHelper.SendNotificationToEmployeeAsync(employeeId, message, "FollowUp", followUpId);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Notification delivery failed for Employee {EmployeeId} on FollowUp {FollowUpId}.", employeeId, followUpId);
            }
        }
    }
}
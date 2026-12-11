using CompanyPlatform.Core.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using EmployeeModel = CompanyPlatform.Core.Models.CRM.Employee.Employee;
using BDEUserModel = CompanyPlatform.Core.Models.CRM.BDEUser;
using QuotationCustomerResponseModel = CompanyPlatform.Core.Models.CRM.QuotationCustomerResponse;

namespace CompanyPlatform.CRM.Services.Notification
{
    public class UpcomingEventNotificationService : BackgroundService
    {
        private readonly ILogger<UpcomingEventNotificationService> _logger;
        private readonly IServiceProvider _serviceProvider;
        private static readonly TimeSpan CheckInterval = TimeSpan.FromMinutes(30);

        public UpcomingEventNotificationService(
            ILogger<UpcomingEventNotificationService> logger,
            IServiceProvider serviceProvider)
        {
            _logger = logger;
            _serviceProvider = serviceProvider;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("UpcomingEventNotificationService is starting.");

            try
            {
                await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await CheckAndCreateNotificationsAsync(stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "An error occurred during UpcomingEventNotificationService execution.");
                }

                try
                {
                    await Task.Delay(CheckInterval, stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
            }

            _logger.LogInformation("UpcomingEventNotificationService stopped.");
        }

        private static (DateTime IstNow, DateTime TodayIst, DateTime TomorrowIst, DateTime TodayIstStartUtc) GetIndiaDateWindow()
        {
            TimeZoneInfo istZone;
            try
            {
                istZone = TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
            }
            catch (TimeZoneNotFoundException)
            {
                try
                {
                    istZone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Kolkata");
                }
                catch (TimeZoneNotFoundException)
                {
                    var utcNowFallback = DateTime.UtcNow;
                    var istNowFallback = utcNowFallback.AddHours(5.5);
                    var todayFallback = istNowFallback.Date;
                    return (istNowFallback, todayFallback, todayFallback.AddDays(1), todayFallback.AddHours(-5.5));
                }
            }

            var istNow = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, istZone);
            var todayIst = istNow.Date;
            var tomorrowIst = todayIst.AddDays(1);
            var todayIstStartUtc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(todayIst, DateTimeKind.Unspecified), istZone);

            return (istNow, todayIst, tomorrowIst, todayIstStartUtc);
        }

        private async Task CheckAndCreateNotificationsAsync(CancellationToken stoppingToken)
        {
            using var scope = _serviceProvider.CreateScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDBContext>();
            var notificationHelper = scope.ServiceProvider.GetRequiredService<INotificationHelper>();

            var (istNow, todayIst, tomorrowIst, todayIstStartUtc) = GetIndiaDateWindow();
            int enquiryRemindersCount = await ProcessEnquiryFollowUpRemindersAsync(
                dbContext,
                notificationHelper,
                todayIst,
                tomorrowIst,
                todayIstStartUtc,
                stoppingToken);

            int quotationRemindersCount = await ProcessQuotationRemindersAsync(
                dbContext,
                notificationHelper,
                todayIst,
                tomorrowIst,
                todayIstStartUtc,
                stoppingToken);

            int salesActivityRemindersCount = await ProcessSalesActivityRemindersAsync(
                dbContext,
                notificationHelper,
                istNow,
                todayIst,
                tomorrowIst,
                todayIstStartUtc,
                stoppingToken);

            int followUpRemindersCount = await ProcessFollowUpMasterRemindersAsync(
                dbContext,
                notificationHelper,
                todayIst,
                tomorrowIst,
                todayIstStartUtc,
                stoppingToken);

            _logger.LogInformation(
                "UpcomingEventNotificationService cycle complete (IST Date: {IstDate:yyyy-MM-dd}). Enquiry: {EnquiryCount}, Quotation: {QuotationCount}, SalesActivity: {ActivityCount}, FollowUp: {FollowUpCount}",
                todayIst,
                enquiryRemindersCount,
                quotationRemindersCount,
                salesActivityRemindersCount,
                followUpRemindersCount);
        }

        private async Task<int> ProcessEnquiryFollowUpRemindersAsync(
            ApplicationDBContext dbContext,
            INotificationHelper notificationHelper,
            DateTime todayIst,
            DateTime tomorrowIst,
            DateTime todayIstStartUtc,
            CancellationToken stoppingToken)
        {
            int sentCount = 0;

            var statuses = await dbContext.EnquiryStatuses
                .AsNoTracking()
                .ToDictionaryAsync(s => s.EnquiryStatusId, s => s.EnquiryStatusName, stoppingToken);

            var employees = await dbContext.Tbl_Employee
                .AsNoTracking()
                .Where(e => !e.IsDeleted)
                .ToListAsync(stoppingToken);

            var bdeUsers = await dbContext.BDEUsers
                .AsNoTracking()
                .Where(b => !b.IsDeleted)
                .ToListAsync(stoppingToken);

            var enquiries = await dbContext.Enquiries
                .AsNoTracking()
                .Where(e => !e.IsDeleted && e.IsActive && e.NextFollowUpDate.HasValue)
                .ToListAsync(stoppingToken);

            foreach (var enquiry in enquiries)
            {
                statuses.TryGetValue(enquiry.EnquiryStatusId, out var statusName);
                if (IsClosedEnquiryStatus(statusName))
                {
                    continue;
                }

                var followUpDate = enquiry.NextFollowUpDate!.Value.Date;
                var salesExecEmpId = ResolveEmployeeId(enquiry.BDEUserId, enquiry.BDEUserName, employees, bdeUsers, checkBdeUserTable: true);
                var directorEmpId = ResolveEmployeeId(enquiry.SalesManagerId, enquiry.SalesManagerName, employees, bdeUsers, checkBdeUserTable: false);

                if (followUpDate == tomorrowIst)
                {
                    if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                    {
                        var message = $"Reminder: Your follow-up for Enquiry {enquiry.EnquiryNumber} is due tomorrow.";
                        if (await TrySendEnquiryReminderAsync(dbContext, notificationHelper, salesExecEmpId.Value, enquiry.EnquiryId, message, "due tomorrow", todayIstStartUtc, stoppingToken))
                        {
                            sentCount++;
                        }
                    }
                }
                else if (followUpDate == todayIst)
                {
                    if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                    {
                        var message = $"Your follow-up for Enquiry {enquiry.EnquiryNumber} is due today.";
                        if (await TrySendEnquiryReminderAsync(dbContext, notificationHelper, salesExecEmpId.Value, enquiry.EnquiryId, message, "due today", todayIstStartUtc, stoppingToken))
                        {
                            sentCount++;
                        }
                    }
                }
                else if (followUpDate < todayIst)
                {
                    var recipients = new HashSet<int>();
                    if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                    {
                        recipients.Add(salesExecEmpId.Value);
                    }
                    if (directorEmpId.HasValue && directorEmpId.Value > 0)
                    {
                        recipients.Add(directorEmpId.Value);
                    }

                    var message = $"Overdue: Follow-up for Enquiry {enquiry.EnquiryNumber} was due on {followUpDate:dd MMM yyyy}.";
                    foreach (var recipientId in recipients)
                    {
                        if (await TrySendEnquiryReminderAsync(dbContext, notificationHelper, recipientId, enquiry.EnquiryId, message, "Overdue: Follow-up for Enquiry", todayIstStartUtc, stoppingToken))
                        {
                            sentCount++;
                        }
                    }
                }
            }

            return sentCount;
        }

        private async Task<int> ProcessQuotationRemindersAsync(
            ApplicationDBContext dbContext,
            INotificationHelper notificationHelper,
            DateTime todayIst,
            DateTime tomorrowIst,
            DateTime todayIstStartUtc,
            CancellationToken stoppingToken)
        {
            int sentCount = 0;

            var employees = await dbContext.Tbl_Employee
                .AsNoTracking()
                .Where(e => !e.IsDeleted)
                .ToListAsync(stoppingToken);

            var bdeUsers = await dbContext.BDEUsers
                .AsNoTracking()
                .Where(b => !b.IsDeleted)
                .ToListAsync(stoppingToken);

            var companies = await dbContext.Companies
                .AsNoTracking()
                .Where(c => !c.IsDeleted)
                .ToDictionaryAsync(c => c.CompanyId, stoppingToken);

            var enquiries = await dbContext.Enquiries
                .AsNoTracking()
                .Where(e => !e.IsDeleted)
                .ToDictionaryAsync(e => e.EnquiryId, stoppingToken);

            var quotations = await dbContext.Quotations
                .AsNoTracking()
                .Where(q => !q.IsDeleted && q.IsActive)
                .ToListAsync(stoppingToken);

            var customerResponses = await dbContext.Set<QuotationCustomerResponseModel>()
                .AsNoTracking()
                .ToListAsync(stoppingToken);

            var finalizedQuotationIds = customerResponses
                .Where(r => !r.IsRevoked &&
                            (r.ResponseStatus.Equals("Accepted", StringComparison.OrdinalIgnoreCase) ||
                             r.ResponseStatus.Equals("Rejected", StringComparison.OrdinalIgnoreCase)))
                .Select(r => r.QuotationId)
                .ToHashSet();

            // 1. Quotation Validity / Expiry Reminders
            foreach (var quotation in quotations)
            {
                if (!quotation.ValidUntil.HasValue)
                    continue;

                if (IsClosedQuotationStatus(quotation.Status) || finalizedQuotationIds.Contains(quotation.QuotationId))
                    continue;

                var (salesExecEmpId, directorEmpId, _) = ResolveQuotationEmployees(
                    quotation,
                    enquiries,
                    companies,
                    employees,
                    bdeUsers);

                var validUntilDate = quotation.ValidUntil.Value.Date;

                if (validUntilDate == tomorrowIst)
                {
                    if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                    {
                        var message = $"Quotation {quotation.QuotationNumber} will expire tomorrow.";
                        if (await TrySendEntityReminderAsync(dbContext, notificationHelper, salesExecEmpId.Value, "Quotation", quotation.QuotationId, message, "will expire tomorrow", todayIstStartUtc, stoppingToken))
                        {
                            sentCount++;
                        }
                    }
                }
                else if (validUntilDate == todayIst)
                {
                    if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                    {
                        var message = $"Quotation {quotation.QuotationNumber} expires today.";
                        if (await TrySendEntityReminderAsync(dbContext, notificationHelper, salesExecEmpId.Value, "Quotation", quotation.QuotationId, message, "expires today", todayIstStartUtc, stoppingToken))
                        {
                            sentCount++;
                        }
                    }
                }
                else if (validUntilDate < todayIst)
                {
                    var recipients = new HashSet<int>();
                    if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                        recipients.Add(salesExecEmpId.Value);
                    if (directorEmpId.HasValue && directorEmpId.Value > 0)
                        recipients.Add(directorEmpId.Value);

                    var message = $"Quotation {quotation.QuotationNumber} expired on {validUntilDate:dd MMM yyyy}.";
                    foreach (var recipientId in recipients)
                    {
                        if (await TrySendEntityReminderAsync(dbContext, notificationHelper, recipientId, "Quotation", quotation.QuotationId, message, "expired on", todayIstStartUtc, stoppingToken))
                        {
                            sentCount++;
                        }
                    }
                }
            }

            // 2. Customer Response Pending Reminders (3+ days after email sent, before response link expires)
            var pendingCutoffUtc = DateTime.UtcNow.AddDays(-3);
            var quotationMap = quotations.ToDictionary(q => q.QuotationId);

            foreach (var response in customerResponses)
            {
                if (response.IsRevoked ||
                    !response.ResponseStatus.Equals("Pending", StringComparison.OrdinalIgnoreCase) ||
                    !response.EmailSentAt.HasValue ||
                    response.EmailSentAt.Value > pendingCutoffUtc ||
                    response.ExpiresAt < DateTime.UtcNow)
                {
                    continue;
                }

                if (!quotationMap.TryGetValue(response.QuotationId, out var quotation))
                    continue;

                if (IsClosedQuotationStatus(quotation.Status) || finalizedQuotationIds.Contains(quotation.QuotationId))
                    continue;

                var (salesExecEmpId, _, companyName) = ResolveQuotationEmployees(
                    quotation,
                    enquiries,
                    companies,
                    employees,
                    bdeUsers);

                if (salesExecEmpId.HasValue && salesExecEmpId.Value > 0)
                {
                    var message = $"Customer response is pending for Quotation {quotation.QuotationNumber} ({companyName}). Please follow up.";
                    if (await TrySendEntityReminderAsync(dbContext, notificationHelper, salesExecEmpId.Value, "Quotation", quotation.QuotationId, message, "Customer response is pending for Quotation", todayIstStartUtc, stoppingToken))
                    {
                        sentCount++;
                    }
                }
            }

            return sentCount;
        }

        private async Task<bool> TrySendEntityReminderAsync(
            ApplicationDBContext dbContext,
            INotificationHelper notificationHelper,
            int employeeId,
            string entityType,
            int entityId,
            string message,
            string duplicateTag,
            DateTime todayIstStartUtc,
            CancellationToken stoppingToken)
        {
            try
            {
                bool alreadySent = await dbContext.Tbl_Notifications
                    .AsNoTracking()
                    .AnyAsync(
                        n => n.EmployeeId == employeeId &&
                             n.EntityType == entityType &&
                             n.EntityId == entityId &&
                             n.CreatedAt >= todayIstStartUtc &&
                             n.Message.Contains(duplicateTag),
                        stoppingToken);

                if (alreadySent)
                {
                    return false;
                }

                await notificationHelper.SendNotificationToEmployeeAsync(
                    employeeId,
                    message,
                    entityType,
                    entityId);

                return true;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(
                    ex,
                    "Failed to send {EntityType} reminder for ID {EntityId} to Employee {EmployeeId}.",
                    entityType,
                    entityId,
                    employeeId);
                return false;
            }
        }

        private static (int? SalesExecEmpId, int? DirectorEmpId, string CompanyName) ResolveQuotationEmployees(
            CompanyPlatform.Core.Models.CRM.Quotation quotation,
            Dictionary<int, CompanyPlatform.Core.Models.CRM.Enquiry> enquiries,
            Dictionary<int, CompanyPlatform.Core.Models.CRM.Company> companies,
            List<EmployeeModel> employees,
            List<BDEUserModel> bdeUsers)
        {
            int? bdeUserId = null;
            string? bdeUserName = null;
            int? directorCandidateId = null;
            string? directorCandidateName = null;

            if (quotation.EnquiryId.HasValue &&
                quotation.EnquiryId.Value > 0 &&
                enquiries.TryGetValue(quotation.EnquiryId.Value, out var enquiry))
            {
                bdeUserId = enquiry.BDEUserId;
                bdeUserName = enquiry.BDEUserName;
                directorCandidateId = enquiry.SalesManagerId;
                directorCandidateName = enquiry.SalesManagerName;
            }

            companies.TryGetValue(quotation.CustomerId, out var company);
            if (company != null)
            {
                if (!bdeUserId.HasValue)
                    bdeUserId = company.BDEUserId;
                if (!directorCandidateId.HasValue)
                    directorCandidateId = company.DirectorId ?? company.SalesManagerId;
            }

            var salesExecEmpId = ResolveEmployeeId(bdeUserId, bdeUserName, employees, bdeUsers, checkBdeUserTable: true);
            var directorEmpId = ResolveEmployeeId(directorCandidateId, directorCandidateName, employees, bdeUsers, checkBdeUserTable: false);
            var companyName = company?.CompanyName ?? company?.CustomerName ?? $"Customer #{quotation.CustomerId}";

            return (salesExecEmpId, directorEmpId, companyName);
        }

        private static bool IsClosedQuotationStatus(string? status)
        {
            if (string.IsNullOrWhiteSpace(status)) return false;
            var normalized = status.Trim().ToLowerInvariant();
            return normalized.Contains("won") ||
                   normalized.Contains("lost") ||
                   normalized.Contains("cancel") ||
                   normalized.Contains("accept") ||
                   normalized.Contains("reject") ||
                   normalized.Contains("expired") ||
                   normalized.Contains("superseded") ||
                   normalized.Contains("closed") ||
                   normalized.Contains("completed");
        }

        private async Task<bool> TrySendEnquiryReminderAsync(
            ApplicationDBContext dbContext,
            INotificationHelper notificationHelper,
            int employeeId,
            int enquiryId,
            string message,
            string duplicateTag,
            DateTime todayIstStartUtc,
            CancellationToken stoppingToken)
        {
            try
            {
                bool alreadySent = await dbContext.Tbl_Notifications
                    .AsNoTracking()
                    .AnyAsync(
                        n => n.EmployeeId == employeeId &&
                             n.EntityType == "Enquiry" &&
                             n.EntityId == enquiryId &&
                             n.CreatedAt >= todayIstStartUtc &&
                             n.Message.Contains(duplicateTag),
                        stoppingToken);

                if (alreadySent)
                {
                    return false;
                }

                await notificationHelper.SendNotificationToEmployeeAsync(
                    employeeId,
                    message,
                    "Enquiry",
                    enquiryId);

                return true;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(
                    ex,
                    "Failed to send Enquiry follow-up reminder for Enquiry {EnquiryId} to Employee {EmployeeId}.",
                    enquiryId,
                    employeeId);
                return false;
            }
        }

        private static bool IsClosedEnquiryStatus(string? statusName)
        {
            if (string.IsNullOrWhiteSpace(statusName)) return false;
            var normalized = statusName.Trim().ToLowerInvariant();
            return normalized.Contains("completed") ||
                   normalized.Contains("closed") ||
                   normalized.Contains("won") ||
                   normalized.Contains("lost") ||
                   normalized.Contains("cancel") ||
                   normalized.Contains("converted");
        }

        private static int? ResolveEmployeeId(
            int? candidateId,
            string? candidateName,
            List<EmployeeModel> employees,
            List<BDEUserModel> bdeUsers,
            bool checkBdeUserTable)
        {
            if (checkBdeUserTable && candidateId.HasValue && candidateId.Value > 0)
            {
                var bde = bdeUsers.FirstOrDefault(b => b.ID == candidateId.Value);
                if (bde != null && (string.IsNullOrWhiteSpace(candidateName) || bde.Value.Trim().Equals(candidateName.Trim(), StringComparison.OrdinalIgnoreCase)))
                {
                    var matchedByCode = !string.IsNullOrWhiteSpace(bde.Code)
                        ? employees.FirstOrDefault(e => e.EmployeeCode.Trim().Equals(bde.Code.Trim(), StringComparison.OrdinalIgnoreCase))
                        : null;
                    if (matchedByCode != null) return matchedByCode.ID;

                    var matchedByName = employees.FirstOrDefault(e =>
                        $"{e.FirstName} {e.LastName}".Trim().Equals(bde.Value.Trim(), StringComparison.OrdinalIgnoreCase));
                    if (matchedByName != null) return matchedByName.ID;
                }
            }

            if (candidateId.HasValue && candidateId.Value > 0)
            {
                var empById = employees.FirstOrDefault(e => e.ID == candidateId.Value);
                if (empById != null) return empById.ID;
            }

            if (!string.IsNullOrWhiteSpace(candidateName))
            {
                var empByName = employees.FirstOrDefault(e =>
                    $"{e.FirstName} {e.LastName}".Trim().Equals(candidateName.Trim(), StringComparison.OrdinalIgnoreCase));
                if (empByName != null) return empByName.ID;
            }

            return null;
        }

        private async Task<int> ProcessSalesActivityRemindersAsync(
            ApplicationDBContext dbContext,
            INotificationHelper notificationHelper,
            DateTime istNow,
            DateTime todayIst,
            DateTime tomorrowIst,
            DateTime todayIstStartUtc,
            CancellationToken stoppingToken)
        {
            int sentCount = 0;

            var employees = await dbContext.Tbl_Employee
                .AsNoTracking()
                .Where(e => !e.IsDeleted)
                .ToListAsync(stoppingToken);

            var bdeUsers = await dbContext.BDEUsers
                .AsNoTracking()
                .Where(b => !b.IsDeleted)
                .ToListAsync(stoppingToken);

            var companies = await dbContext.Companies
                .AsNoTracking()
                .Where(c => !c.IsDeleted)
                .ToDictionaryAsync(c => c.CompanyId, stoppingToken);

            var activities = await dbContext.SalesActivities
                .AsNoTracking()
                .Where(a => !a.IsDeleted && a.IsActive)
                .ToListAsync(stoppingToken);

            foreach (var activity in activities)
            {
                if (IsClosedSalesActivityStatus(activity.Status))
                    continue;

                var assignedEmpId = ResolveEmployeeId(
                    activity.AssignedEmployeeId,
                    activity.AssignedEmployeeName,
                    employees,
                    bdeUsers,
                    checkBdeUserTable: false);

                var customerLabel = !string.IsNullOrWhiteSpace(activity.CustomerName)
                    ? activity.CustomerName.Trim()
                    : (activity.CompanyId.HasValue && companies.TryGetValue(activity.CompanyId.Value, out var comp)
                        ? (comp.CompanyName ?? comp.CustomerName ?? string.Empty)
                        : string.Empty);

                var targetLabel = !string.IsNullOrWhiteSpace(customerLabel)
                    ? customerLabel
                    : (!string.IsNullOrWhiteSpace(activity.Subject) ? activity.Subject.Trim() : $"Activity #{activity.ActivityId}");

                var activityType = (activity.ActivityType ?? string.Empty).Trim().ToLowerInvariant();
                var timeSuffix = !string.IsNullOrWhiteSpace(activity.ActivityTime) ? $" at {activity.ActivityTime.Trim()}" : string.Empty;

                // 1. Upcoming Meeting / Customer Visit / Scheduled Call Reminders (Today & Tomorrow)
                if (activity.ActivityDate.HasValue && assignedEmpId.HasValue && assignedEmpId.Value > 0)
                {
                    var actDate = activity.ActivityDate.Value.Date;
                    if (actDate == todayIst || actDate == tomorrowIst)
                    {
                        var dayWord = actDate == todayIst ? "today" : "tomorrow";
                        string? upcomingMsg = null;
                        string? tag = null;

                        if (activityType.Contains("meeting"))
                        {
                            upcomingMsg = $"You have a scheduled meeting with {targetLabel} {dayWord}{timeSuffix}.";
                            tag = $"scheduled meeting with {targetLabel} {dayWord}";
                        }
                        else if (activityType.Contains("visit"))
                        {
                            upcomingMsg = $"You have a scheduled customer visit with {targetLabel} {dayWord}{timeSuffix}.";
                            tag = $"scheduled customer visit with {targetLabel} {dayWord}";
                        }
                        else if (activityType.Contains("call"))
                        {
                            upcomingMsg = $"Scheduled call reminder with {targetLabel} {dayWord}{timeSuffix}.";
                            tag = $"Scheduled call reminder with {targetLabel} {dayWord}";
                        }

                        if (!string.IsNullOrWhiteSpace(upcomingMsg) && !string.IsNullOrWhiteSpace(tag))
                        {
                            if (await TrySendEntityReminderAsync(dbContext, notificationHelper, assignedEmpId.Value, "SalesActivity", activity.ActivityId, upcomingMsg, tag, todayIstStartUtc, stoppingToken))
                            {
                                sentCount++;
                            }
                        }
                    }
                }

                // 2. Follow-up Due Tomorrow / Today / Overdue
                var followUpDate = (activity.FollowUpDate ?? activity.NextActionDate)?.Date;
                if (followUpDate.HasValue && !IsClosedSalesActivityStatus(activity.FollowUpStatus))
                {
                    var responsibleEmpId = assignedEmpId
                        ?? ResolveEmployeeId(activity.ReminderAssignedTo, null, employees, bdeUsers, checkBdeUserTable: false)
                        ?? ResolveEmployeeId(activity.CreatedBy, null, employees, bdeUsers, checkBdeUserTable: false);

                    if (responsibleEmpId.HasValue && responsibleEmpId.Value > 0)
                    {
                        bool alreadyCoveredByEnquiry = false;
                        if (int.TryParse(activity.EnquiryId, out var linkedEnquiryId) && linkedEnquiryId > 0)
                        {
                            alreadyCoveredByEnquiry = await dbContext.Tbl_Notifications
                                .AsNoTracking()
                                .AnyAsync(
                                    n => n.EmployeeId == responsibleEmpId.Value &&
                                         n.EntityType == "Enquiry" &&
                                         n.EntityId == linkedEnquiryId &&
                                         n.CreatedAt >= todayIstStartUtc &&
                                         (n.Message.Contains("due tomorrow") || n.Message.Contains("due today") || n.Message.Contains("Overdue:")),
                                    stoppingToken);
                        }

                        if (!alreadyCoveredByEnquiry)
                        {
                            if (followUpDate.Value == tomorrowIst)
                            {
                                var msg = $"Your follow-up with {targetLabel} is due tomorrow.";
                                if (await TrySendEntityReminderAsync(dbContext, notificationHelper, responsibleEmpId.Value, "SalesActivity", activity.ActivityId, msg, "is due tomorrow", todayIstStartUtc, stoppingToken))
                                    sentCount++;
                            }
                            else if (followUpDate.Value == todayIst)
                            {
                                var msg = $"Your follow-up with {targetLabel} is due today.";
                                if (await TrySendEntityReminderAsync(dbContext, notificationHelper, responsibleEmpId.Value, "SalesActivity", activity.ActivityId, msg, "is due today", todayIstStartUtc, stoppingToken))
                                    sentCount++;
                            }
                            else if (followUpDate.Value < todayIst)
                            {
                                var msg = $"Your scheduled follow-up with {targetLabel} is overdue. Please complete it.";
                                if (await TrySendEntityReminderAsync(dbContext, notificationHelper, responsibleEmpId.Value, "SalesActivity", activity.ActivityId, msg, "is overdue", todayIstStartUtc, stoppingToken))
                                    sentCount++;
                            }
                        }
                    }
                }

                // 3. Custom Reminder Date and Time Reached
                if (activity.ReminderDate.HasValue &&
                    (!string.IsNullOrWhiteSpace(activity.ReminderTitle) || !string.IsNullOrWhiteSpace(activity.ReminderRemarks)))
                {
                    var remDate = activity.ReminderDate.Value.Date;
                    bool isDueNow = remDate < todayIst;

                    if (remDate == todayIst)
                    {
                        if (TimeSpan.TryParse(activity.ReminderTime, out var remTime))
                        {
                            isDueNow = istNow.TimeOfDay >= remTime;
                        }
                        else if (DateTime.TryParse(activity.ReminderTime, out var remDt))
                        {
                            isDueNow = istNow.TimeOfDay >= remDt.TimeOfDay;
                        }
                        else
                        {
                            isDueNow = true;
                        }
                    }

                    if (isDueNow)
                    {
                        var reminderEmpId = ResolveEmployeeId(activity.ReminderAssignedTo, null, employees, bdeUsers, checkBdeUserTable: false)
                            ?? assignedEmpId;

                        if (reminderEmpId.HasValue && reminderEmpId.Value > 0)
                        {
                            var reminderText = !string.IsNullOrWhiteSpace(activity.ReminderTitle)
                                ? activity.ReminderTitle.Trim()
                                : activity.ReminderRemarks!.Trim();

                            var msg = $"Reminder: {reminderText}";
                            if (await TrySendEntityReminderAsync(dbContext, notificationHelper, reminderEmpId.Value, "SalesActivity", activity.ActivityId, msg, "Reminder:", todayIstStartUtc, stoppingToken))
                            {
                                sentCount++;
                            }
                        }
                    }
                }
            }

            return sentCount;
        }

        private static bool IsClosedSalesActivityStatus(string? status)
        {
            if (string.IsNullOrWhiteSpace(status)) return false;
            var normalized = status.Trim().ToLowerInvariant();
            return normalized.Contains("completed") ||
                   normalized.Contains("closed") ||
                   normalized.Contains("cancel");
        }

        private async Task<int> ProcessFollowUpMasterRemindersAsync(
            ApplicationDBContext dbContext,
            INotificationHelper notificationHelper,
            DateTime todayIst,
            DateTime tomorrowIst,
            DateTime todayIstStartUtc,
            CancellationToken stoppingToken)
        {
            int sentCount = 0;

            var employees = await dbContext.Tbl_Employee
                .AsNoTracking()
                .Where(e => !e.IsDeleted)
                .ToListAsync(stoppingToken);

            var bdeUsers = await dbContext.BDEUsers
                .AsNoTracking()
                .Where(b => !b.IsDeleted)
                .ToListAsync(stoppingToken);

            var companies = await dbContext.Companies
                .AsNoTracking()
                .Where(c => !c.IsDeleted)
                .ToDictionaryAsync(c => c.CompanyId, stoppingToken);

            var statuses = await dbContext.CompanyStatuses
                .AsNoTracking()
                .ToDictionaryAsync(s => s.CustomerStatusId, s => s.StatusName, stoppingToken);

            var followUps = await dbContext.FollowUps
                .AsNoTracking()
                .Where(f => !f.IsDeleted && f.IsActive)
                .ToListAsync(stoppingToken);

            foreach (var followUp in followUps)
            {
                statuses.TryGetValue(followUp.StatusId, out var statusName);
                if (IsClosedEnquiryStatus(statusName))
                    continue;

                var empId = ResolveEmployeeId(followUp.UserId, null, employees, bdeUsers, checkBdeUserTable: true);
                if (!empId.HasValue || empId.Value <= 0)
                    continue;

                companies.TryGetValue(followUp.CompanyId, out var comp);
                var companyName = comp?.CompanyName ?? comp?.CustomerName ?? $"Company #{followUp.CompanyId}";
                var targetDate = (followUp.NextFollowUpDate ?? followUp.FollowUpDate).Date;

                if (targetDate == tomorrowIst)
                {
                    var message = $"Reminder: Follow-up for {companyName} is due tomorrow.";
                    if (await TrySendEntityReminderAsync(dbContext, notificationHelper, empId.Value, "FollowUp", followUp.FollowUpId, message, "due tomorrow", todayIstStartUtc, stoppingToken))
                        sentCount++;
                }
                else if (targetDate == todayIst)
                {
                    var message = $"Your follow-up for {companyName} is due today.";
                    if (await TrySendEntityReminderAsync(dbContext, notificationHelper, empId.Value, "FollowUp", followUp.FollowUpId, message, "due today", todayIstStartUtc, stoppingToken))
                        sentCount++;
                }
                else if (targetDate < todayIst)
                {
                    var message = $"Overdue: Follow-up for {companyName} was due on {targetDate:dd MMM yyyy}.";
                    if (await TrySendEntityReminderAsync(dbContext, notificationHelper, empId.Value, "FollowUp", followUp.FollowUpId, message, "Overdue: Follow-up for", todayIstStartUtc, stoppingToken))
                        sentCount++;
                }
            }

            return sentCount;
        }
    }
}


using CompanyPlatform.Core.Data;
using Microsoft.AspNetCore.SignalR;

namespace CompanyPlatform.CRM.Services.Notification
{
    public interface INotificationHelper
    {
        Task SendManagerNotificationAsync(
            int employeeId,
            string actionMessage);

        Task SendNotificationToEmployeeAsync(
            int employeeId,
            string message,
            string? entityType = null,
            int? entityId = null);
    }

    public class NotificationHelper : INotificationHelper
    {
        private readonly ApplicationDBContext _context;

        private readonly INotificationService
            _notificationService;

        private readonly IUserConnectionService
            _userConnectionService;

        private readonly IHubContext<NotificationHub>
            _hubContext;

        public NotificationHelper(
            ApplicationDBContext context,
            INotificationService notificationService,
            IUserConnectionService userConnectionService,
            IHubContext<NotificationHub> hubContext)
        {
            _context = context;
            _notificationService = notificationService;
            _userConnectionService = userConnectionService;
            _hubContext = hubContext;
        }

        public async Task SendManagerNotificationAsync(
            int employeeId,
            string actionMessage)
        {
            var employee =
                await _context.Tbl_Employee
                    .FindAsync(employeeId);

            if (employee == null ||
                !employee.ReportingTo.HasValue)
            {
                return;
            }

            var managerId =
                employee.ReportingTo.Value;

            var message =
                $"'{employee.FirstName} {employee.LastName}' " +
                $"has updated their {actionMessage}.";

            await SendNotificationToEmployeeAsync(
                managerId,
                message);
        }

        public async Task SendNotificationToEmployeeAsync(
            int employeeId,
            string message,
            string? entityType = null,
            int? entityId = null)
        {
            if (employeeId <= 0 || string.IsNullOrWhiteSpace(message))
            {
                return;
            }

            // Save notification in database
            var created = await _notificationService
                .CreateNotificationAsync(
                    employeeId,
                    message,
                    entityType,
                    entityId);

            // Send real-time notification to all active tabs/devices for this employee
            await _hubContext.Clients
                .Group($"employee_{employeeId}")
                .SendAsync(
                    "ReceiveNotification",
                    new
                    {
                        Id = created.Id,
                        EmployeeId = created.EmployeeId,
                        Message = created.Message,
                        IsRead = created.IsRead,
                        CreatedAt = created.CreatedAt,
                        EntityType = created.EntityType,
                        EntityId = created.EntityId
                    });
        }
    }
}

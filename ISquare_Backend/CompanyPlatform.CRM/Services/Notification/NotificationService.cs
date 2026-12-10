using CompanyPlatform.Core.Data;
using CompanyPlatform.Core.Models.CRM.Notification;
using Microsoft.EntityFrameworkCore;
namespace CompanyPlatform.CRM.Services.Notification
{
    public class NotificationService : INotificationService
    {
        private readonly ApplicationDBContext _context;

        public NotificationService(
            ApplicationDBContext context)
        {
            _context = context;
        }

        public async Task<Notifications> CreateNotificationAsync(
            int employeeId,
            string message,
            string? entityType = null,
            int? entityId = null)
        {
            var notification = new Notifications
            {
                EmployeeId = employeeId,
                Message = message,
                EntityType = entityType,
                EntityId = entityId,
                IsRead = false,
                CreatedAt = DateTime.UtcNow
            };

            await _context.Tbl_Notifications.AddAsync(notification);

            await _context.SaveChangesAsync();

            return notification;
        }

        public async Task<List<Notifications>>
            GetNotificationsForUserAsync(int employeeId)
        {
            var unread = await _context.Tbl_Notifications
                .AsNoTracking()
                .Where(n => n.EmployeeId == employeeId && !n.IsRead)
                .OrderByDescending(n => n.CreatedAt)
                .ToListAsync();

            var recentRead = await _context.Tbl_Notifications
                .AsNoTracking()
                .Where(n => n.EmployeeId == employeeId && n.IsRead)
                .OrderByDescending(n => n.CreatedAt)
                .Take(20)
                .ToListAsync();

            return unread
                .Concat(recentRead)
                .OrderByDescending(n => n.CreatedAt)
                .ToList();
        }

        public async Task MarkAllAsReadAsync(
            int employeeId)
        {
            await _context.Tbl_Notifications
                .Where(n =>
                    n.EmployeeId == employeeId &&
                    !n.IsRead)
                .ExecuteUpdateAsync(setters =>
                    setters
                        .SetProperty(
                            n => n.IsRead,
                            true)
                        .SetProperty(
                            n => n.ReadAt,
                            DateTime.UtcNow));
        }

        public async Task<bool> MarkAsReadAsync(
            int notificationId,
            int employeeId)
        {
            var notification =
                await _context.Tbl_Notifications
                    .FirstOrDefaultAsync(n =>
                        n.Id == notificationId &&
                        n.EmployeeId == employeeId);

            if (notification == null)
            {
                return false;
            }

            if (notification.IsRead)
            {
                return true;
            }

            notification.IsRead = true;
            notification.ReadAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();

            return true;
        }

        public async Task<bool> DeleteNotificationAsync(
            int notificationId,
            int employeeId)
        {
            var notification =
                await _context.Tbl_Notifications
                    .FirstOrDefaultAsync(n =>
                        n.Id == notificationId &&
                        n.EmployeeId == employeeId);

            if (notification == null)
            {
                return false;
            }

            _context.Tbl_Notifications.Remove(notification);
            await _context.SaveChangesAsync();

            return true;
        }

        public async Task ClearAllNotificationsAsync(
            int employeeId)
        {
            await _context.Tbl_Notifications
                .Where(n => n.EmployeeId == employeeId)
                .ExecuteDeleteAsync();
        }
    }
}
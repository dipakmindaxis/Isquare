using CompanyPlatform.Core.Models.CRM.Notification;

namespace CompanyPlatform.CRM.Services.Notification
{
    public interface INotificationService
    {
        Task<Notifications> CreateNotificationAsync(
            int employeeId,
            string message,
            string? entityType = null,
            int? entityId = null);

        Task<List<Notifications>> GetNotificationsForUserAsync(
            int employeeId);

        Task MarkAllAsReadAsync(
            int employeeId);

        Task<bool> MarkAsReadAsync(
            int notificationId,
            int employeeId);

        Task<bool> DeleteNotificationAsync(
            int notificationId,
            int employeeId);

        Task ClearAllNotificationsAsync(
            int employeeId);
    }
}
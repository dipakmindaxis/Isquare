using CompanyPlatform.CRM.Services.Notification;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace CompanyPlatform.CRM.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class NotificationController : ControllerBase
    {
        private readonly INotificationService _notificationService;

        public NotificationController(
            INotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        // GET: api/Notification
        [HttpGet]
        public async Task<IActionResult> GetNotifications()
        {
            var employeeIdString =
                User.FindFirstValue("EmployeeId");

            if (!int.TryParse(
                    employeeIdString,
                    out var employeeId))
            {
                return Unauthorized(new
                {
                    Message = "Employee ID not found in token."
                });
            }

            var notifications =
                await _notificationService
                    .GetNotificationsForUserAsync(employeeId);

            return Ok(notifications);
        }

        // PUT: api/Notification/mark-all-as-read
        [HttpPut("mark-all-as-read")]
        public async Task<IActionResult> MarkAllAsRead()
        {
            var employeeIdString =
                User.FindFirstValue("EmployeeId");

            if (!int.TryParse(
                    employeeIdString,
                    out var employeeId))
            {
                return Unauthorized(new
                {
                    Message = "Employee ID not found in token."
                });
            }

            await _notificationService
                .MarkAllAsReadAsync(employeeId);

            return NoContent();
        }

        // PUT: api/Notification/{notificationId}/read
        [HttpPut("{notificationId}/read")]
        public async Task<IActionResult> MarkAsRead(
            int notificationId)
        {
            var employeeIdString =
                User.FindFirstValue("EmployeeId");

            if (!int.TryParse(
                    employeeIdString,
                    out var employeeId))
            {
                return Unauthorized(new
                {
                    Message = "Employee ID not found in token."
                });
            }

            var result =
                await _notificationService
                    .MarkAsReadAsync(
                        notificationId,
                        employeeId);

            if (!result)
            {
                return NotFound(new
                {
                    Message = "Notification not found."
                });
            }

            return NoContent();
        }

        // DELETE: api/Notification/{notificationId}
        [HttpDelete("{notificationId}")]
        public async Task<IActionResult> DeleteNotification(
            int notificationId)
        {
            var employeeIdString =
                User.FindFirstValue("EmployeeId");

            if (!int.TryParse(
                    employeeIdString,
                    out var employeeId))
            {
                return Unauthorized(new
                {
                    Message = "Employee ID not found in token."
                });
            }

            var result =
                await _notificationService
                    .DeleteNotificationAsync(
                        notificationId,
                        employeeId);

            if (!result)
            {
                return NotFound(new
                {
                    Message = "Notification not found."
                });
            }

            return NoContent();
        }

        // DELETE: api/Notification/clear-all
        [HttpDelete("clear-all")]
        public async Task<IActionResult> ClearAllNotifications()
        {
            var employeeIdString =
                User.FindFirstValue("EmployeeId");

            if (!int.TryParse(
                    employeeIdString,
                    out var employeeId))
            {
                return Unauthorized(new
                {
                    Message = "Employee ID not found in token."
                });
            }

            await _notificationService
                .ClearAllNotificationsAsync(employeeId);

            return NoContent();
        }
    }
}
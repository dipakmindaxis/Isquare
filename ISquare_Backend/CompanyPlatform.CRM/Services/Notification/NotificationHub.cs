using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace CompanyPlatform.CRM.Services.Notification
{
    [Authorize]
    public class NotificationHub : Hub
    {
        private readonly IUserConnectionService
            _userConnectionService;

        public NotificationHub(
            IUserConnectionService userConnectionService)
        {
            _userConnectionService =
                userConnectionService;
        }

        public override async Task OnConnectedAsync()
        {
            var employeeIdString =
                Context.User?
                    .FindFirstValue("EmployeeId");

            if (int.TryParse(
                    employeeIdString,
                    out var employeeId) && employeeId > 0)
            {
                _userConnectionService
                    .AddUserConnection(
                        employeeId,
                        Context.ConnectionId);

                await Groups.AddToGroupAsync(
                    Context.ConnectionId,
                    $"employee_{employeeId}");
            }

            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(
            Exception? exception)
        {
            var employeeIdString =
                Context.User?
                    .FindFirstValue("EmployeeId");

            if (int.TryParse(
                    employeeIdString,
                    out var employeeId) && employeeId > 0)
            {
                _userConnectionService
                    .RemoveUserConnection(
                        employeeId,
                        Context.ConnectionId);

                await Groups.RemoveFromGroupAsync(
                    Context.ConnectionId,
                    $"employee_{employeeId}");
            }

            await base.OnDisconnectedAsync(exception);
        }
    }
}
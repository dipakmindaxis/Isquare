using System.Collections.Concurrent;

namespace CompanyPlatform.CRM.Services.Notification
{
    public class UserConnectionService : IUserConnectionService
    {
        private readonly ConcurrentDictionary<int, ConcurrentDictionary<string, byte>>
            _userConnections = new();

        public void AddUserConnection(
            int employeeId,
            string connectionId)
        {
            if (employeeId <= 0 || string.IsNullOrWhiteSpace(connectionId))
            {
                return;
            }

            var connections = _userConnections.GetOrAdd(
                employeeId,
                _ => new ConcurrentDictionary<string, byte>());
            connections[connectionId] = 0;
        }

        public string? GetUserConnection(
            int employeeId)
        {
            if (_userConnections.TryGetValue(employeeId, out var connections))
            {
                return connections.Keys.FirstOrDefault();
            }

            return null;
        }

        public IReadOnlyCollection<string> GetUserConnections(
            int employeeId)
        {
            if (_userConnections.TryGetValue(employeeId, out var connections))
            {
                return connections.Keys.ToList();
            }

            return Array.Empty<string>();
        }

        public void RemoveUserConnection(
            int employeeId,
            string connectionId)
        {
            if (_userConnections.TryGetValue(employeeId, out var connections))
            {
                connections.TryRemove(connectionId, out _);
                if (connections.IsEmpty)
                {
                    _userConnections.TryRemove(employeeId, out _);
                }
            }
        }

        public void RemoveUserConnection(
            int employeeId)
        {
            _userConnections.TryRemove(
                employeeId,
                out _);
        }
    }
}
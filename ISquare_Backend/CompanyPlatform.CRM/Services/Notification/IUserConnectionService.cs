namespace CompanyPlatform.CRM.Services.Notification
{
    public interface IUserConnectionService
    {
        void AddUserConnection(
            int employeeId,
            string connectionId);

        void RemoveUserConnection(
            int employeeId,
            string connectionId);

        void RemoveUserConnection(
            int employeeId);

        string? GetUserConnection(
            int employeeId);

        IReadOnlyCollection<string> GetUserConnections(
            int employeeId);
    }
}
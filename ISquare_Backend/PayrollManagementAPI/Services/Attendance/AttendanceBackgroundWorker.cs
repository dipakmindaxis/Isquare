namespace PayrollManagementAPI.Services.Attendance
{
    public class AttendanceBackgroundWorker : BackgroundService
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ILogger<AttendanceBackgroundWorker> _logger;
        private DateTime _lastRunDate = DateTime.MinValue;
        private static readonly TimeSpan CutoffTime = new(21, 0, 0); // 9:00 PM daily

        public AttendanceBackgroundWorker(
            IServiceProvider serviceProvider,
            ILogger<AttendanceBackgroundWorker> logger)
        {
            _serviceProvider = serviceProvider;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    var now = DateTime.Now;
                    if (now.Date > _lastRunDate && now.TimeOfDay >= CutoffTime)
                    {
                        using var scope = _serviceProvider.CreateScope();
                        var attendanceService = scope.ServiceProvider.GetRequiredService<IAttendanceService>();
                        var marked = await attendanceService.MarkAbsenteesAsync(now.Date);
                        _lastRunDate = now.Date;
                        _logger.LogInformation("AttendanceBackgroundWorker marked {Count} absentees for {Date}.", marked, now.Date.ToString("yyyy-MM-dd"));
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error in AttendanceBackgroundWorker.");
                }

                await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
            }
        }
    }
}

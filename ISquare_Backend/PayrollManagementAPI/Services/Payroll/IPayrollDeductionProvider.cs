namespace PayrollManagementAPI.Services.Payroll
{
    /// <summary>
    /// Future-safe extension hook for Advance Management and Canteen Management modules.
    /// Implement this interface and replace the DI registration in Program.cs once those modules are ready.
    /// </summary>
    public interface IPayrollDeductionProvider
    {
        Task<decimal> GetApprovedAdvanceDeductionsForPeriodAsync(int employeeId, int month, int year);
        Task<decimal> GetCanteenDeductionsForPeriodAsync(int employeeId, int month, int year);
        Task OnPayrollFinalizedAsync(int employeeId, int month, int year, decimal advanceDeducted, decimal canteenDeducted);
    }

    /// <summary>
    /// Safe default implementation that returns 0 until Advance/Canteen modules are integrated.
    /// </summary>
    public class NoOpPayrollDeductionProvider : IPayrollDeductionProvider
    {
        public Task<decimal> GetApprovedAdvanceDeductionsForPeriodAsync(int employeeId, int month, int year)
            => Task.FromResult(0m);

        public Task<decimal> GetCanteenDeductionsForPeriodAsync(int employeeId, int month, int year)
            => Task.FromResult(0m);

        public Task OnPayrollFinalizedAsync(int employeeId, int month, int year, decimal advanceDeducted, decimal canteenDeducted)
            => Task.CompletedTask;
    }
}

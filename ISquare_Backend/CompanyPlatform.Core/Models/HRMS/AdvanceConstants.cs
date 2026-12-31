namespace CompanyPlatform.Core.Models.HRMS
{
    public static class AdvanceConstants
    {
        public static class Statuses
        {
            public const string Pending = "Pending";
            public const string AwaitingEmployeeAcceptance = "AwaitingEmployeeAcceptance";
            public const string Approved = "Approved";
            public const string Rejected = "Rejected";
            public const string DeclinedByEmployee = "DeclinedByEmployee";
            public const string Cancelled = "Cancelled";
            public const string Disbursed = "Disbursed";
            public const string PartiallyRepaid = "PartiallyRepaid";
            public const string Closed = "Closed";
        }

        public static class InstallmentStatuses
        {
            public const string Scheduled = "Scheduled";
            public const string Upcoming = "Upcoming";
            public const string Due = "Due";
            public const string PartiallyPaid = "PartiallyPaid";
            public const string Paid = "Paid";
            public const string Overdue = "Overdue";
            public const string Cancelled = "Cancelled";
        }

        public static class RepaymentTypes
        {
            public const string OneTime = "OneTime";
            public const string MonthlyInstallments = "MonthlyInstallments";
        }

        public static class RepaymentMethods
        {
            public const string SalaryDeduction = "SalaryDeduction";
            public const string ManualPayment = "ManualPayment";
            public const string Both = "Both";
        }

        public static class PaymentModes
        {
            public const string BankTransfer = "BankTransfer";
            public const string UPI = "UPI";
            public const string Cash = "Cash";
            public const string Cheque = "Cheque";
            public const string Payroll = "Payroll";
        }

        public static class RepaymentSources
        {
            public const string ManualPayment = "ManualPayment";
            public const string SalaryDeduction = "SalaryDeduction";
        }

        public static class TransactionStatuses
        {
            public const string Pending = "Pending";
            public const string Confirmed = "Confirmed";
            public const string Cancelled = "Cancelled";
        }

        public static class AuditActions
        {
            public const string RequestCreated = "RequestCreated";
            public const string RequestUpdated = "RequestUpdated";
            public const string RequestCancelled = "RequestCancelled";
            public const string Approved = "Approved";
            public const string PartialApproved = "PartialApproved";
            public const string EmployeeAccepted = "EmployeeAccepted";
            public const string EmployeeDeclined = "EmployeeDeclined";
            public const string Rejected = "Rejected";
            public const string ProvisionalScheduleGenerated = "ProvisionalScheduleGenerated";
            public const string MissingScheduleRecovered = "MissingScheduleRecovered";
            public const string Disbursed = "Disbursed";
            public const string AdvanceDisbursed = "AdvanceDisbursed";
            public const string ScheduleActivated = "ScheduleActivated";
            public const string RepaymentScheduleActivated = "RepaymentScheduleActivated";
            public const string ScheduleDateAdjusted = "ScheduleDateAdjusted";
            public const string RepaymentScheduleAdjusted = "RepaymentScheduleAdjusted";
            public const string ManualRepayment = "ManualRepayment";
            public const string ManualRepaymentRecorded = "ManualRepaymentRecorded";
            public const string RepaymentAllocated = "RepaymentAllocated";
            public const string SalaryDeduction = "SalaryDeduction";
            public const string EarlySettlement = "EarlySettlement";
            public const string TransactionReversed = "TransactionReversed";
            public const string RepaymentReversed = "RepaymentReversed";
            public const string DisbursementReversed = "DisbursementReversed";
            public const string AdvanceClosed = "AdvanceClosed";
            public const string AdvanceReopened = "AdvanceReopened";
            public const string RepaymentScheduleDeactivated = "RepaymentScheduleDeactivated";
        }
    }
}

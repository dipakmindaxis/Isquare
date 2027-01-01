using CompanyPlatform.Core.Models;
using CompanyPlatform.Core.Models.CRM;
using CompanyPlatform.Core.Models.CRM.AddressType;
using CompanyPlatform.Core.Models.CRM.Call;
using CompanyPlatform.Core.Models.CRM.CustomerArea;
using CompanyPlatform.Core.Models.CRM.CustomerSource;
using CompanyPlatform.Core.Models.CRM.Employee;
using CompanyPlatform.Core.Models.CRM.Notification;
using CompanyPlatform.Core.Models.CRM.PaymentTerm;
using CompanyPlatform.Core.Models.CRM.SalesCoordinator;
using CompanyPlatform.Core.Models.HRMS;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CompanyPlatform.Core.Data
{
    public class ApplicationDBContext(
        DbContextOptions<ApplicationDBContext> options) : IdentityDbContext<ApplicationUser>(options)
    {


        //pa
        public DbSet<Invoice> Invoices { get; set; }
        public DbSet<InvoiceType> InvoiceTypes { get; set; }
        public DbSet<InvoiceItem> InvoiceItems { get; set; }
        public DbSet<InvoicePayment> InvoicePayments { get; set; }

        public DbSet<NonGSTProforma> NonGSTProformas { get; set; }
        public DbSet<NonGSTProformaItem> NonGSTProformaItems { get; set; }
        public DbSet<NonGSTInvoice> NonGSTInvoices { get; set; }
        public DbSet<NonGSTInvoiceItem> NonGSTInvoiceItems { get; set; }

        public DbSet<ExitChecklistMaster> ExitChecklistMasters { get; set; }

        public DbSet<ProformaInvoice> ProformaInvoices { get; set; }
        public DbSet<ProformaInvoiceItem> ProformaInvoiceItems { get; set; }

        //vk
        public DbSet<LoanMaster> Tbl_LoanMasters { get; set; }
        public DbSet<AssetMaster> Tbl_AssetMasters { get; set; }
        public DbSet<EmployeeAsset> Tbl_EmployeeAssets { get; set; }
        public DbSet<ExpenseType> Tbl_ExpenseTypes { get; set; }
        public DbSet<StatutorySetting> Tbl_StatutorySettings { get; set; }
        public DbSet<IncomeTaxSlab> Tbl_IncomeTaxSlabs { get; set; }
        public DbSet<OutdoorDuty> Tbl_OutdoorDuties { get; set; }
        public DbSet<CompanyPlatform.Core.Models.CRM.SalaryComponent> SalaryComponents { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.ProfessionalTaxSlab> ProfessionalTaxSlabs { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.SalarySettingPercentage> SalarySettingPercentages { get; set; }
        public DbSet<LeaveType> Tb_LeaveTypes { get; set; }
        public DbSet<AssignLeaveType> Tb_AssignLeaveTypes { get; set; }
        public DbSet<LeaveRequest> Tbl_LeaveRequests { get; set; }
        public DbSet<LeaveCreditLedger> Tbl_LeaveCreditLedger { get; set; }
        public DbSet<Advance> Tbl_Advances { get; set; }
        public DbSet<AdvanceInstallment> Tbl_AdvanceInstallments { get; set; }
        public DbSet<AdvanceDisbursement> Tbl_AdvanceDisbursements { get; set; }
        public DbSet<AdvanceRepayment> Tbl_AdvanceRepayments { get; set; }
        public DbSet<AdvanceRepaymentAllocation> Tbl_AdvanceRepaymentAllocations { get; set; }
        public DbSet<AdvanceSettings> Tbl_AdvanceSettings { get; set; }
        public DbSet<AdvanceAuditHistory> Tbl_AdvanceAuditHistories { get; set; }
        public DbSet<EmployeeExitAdvanceReview> Tbl_EmployeeExitAdvanceReviews { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.Onboarding> Tbl_Onboardings { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.OnboardingChecklistMaster> Tbl_OnboardingChecklistMasters { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.EmployeeOnboardingChecklist> Tbl_EmployeeOnboardingChecklists { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.OnboardingEmailQueue> Tbl_OnboardingEmailQueues { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.Attendance> Tbl_Attendance { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.AttendanceLocationLog> Tbl_AttendanceLocationLog { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.AttendanceRegularization> Tbl_AttendanceRegularizations { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.LabourWelfareFund> Tbl_LabourWelfareFunds { get; set; }
        public DbSet<CompanyPlatform.Core.Models.CRM.SalaryStructure> Tbl_SalaryStructures { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.PayrollRun> Tbl_PayrollRuns { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.MonthlySalaryRecord> Tbl_MonthlySalaryRecords { get; set; }
        public DbSet<CompanyPlatform.Core.Models.HRMS.Payslip> Tbl_Payslips { get; set; }
        public DbSet<Holiday> Tbl_Holidays { get; set; }
        public DbSet<Sector> Sectors { get; set; }
        public DbSet<WeekOff> WeekOffs { get; set; }
        public DbSet<WeekOffDay> WeekOffDays { get; set; }

        public DbSet<WeekOffEmployee> WeekOffEmployees { get; set; }
        public DbSet<CalendarEvents> CalendarEvents { get; set; }
        public DbSet<CalendarEventRecipient> CalendarEventRecipients { get; set; }
        public DbSet<SalesCoordinator> SalesCoordinators{ get; set; }
        public DbSet<SalesAttachment> SalesAttachments { get; set; }

        public DbSet<ExpenseClaim> ExpenseClaims { get; set; }
        public DbSet<ExpenseClaimDetail> ExpenseClaimDetails { get; set; }
        public DbSet<ExpenseClaimDocument> ExpenseClaimDocuments { get; set; }
        public DbSet<AddressType> AddressTypes { get; set; }
        public DbSet<PaymentTerm> PaymentTerms { get; set; }
        public DbSet<CustomerArea> CustomerAreas { get; set; }
        public DbSet<CustomerSource> CustomerSources { get; set; }
        public DbSet<Priority> Tbl_Priorities { get; set; }
        public DbSet<ReminderStatus> ReminderStatuses { get; set; }
        public DbSet<Reminder> Reminders { get; set; }
        public DbSet<ReminderNotification> ReminderNotifications { get; set; }
        public DbSet<MeetingAttachments> MeetingAttachments { get; set; }
        public DbSet<MeetingAttendee> MeetingAttendees { get; set; }
        public DbSet<MeetingType> MeetingTypes { get; set; }
        public DbSet<Meeting> Meetings { get; set; }
        public DbSet<VisitType> VisitTypes { get; set; }
        public DbSet<VisitAttachment> VisitAttachments { get; set; }
        public DbSet<ReminderHistory> ReminderHistories { get; set; }
        public DbSet<History> Histories { get; set; }
        public DbSet<FollowUp> FollowUps { get; set; }
        public DbSet<DocumentType> DocumentTypes { get; set; }
        public DbSet<EmailTemplate> EmailTemplates { get; set; }

        //Deepak

        public DbSet<CompanyPlatform.Core.Models.CRM.Company> Companies { get; set; }
        public DbSet<CompanyPlatform.Core.Models.CRM.Company> Customers => Companies;
        public DbSet<CustomerCategory> CustomerCategories { get; set; }
        public DbSet<CustomerTypes> Tbl_customerTypes { get; set; }
        public DbSet<ClientType> ClientTypes { get; set; }
        public DbSet<CustomerStatus> CompanyStatuses { get; set; }
        public DbSet<CompanyNote> CompanyNotes { get; set; }
        public DbSet<CompanyEmail> CompanyEmails { get; set; }
        public DbSet<CompanyAddress> CompanyAddresses { get; set; }
        public DbSet<CompanyContact> CompanyContacts { get; set; }
        public DbSet<CompanyPhone> CompanyPhones { get; set; }
        public DbSet<CompanyVisit> Tbl_CompanyVisit { get; set; }
        public DbSet<CompanyVisit> CompanyVisits { get; set; }
        public DbSet<CompanyEmailsLog> CompanyEmailsLogs { get; set; }
        public DbSet<CompanyTimeline> CompanyTimelines { get; set; }
        public DbSet<CompanyDocument> CompanyDocuments { get; set; }
        public DbSet<Industry> Industries { get; set; }

        public DbSet<Country> Tbl_Countries { get; set; }
        public DbSet<State> Tbl_States { get; set; }
        public DbSet<City> Tbl_Cities { get; set; }


        public DbSet<CallType> CallTypes { get; set; }
        public DbSet<Call> Calls { get; set; }

        // SM
        //Add ContactType to ApplicationDBContext
        public DbSet<ContactType> ContactTypes { get; set; }
        public DbSet<SalesUserManager> SalesUserManagers { get; set; }
        public DbSet<BDEUser> BDEUsers { get; set; }



        public DbSet<CallHistory> CallHistories { get; set; }
        public DbSet<CallAttachment> CallAttachments { get; set; }
        // Employee

        public DbSet<CompanyPlatform.Core.Models.CRM.Employee.Employee> Tbl_Employee { get; set; }


        public DbSet<WorkLocation> WorkLocations { get; set; }

        public DbSet<Department> Departments { get; set; }

        public DbSet<Designation> Designations { get; set; }

        public DbSet<EmployeeBankDetails> EmployeeBankDetails { get; set; }

        public DbSet<EmployeePFDetails> EmployeePFDetails { get; set; }

        public DbSet<EmployeeTDSDetails> EmployeeTDSDetails { get; set; }

        public DbSet<EmployeeStatutoryDetails>
            Tb_EmployeeStatutoryDetails
        { get; set; }

        public DbSet<EmployeeDocument>
            Tb_EmployeeDocuments
        { get; set; }

        public DbSet<Shift>
            Tb_Shifts
        { get; set; }


        // Access Control
        public DbSet<AccessControl>
            Tbl_AccessControls
        { get; set; }


        // Salary
        public DbSet<CompanyPlatform.Core.Models.EmployeeSalarySummary>
            Tb_EmployeeSalarySummaries
        { get; set; }

        public DbSet<EmployeeTaxDeclaration>
            Tbl_EmployeeTaxDeclarations
        { get; set; }

        public DbSet<EmployeeDeclarationDetail>
            EmployeeDeclarationDetails
        { get; set; }

        public DbSet<EmployeeDeclarationDocument>
            Tbl_EmployeeDeclarationDocuments
        { get; set; }

        public DbSet<EmployeeQualification>
            Tbl_EmployeeQualifications
        { get; set; }

        public DbSet<EmployeeExperience>
            Tbl_EmployeeExperiences
        { get; set; }

        public DbSet<EmployeeAddress>
            Tbl_EmployeeAddresses
        { get; set; }


        // HRMS
        public DbSet<LevelMaster>
            Tbl_LevelMasters
        { get; set; }


        // Notifications
        public DbSet<Notifications>
            Tbl_Notifications
        { get; set; }

        public DbSet<NotificationQueue>
            NotificationQueues
        { get; set; }

        public DbSet<NotificationLogs>
            NotificationLogs
        { get; set; }


        // Activity
        public DbSet<ActivityType>
            ActivityTypes
        { get; set; }

        public DbSet<ActivityLog>
            ActivityLogs
        { get; set; }

        public DbSet<SalesActivity> SalesActivities { get; set; }

        // Task Module and Related Entities
        //public DbSet<CompanyPlatform.Core.Models.CRM.Company> Companies { get; set; }
        public DbSet<Priority> Priorities { get; set; }
        //public DbSet<Reminder> Reminders { get; set; }
        public DbSet<CompanyPlatform.Core.Models.CRM.TaskStatus> TaskStatuses { get; set; }
        public DbSet<Tasks> Tasks { get; set; }
        public DbSet<TaskAssignment> TaskAssignment { get; set; }
        public DbSet<TaskAssignments> TaskAssignments { get; set; }
        public DbSet<TaskAttachment> TaskAttachments { get; set; }
        public DbSet<TaskChecklist> TaskChecklists { get; set; }
        public DbSet<TaskComment> TaskComments { get; set; }
        public DbSet<TaskHistory> TaskHistories { get; set; }
        public DbSet<TaskReminderMapping> TaskReminderMappings { get; set; }
        public DbSet<Product> Products { get; set; }
        public DbSet<InventoryTransaction> InventoryTransactions { get; set; }
        public DbSet<InventoryScrap> InventoryScraps { get; set; }
        public DbSet<PurchaseOrder> PurchaseOrders { get; set; }
        public DbSet<PurchaseOrderItem> PurchaseOrderItems { get; set; }
        public DbSet<DeliveryChallan> DeliveryChallans { get; set; }
        public DbSet<DeliveryChallanItem> DeliveryChallanItems { get; set; }
        public DbSet<InventoryReturn> InventoryReturns { get; set; }
        public DbSet<InventorySample> InventorySamples { get; set; }
        public DbSet<StockAudit> StockAudits { get; set; }
        public DbSet<StockAuditItem> StockAuditItems { get; set; }

        public DbSet<Quotation> Quotations { get; set; }
        public DbSet<QuotationItem> QuotationItems { get; set; }
        public DbSet<QuotationDefault> QuotationDefaults { get; set; }
        public DbSet<CompanyProfile> CompanyProfiles { get; set; }
        public DbSet<QuotationApproval> QuotationApprovals { get; set; }
        public DbSet<QuotationRevision> QuotationRevisions { get; set; }

        public DbSet<QuotationCharge> QuotationCharges { get; set; }
        public DbSet<QuotationCustomerResponse> QuotationCustomerResponses { get; set; }

        public DbSet<SalesOrder> SalesOrders { get; set; }
        public DbSet<SalesOrderItem> SalesOrderItems { get; set; }

        public DbSet<Companiess> Companiess { get; set; }
        public DbSet<Contact> Contacts { get; set; }

        // Audit
        public DbSet<AuditLog>
            AuditLogs
        { get; set; }

        public DbSet<EnquirySource> EnquirySources { get; set; }
        public DbSet<EnquiryType> EnquiryTypes { get; set; }
        public DbSet<EnquiryPriority> EnquiryPriorities { get; set; }
        public DbSet<EnquiryStage> EnquiryStages { get; set; }
        public DbSet<LostReason> LostReasons { get; set; }
        public DbSet<EnquiryStatus> EnquiryStatuses { get; set; }
        public DbSet<QuotationStatus> QuotationStatuses { get; set; }
        public DbSet<ProductCategory> ProductCategories { get; set; }
        public DbSet<ProductServiceItem> ProductServices { get; set; }
        public DbSet<UnitOfMeasure> UnitOfMeasures { get; set; }
        public DbSet<Currency> Currencies { get; set; }
        public DbSet<SalesTerritory> SalesTerritories { get; set; }
        public DbSet<PlaceOfSupply> PlaceOfSupplies { get; set; }

        public DbSet<Enquiry> Enquiries { get; set; }

        // public DbSet<ActivityType> ActivityType { get; set; }


        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);

            builder.Entity<CompanyPlatform.Core.Models.CRM.Employee.Employee>()
                .ToTable("tbl_Employee", tb => tb.HasTrigger("trg_tbl_Employee"));


            builder.Entity<Reminder>()
            .HasOne(r => r.AssignedEmployee)
            .WithMany()
            .HasForeignKey(r => r.AssignedTo)
            .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Reminder>()
                .HasOne(r => r.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(r => r.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<ReminderHistory>()
    .HasOne(rh => rh.Reminder)
    .WithMany()
    .HasForeignKey(rh => rh.ReminderId)
    .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<ReminderHistory>()
                .HasOne(rh => rh.ReminderStatus)
                .WithMany()
                .HasForeignKey(rh => rh.ReminderStatusId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<ReminderHistory>()
                .HasOne(rh => rh.UpdatedByEmployee)
                .WithMany()
                .HasForeignKey(rh => rh.UpdatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            //add
            builder.Entity<Meeting>()
    .HasOne(m => m.User)
    .WithMany()
    .HasForeignKey(m => m.UserId)
    .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Meeting>()
                .HasOne(m => m.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(m => m.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Meeting>()
                .HasOne(m => m.UpdatedByEmployee)
                .WithMany()
                .HasForeignKey(m => m.UpdatedBy)
                .OnDelete(DeleteBehavior.NoAction);



            // ApplicationUser - Employee
            builder.Entity<ApplicationUser>()
                .HasOne(a => a.Employee)
                .WithOne(e => e.ApplicationUser)
                .HasForeignKey<ApplicationUser>(a => a.EmployeeId)
                .IsRequired();


            // Employee Statutory Details - Employee
            builder.Entity<EmployeeStatutoryDetails>()
                .HasOne(s => s.Employee)
                .WithMany()
                .HasForeignKey(s => s.EmployeeID)
                .OnDelete(DeleteBehavior.Cascade);

            // Reminder - CreatedBy Employee (NoAction to prevent multiple cascade paths in SQL Server)
            builder.Entity<Reminder>()
                .HasOne(r => r.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(r => r.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            // Tasks - Employee foreign keys (NoAction to prevent multiple cascade paths in SQL Server)
            builder.Entity<Tasks>()
                .HasOne(t => t.AssignedByEmployee)
                .WithMany()
                .HasForeignKey(t => t.AssignedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Tasks>()
                .HasOne(t => t.AssignedToEmployee)
                .WithMany()
                .HasForeignKey(t => t.AssignedTo)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Tasks>()
                .HasOne(t => t.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(t => t.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Tasks>()
                .HasOne(t => t.UpdatedByEmployee)
                .WithMany()
                .HasForeignKey(t => t.UpdatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            // TaskAssignment - Employee foreign keys
            builder.Entity<TaskAssignment>()
                .HasOne(ta => ta.AssignedToEmployee)
                .WithMany()
                .HasForeignKey(ta => ta.AssignedTo)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<TaskAssignment>()
                .HasOne(ta => ta.AssignedByEmployee)
                .WithMany()
                .HasForeignKey(ta => ta.AssignedBy)
                .OnDelete(DeleteBehavior.NoAction);

            // TaskAssignments - Employee foreign keys
            builder.Entity<TaskAssignments>()
                .HasOne(ta => ta.AssignedToEmployee)
                .WithMany()
                .HasForeignKey(ta => ta.AssignedTo)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<TaskAssignments>()
                .HasOne(ta => ta.AssignedByEmployee)
                .WithMany()
                .HasForeignKey(ta => ta.AssignedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<TaskAssignments>()
                .HasOne(ta => ta.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(ta => ta.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<TaskAssignments>()
                .HasOne(ta => ta.UpdatedByEmployee)
                .WithMany()
                .HasForeignKey(ta => ta.UpdatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            // TaskAttachment - Employee foreign key
            builder.Entity<TaskAttachment>()
                .HasOne(ta => ta.UploadedByEmployee)
                .WithMany()
                .HasForeignKey(ta => ta.UploadedBy)
                .OnDelete(DeleteBehavior.NoAction);

            // TaskComment - Employee foreign key
            builder.Entity<TaskComment>()
                .HasOne(tc => tc.CommentedByEmployee)
                .WithMany()
                .HasForeignKey(tc => tc.CommentedBy)
                .OnDelete(DeleteBehavior.NoAction);

            // TaskHistory - Employee foreign key
            builder.Entity<TaskHistory>()
                .HasOne(th => th.PerformedByEmployee)
                .WithMany()
                .HasForeignKey(th => th.PerformedBy)
                .OnDelete(DeleteBehavior.NoAction);

            // TaskReminderMapping - Reminder and Employee foreign keys
            builder.Entity<TaskReminderMapping>()
                .HasOne(trm => trm.Reminder)
                .WithMany()
                .HasForeignKey(trm => trm.ReminderId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<TaskReminderMapping>()
                .HasOne(trm => trm.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(trm => trm.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<TaskReminderMapping>()
                .HasOne(trm => trm.UpdatedByEmployee)
                .WithMany()
                .HasForeignKey(trm => trm.UpdatedBy)
                .OnDelete(DeleteBehavior.NoAction);


            //d

            builder.Entity<CompanyAddress>()
     .HasOne(a => a.Country)
     .WithMany()
     .HasForeignKey(a => a.CountryId)
     .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<CompanyAddress>()
                .HasOne(a => a.State)
                .WithMany()
                .HasForeignKey(a => a.StateId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<CompanyAddress>()
                .HasOne(a => a.City)
                .WithMany()
                .HasForeignKey(a => a.CityId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<CompanyAddress>()
                .HasOne(a => a.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(a => a.CreatedBy)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<CompanyPlatform.Core.Models.CRM.Company>()
                .HasOne(c => c.Director)
                .WithMany()
                .HasForeignKey(c => c.DirectorId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyPlatform.Core.Models.CRM.Company>()
                .HasOne(c => c.SalesCoordinator)
                .WithMany()
                .HasForeignKey(c => c.SalesCoordinatorId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyPlatform.Core.Models.CRM.Company>()
                .HasOne(c => c.CustomerOwner)
                .WithMany()
                .HasForeignKey(c => c.CustomerOwnerId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyPlatform.Core.Models.CRM.Company>()
                .Property(c => c.CompanyCode)
                .HasMaxLength(50)
                .IsRequired();

            builder.Entity<CompanyPlatform.Core.Models.CRM.Company>()
                .HasIndex(c => c.CompanyCode)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            // ??? Call Module ?????????????????????????????????????????
            builder.Entity<Call>()
                .HasOne(c => c.Company).WithMany()
                .HasForeignKey(c => c.CompanyId).OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Call>()
                .HasOne(c => c.CallType).WithMany()
                .HasForeignKey(c => c.CallTypeId).OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Call>()
                .HasOne(c => c.User).WithMany()
                .HasForeignKey(c => c.UserId)
                .HasPrincipalKey(e => e.ID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Call>()
                .HasOne(c => c.CreatedByEmployee).WithMany()
                .HasForeignKey(c => c.CreatedBy).OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CallHistory>()
                .HasOne(ch => ch.Call).WithMany()
                .HasForeignKey(ch => ch.CallId).OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CallAttachment>()
                .HasOne(ca => ca.Call).WithMany()
                .HasForeignKey(ca => ca.CallId).OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CallAttachment>()
                .HasOne(ca => ca.UploadedByEmployee).WithMany()
                .HasForeignKey(ca => ca.UploadedBy).OnDelete(DeleteBehavior.NoAction);

            // ??? CRM Custom Foreign Keys Mappings (Conflict-Free Group) ???
            builder.Entity<CompanyNote>()
                .HasOne(cn => cn.Company)
                .WithMany()
                .HasForeignKey(cn => cn.CompanyId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyNote>()
                .HasOne(cn => cn.User)
                .WithMany()
                .HasForeignKey(cn => cn.UserId)
                .HasPrincipalKey(e => e.ID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyEmail>()
                .HasOne(ce => ce.Company)
                .WithMany()
                .HasForeignKey(ce => ce.CompanyId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyEmailsLog>()
                .HasOne(cel => cel.Company)
                .WithMany()
                .HasForeignKey(cel => cel.CompanyId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyEmailsLog>()
                .HasOne(cel => cel.User)
                .WithMany()
                .HasForeignKey(cel => cel.UserId)
                .HasPrincipalKey(e => e.ID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyVisit>()
                .HasOne(cv => cv.Company)
                .WithMany()
                .HasForeignKey(cv => cv.CompanyId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyVisit>()
                .HasOne(cv => cv.User)
                .WithMany()
                .HasForeignKey(cv => cv.UserId)
                .HasPrincipalKey(e => e.ID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyDocument>()
                .HasOne(cd => cd.Company)
                .WithMany()
                .HasForeignKey(cd => cd.CompanyId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyDocument>()
                .HasOne(cd => cd.UploadedByEmployee)
                .WithMany()
                .HasForeignKey(cd => cd.UploadedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyContact>()
                .HasOne(cc => cc.Designation)
                .WithMany()
                .HasForeignKey(cc => cc.DesignationId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyContact>()
                .HasOne(cc => cc.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(cc => cc.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<CompanyPhone>()
                .HasOne(cp => cp.CreatedByEmployee)
                .WithMany()
                .HasForeignKey(cp => cp.CreatedBy)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<EnquirySource>()
               .HasIndex(e => e.EnquirySourceCode)
               .IsUnique();

            builder.Entity<EnquiryType>()
               .HasIndex(e => e.EnquiryTypeCode)
               .IsUnique();

            builder.Entity<EnquiryPriority>()
             .HasIndex(p => p.EnquiryPriorityCode)
             .IsUnique();

             builder.Entity<EnquiryPriority>()
                .HasQueryFilter(p => !p.EnquiryPriorityIsDeleted);

            builder.Entity<EnquiryStage>()
           .HasIndex(s => s.EnquiryStageCode)
           .IsUnique();

            builder.Entity<EnquiryStage>()
                .HasQueryFilter(s => !s.EnquiryStageIsDeleted);

            builder.Entity<LostReason>()
                .HasIndex(r => r.LostReasonCode)
                .IsUnique();

            builder.Entity<LostReason>()
                .HasQueryFilter(r => !r.LostReasonIsDeleted);

            builder.Entity<EnquiryStatus>()
                .HasIndex(s => s.EnquiryStatusCode)
                .IsUnique();

            builder.Entity<EnquiryStatus>()
                .HasQueryFilter(s => !s.EnquiryStatusIsDeleted);

            builder.Entity<QuotationStatus>()
                .HasIndex(s => s.QuotationStatusCode)
                .IsUnique();

            builder.Entity<QuotationStatus>()
                .HasQueryFilter(s => !s.QuotationStatusIsDeleted);

            builder.Entity<ProductCategory>()
                .HasIndex(p => p.ProductCategoryCode)
                .IsUnique();

            builder.Entity<ProductCategory>()
                .HasQueryFilter(p => !p.ProductCategoryIsDeleted);

            builder.Entity<ProductServiceItem>()
                .HasIndex(p => p.ProductServiceCode)
                .IsUnique();

            builder.Entity<ProductServiceItem>()
                .HasQueryFilter(p => !p.ProductServiceIsDeleted);

            builder.Entity<UnitOfMeasure>()
              .HasIndex(u => u.UnitOfMeasureCode)
              .IsUnique();

            builder.Entity<UnitOfMeasure>()
                .HasQueryFilter(u => !u.UnitOfMeasureIsDeleted);

            builder.Entity<Currency>()
            .HasIndex(c => c.CurrencyCode)
            .IsUnique();

            builder.Entity<Currency>()
                .HasQueryFilter(c => !c.CurrencyIsDeleted);

            builder.Entity<SalesTerritory>()
              .HasIndex(s => s.SalesTerritoryCode)
              .IsUnique();

            builder.Entity<SalesTerritory>()
                .HasQueryFilter(s => !s.SalesTerritoryIsDeleted);

            builder.Entity<PlaceOfSupply>()
              .HasIndex(p => p.PlaceOfSupplyCode)
              .IsUnique();

            // Applies a global query filter so deleted items are ignored by default
            builder.Entity<PlaceOfSupply>()
                .HasQueryFilter(p => !p.PlaceOfSupplyIsDeleted);

            builder.Entity<QuotationCustomerResponse>()
                .HasIndex(q => q.PublicResponseId)
                .IsUnique();

            builder.Entity<QuotationCustomerResponse>()
                .HasIndex(q => q.QuotationId);

            builder.Entity<Quotation>()
                .HasIndex(q => q.QuotationNumber)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Entity<InventoryTransaction>()
                .HasIndex(t => new { t.ProductId, t.CreatedAt });

            builder.Entity<InventoryScrap>()
                .HasIndex(s => new { s.ProductId, s.ScrappedAt });

            builder.Entity<Product>()
                .HasOne(p => p.Category)
                .WithMany()
                .HasForeignKey(p => p.ProductCategoryId)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<Product>()
                .HasIndex(p => p.ProductCategoryId);

            builder.Entity<PurchaseOrder>()
                .HasIndex(po => po.PurchaseOrderNumber)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Entity<PurchaseOrderItem>()
                .HasOne(i => i.PurchaseOrder)
                .WithMany(p => p.Items)
                .HasForeignKey(i => i.PurchaseOrderId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<DeliveryChallan>()
                .HasIndex(dc => dc.ChallanNumber)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Entity<DeliveryChallanItem>()
                .HasOne(i => i.DeliveryChallan)
                .WithMany(dc => dc.Items)
                .HasForeignKey(i => i.DeliveryChallanId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<InventoryReturn>()
                .HasIndex(r => r.ReturnNumber)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Entity<InventorySample>()
                .HasIndex(s => s.SampleNumber)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Entity<StockAudit>()
                .HasIndex(a => a.AuditNumber)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Entity<StockAuditItem>()
                .HasOne(i => i.StockAudit)
                .WithMany(a => a.Items)
                .HasForeignKey(i => i.StockAuditId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<WeekOff>()
                .HasOne(w => w.WorkLocation)
                .WithMany()
                .HasForeignKey(w => w.WorkLocationId)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<WeekOff>()
                .HasIndex(w => w.WorkLocationId);

            builder.Entity<WeekOffDay>()
                .HasOne(d => d.WeekOff)
                .WithMany(w => w.WeekOffDays)
                .HasForeignKey(d => d.WeekOffId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<WeekOffDay>()
                .HasIndex(d => new { d.WeekOffId, d.DayNumber })
                .IsUnique();

            builder.Entity<WeekOffEmployee>()
                .HasOne(we => we.WeekOff)
                .WithMany(w => w.WeekOffEmployees)
                .HasForeignKey(we => we.WeekOffId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<WeekOffEmployee>()
                .HasOne(we => we.Employee)
                .WithMany()
                .HasForeignKey(we => we.EmployeeId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<WeekOffEmployee>()
                .HasIndex(we => new { we.WeekOffId, we.EmployeeId })
                .IsUnique();

            builder.Entity<Sector>()
                .HasIndex(s => s.SectorName)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");

            builder.Entity<ProductCategory>()
                .HasOne(c => c.Sector)
                .WithMany(s => s.ProductCategories)
                .HasForeignKey(c => c.SectorId)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<ProductCategory>()
                .HasIndex(c => c.SectorId);

            builder.Entity<OnboardingEmailQueue>()
                .HasOne(q => q.Onboarding)
                .WithMany()
                .HasForeignKey(q => q.OnboardingID)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<OnboardingEmailQueue>()
                .HasOne(q => q.Employee)
                .WithMany()
                .HasForeignKey(q => q.EmployeeID)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<OnboardingEmailQueue>()
                .HasOne(q => q.SentByEmployee)
                .WithMany()
                .HasForeignKey(q => q.SentBy)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<OnboardingEmailQueue>()
                .HasIndex(q => new { q.OnboardingID, q.EmailStatus });

            builder.Entity<Attendance>()
                .HasOne(a => a.Employee)
                .WithMany()
                .HasForeignKey(a => a.EmployeeID)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<Attendance>()
                .HasIndex(a => new { a.EmployeeID, a.Date });

            builder.Entity<AttendanceLocationLog>()
                .HasIndex(l => new { l.EmployeeID, l.PunchDateTime });

            builder.Entity<AttendanceLocationLog>()
                .HasIndex(l => l.AttendanceID);

            builder.Entity<AttendanceRegularization>()
                .HasOne(r => r.Employee)
                .WithMany()
                .HasForeignKey(r => r.EmployeeID)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<AttendanceRegularization>()
                .HasOne(r => r.Approver)
                .WithMany()
                .HasForeignKey(r => r.ApproverID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<AttendanceRegularization>()
                .HasIndex(r => new { r.EmployeeID, r.AttendanceDate });

            builder.Entity<LabourWelfareFund>()
                .HasOne(l => l.State)
                .WithMany()
                .HasForeignKey(l => l.StateId)
                .OnDelete(DeleteBehavior.SetNull);

            builder.Entity<CompanyPlatform.Core.Models.CRM.SalaryStructure>()
                .HasOne(s => s.Employee)
                .WithMany(e => e.SalaryStructures)
                .HasForeignKey(s => s.EmployeeID)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<CompanyPlatform.Core.Models.CRM.SalaryStructure>()
                .HasOne(s => s.SalaryComponent)
                .WithMany()
                .HasForeignKey(s => s.SalaryComponentID)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<CompanyPlatform.Core.Models.CRM.SalaryStructure>()
                .HasIndex(s => new { s.EmployeeID, s.EffectiveDate });

            // Expense Claim - Employee
            builder.Entity<ExpenseClaim>()
                .HasOne(e => e.Employee)
                .WithMany()
                .HasForeignKey(e => e.EmployeeID)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Entity<ExpenseClaim>()
                .HasOne(e => e.ApprovedByEmployee)
                .WithMany()
                .HasForeignKey(e => e.ApprovedByEmployeeID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<ExpenseClaim>()
                .HasOne(e => e.RejectedByEmployee)
                .WithMany()
                .HasForeignKey(e => e.RejectedByEmployeeID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<ExpenseClaim>()
                .HasOne(e => e.PaidByEmployee)
                .WithMany()
                .HasForeignKey(e => e.PaidByEmployeeID)
                .OnDelete(DeleteBehavior.NoAction);

            // Expense Claim Detail
            builder.Entity<ExpenseClaimDetail>()
                .HasOne(d => d.ExpenseClaim)
                .WithMany(c => c.Details)
                .HasForeignKey(d => d.ExpenseClaimID)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<ExpenseClaimDetail>()
                .HasOne(d => d.ExpenseType)
                .WithMany()
                .HasForeignKey(d => d.ExpenseTypeID)
                .OnDelete(DeleteBehavior.Restrict);

            // Expense Claim Document
            builder.Entity<ExpenseClaimDocument>()
                .HasOne(d => d.ExpenseClaimDetail)
                .WithMany(d => d.Documents)
                .HasForeignKey(d => d.ExpenseClaimDetailID)
                .OnDelete(DeleteBehavior.Cascade);

            // Claim Code Unique Index
            builder.Entity<ExpenseClaim>()
                .HasIndex(e => e.ClaimCode)
                .IsUnique()
                .HasFilter("[IsDeleted] = 0");


            builder.Entity<MonthlySalaryRecord>()
                .HasOne(m => m.Employee)
                .WithMany()
                .HasForeignKey(m => m.EmployeeID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<MonthlySalaryRecord>()
                .HasOne(m => m.PayrollRun)
                .WithMany(p => p.SalaryRecords)
                .HasForeignKey(m => m.PayrollRunId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<Payslip>()
                .HasOne(p => p.Employee)
                .WithMany()
                .HasForeignKey(p => p.EmployeeID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Payslip>()
                .HasOne(p => p.MonthlySalaryRecord)
                .WithMany()
                .HasForeignKey(p => p.MonthlySalaryRecordId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<Payslip>()
                .HasOne(p => p.PayrollRun)
                .WithMany()
                .HasForeignKey(p => p.PayrollRunId)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<AdvanceRepayment>()
                .HasOne(r => r.Employee)
                .WithMany()
                .HasForeignKey(r => r.EmployeeID)
                .OnDelete(DeleteBehavior.NoAction);

            builder.Entity<AdvanceRepaymentAllocation>()
                .HasOne(a => a.AdvanceInstallment)
                .WithMany()
                .HasForeignKey(a => a.AdvanceInstallmentID)
                .OnDelete(DeleteBehavior.NoAction);
            // ==========================================
            // Advance Management Module Configuration
            // ==========================================
            builder.Entity<Advance>(entity =>
            {
                entity.HasOne(a => a.Employee)
                    .WithMany()
                    .HasForeignKey(a => a.EmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne<CompanyPlatform.Core.Models.CRM.Employee.Employee>()
                    .WithMany()
                    .HasForeignKey(a => a.ReviewedByEmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(a => a.AdvanceCode).IsUnique();
                entity.HasIndex(a => new { a.EmployeeID, a.Status });
                entity.HasIndex(a => new { a.Status, a.RequestDate });
                entity.HasIndex(a => new { a.EmployeeID, a.RequestDate });

                entity.Property(a => a.RowVersion).IsRowVersion();

                entity.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_tbl_Advance_RequestedAmount", "[RequestedAmount] > 0");
                    t.HasCheckConstraint("CK_tbl_Advance_ApprovedAmount", "[ApprovedAmount] IS NULL OR ([ApprovedAmount] > 0 AND [ApprovedAmount] <= [RequestedAmount])");
                    t.HasCheckConstraint("CK_tbl_Advance_Balances", "[DisbursedAmount] >= 0 AND [RepaidAmount] >= 0 AND [OutstandingAmount] >= 0");
                    t.HasCheckConstraint("CK_tbl_Advance_RequestedInstallments", "[RequestedInstallments] >= 1");
                    t.HasCheckConstraint("CK_tbl_Advance_ApprovedInstallments", "[ApprovedInstallments] IS NULL OR [ApprovedInstallments] >= 1");
                });
            });

            builder.Entity<AdvanceDisbursement>(entity =>
            {
                entity.HasOne(d => d.Advance)
                    .WithMany(a => a.Disbursements)
                    .HasForeignKey(d => d.AdvanceID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne<CompanyPlatform.Core.Models.CRM.Employee.Employee>()
                    .WithMany()
                    .HasForeignKey(d => d.PaidByEmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne<AdvanceDisbursement>()
                    .WithMany()
                    .HasForeignKey(d => d.ReversedDisbursementID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(d => d.AdvanceID);
                entity.HasIndex(d => d.PaymentDate);
                entity.HasIndex(d => d.AdvanceID)
                    .IsUnique()
                    .HasDatabaseName("UX_tbl_AdvanceDisbursement_Active")
                    .HasFilter("[IsReversal] = 0 AND [IsReversed] = 0");
                entity.HasIndex(d => d.ReversedDisbursementID)
                    .IsUnique()
                    .HasDatabaseName("UX_tbl_AdvanceDisbursement_Reversal")
                    .HasFilter("[ReversedDisbursementID] IS NOT NULL");
                entity.HasIndex(d => d.IdempotencyKey)
                    .IsUnique()
                    .HasFilter("[IdempotencyKey] IS NOT NULL");

                entity.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_tbl_AdvanceDisbursement_Amount", "[Amount] > 0");
                });
            });

            builder.Entity<AdvanceInstallment>(entity =>
            {
                entity.HasOne(i => i.Advance)
                    .WithMany(a => a.Installments)
                    .HasForeignKey(i => i.AdvanceID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(i => new { i.AdvanceID, i.InstallmentNumber }).IsUnique();
                entity.HasIndex(i => new { i.DueDate, i.IsActive });
                entity.HasIndex(i => new { i.AdvanceID, i.Status });

                entity.Property(i => i.RowVersion).IsRowVersion();

                entity.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_tbl_AdvanceInstallment_Number", "[InstallmentNumber] >= 1");
                    t.HasCheckConstraint("CK_tbl_AdvanceInstallment_DueMonth", "[DueMonth] BETWEEN 1 AND 12");
                    t.HasCheckConstraint("CK_tbl_AdvanceInstallment_DueYear", "[DueYear] BETWEEN 2000 AND 2100");
                    t.HasCheckConstraint("CK_tbl_AdvanceInstallment_ScheduledAmount", "[ScheduledAmount] > 0");
                    t.HasCheckConstraint("CK_tbl_AdvanceInstallment_Amounts", "[PaidAmount] >= 0 AND [ReservedPayrollAmount] >= 0 AND ([PaidAmount] + [ReservedPayrollAmount]) <= [ScheduledAmount]");
                });
            });

            builder.Entity<AdvanceRepayment>(entity =>
            {
                entity.HasOne(r => r.Advance)
                    .WithMany(a => a.Repayments)
                    .HasForeignKey(r => r.AdvanceID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(r => r.Employee)
                    .WithMany()
                    .HasForeignKey(r => r.EmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne<CompanyPlatform.Core.Models.CRM.Employee.Employee>()
                    .WithMany()
                    .HasForeignKey(r => r.ReceivedByEmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne<AdvanceRepayment>()
                    .WithMany()
                    .HasForeignKey(r => r.ReversedRepaymentID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(r => new { r.AdvanceID, r.RepaymentDate });
                entity.HasIndex(r => r.EmployeeID);
                entity.HasIndex(r => r.PayrollRunID);
                entity.HasIndex(r => r.MonthlySalaryRecordID);
                entity.HasIndex(r => r.ReversedRepaymentID)
                    .IsUnique()
                    .HasDatabaseName("UX_tbl_AdvanceRepayment_Reversal")
                    .HasFilter("[ReversedRepaymentID] IS NOT NULL");
                entity.HasIndex(r => r.IdempotencyKey)
                    .IsUnique()
                    .HasFilter("[IdempotencyKey] IS NOT NULL");
                entity.HasIndex(r => new { r.AdvanceID, r.MonthlySalaryRecordID })
                    .IsUnique()
                    .HasDatabaseName("UX_tbl_AdvanceRepayment_AdvanceSalaryRecord")
                    .HasFilter("[MonthlySalaryRecordID] IS NOT NULL AND [IsReversal] = 0 AND [IsReversed] = 0 AND [Status] <> 'Cancelled'");

                entity.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_tbl_AdvanceRepayment_Amount", "[Amount] > 0");
                });
            });

            builder.Entity<AdvanceRepaymentAllocation>(entity =>
            {
                entity.HasOne(a => a.AdvanceRepayment)
                    .WithMany(r => r.Allocations)
                    .HasForeignKey(a => a.AdvanceRepaymentID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(a => a.AdvanceInstallment)
                    .WithMany()
                    .HasForeignKey(a => a.AdvanceInstallmentID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(a => a.AdvanceRepaymentID);
                entity.HasIndex(a => a.AdvanceInstallmentID);

                entity.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_tbl_AdvanceRepaymentAllocation_Amount", "[AllocatedAmount] > 0");
                });
            });

            builder.Entity<AdvanceAuditHistory>(entity =>
            {
                entity.HasOne(h => h.Advance)
                    .WithMany(a => a.AuditHistories)
                    .HasForeignKey(h => h.AdvanceID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne<CompanyPlatform.Core.Models.CRM.Employee.Employee>()
                    .WithMany()
                    .HasForeignKey(h => h.PerformedByEmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(h => new { h.AdvanceID, h.PerformedDate });
            });

            builder.Entity<AdvanceSettings>(entity =>
            {
                entity.Property(s => s.RowVersion).IsRowVersion();

                entity.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_tbl_AdvanceSettings_MaxInstallments", "[MaximumInstallments] >= 1");
                    t.HasCheckConstraint("CK_tbl_AdvanceSettings_InterestRate", "[InterestRate] = 0");
                    t.HasCheckConstraint("CK_tbl_AdvanceSettings_SalaryDeductionPct", "[SalaryDeductionPercentage] IS NULL OR ([SalaryDeductionPercentage] > 0 AND [SalaryDeductionPercentage] <= 100)");
                    t.HasCheckConstraint("CK_tbl_AdvanceSettings_ReminderDays", "[ReminderDaysBeforeDue] >= 0");
                });

                entity.HasData(new AdvanceSettings
                {
                    ID = 1,
                    AllowMultipleAdvances = true,
                    MaximumInstallments = 24,
                    InterestRate = 0m,
                    AllowManualRepayment = true,
                    AllowSalaryDeduction = true,
                    AllowPartialRepayment = true,
                    AllowEarlySettlement = true,
                    RequireApprovalRemark = false,
                    RequireRejectionRemark = true,
                    RequireEmployeeAcceptanceForPartialApproval = true,
                    ReminderDaysBeforeDue = 3,
                    EnableDueDateReminder = true,
                    EnableInAppNotifications = true,
                    EnableEmailNotifications = false
                });
            });

            builder.Entity<EmployeeExitAdvanceReview>(entity =>
            {
                entity.HasOne(e => e.Employee)
                    .WithMany()
                    .HasForeignKey(e => e.EmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne<CompanyPlatform.Core.Models.CRM.Employee.Employee>()
                    .WithMany()
                    .HasForeignKey(e => e.ReviewedByEmployeeID)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(e => new { e.EmployeeID, e.ReviewDate });

                entity.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_tbl_EmployeeExitAdvanceReview_Outstanding", "[TotalOutstandingAtExit] >= 0");
                });
            });
        }
    }
}





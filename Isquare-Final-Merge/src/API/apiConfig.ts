//const BASE_URL = "https://localhost:7296/api";
//const BASE_URL = "https://sama9890-001-site1.jtempurl.com/api";
const BASE_URL = "https://localhost:44363/api";
//const BASE_URL = "https://localhost:7296/api";
//const BASE_URL = "https://vkakde-001-site1.ltempurl.com/api";

export interface ApiEndpoints {
  BaseUrl: string;
  Login: string;
  Register: string;
  ForgotPassword: string;
  ResetPassword: string;
  ChangePassword: string;
  Employees: string;
  CRMEmployees: string;
  CRMEmployee: string;
  EmployeesByRoleAndDepartment: string;
  WorkLocations: string;
  Departments: string;
  Designations: string;
  Advances: string;
  Roles: string;
  AccessControl: string;
  ExitChecklistMaster: string;
  Dashboard: string;
  EmployeeStatutoryDetails: string;
  EmployeeDocuments: string;
  EmployeeBankDetails: string;
  EmployeePFDetails: string;
  EmployeeTDSDetails: string;
  PaymentTerms: string;
  PaymentTerm: string;
  Industry: string;
  Industries: string;
  CustomerStatus: string;
  CustomerSource: string;
  CustomerArea: string;
  AddressType: string;
  LeaveTypes: string;
  OnboardingChecklistMaster: string;
  AssetMaster: string;
  EmployeeSelectionList: string;
  ExpenseType: string;
  SalaryComponents: string;
  StatutorySetting: string;
  ProfessionalTaxSlab: string;
  IncomeTaxSlab: string;
  LoanMaster: string;
  Holiday: string;
  WeekOffs: string;
  Sector: string;
  SalarySettingPercentage: string;
  LabourWelfareFund: string;
  SalaryStructure: string;
  Payroll: string;
  Payslip: string;
  LeaveAllocations: string;
  Calendar: string;
  Attendance: string;
  AddManualAttendance: string;
  GetAttendanceByEmployee: string;
  BulkAttendance: string;
  EmployeeAttendanceEntry: string;
  LocationPunch: string;
  AttendanceLocationLogs: string;
  OutdoorDuty: string;
  Country: string;
  State: string;
  Company: string;
  SetEmployeeReporting: string;
  Notifications: string;
  MarkAllNotificationsRead: string;
  Contact: string;
  Contacts: string;
  Director: string;
  Directors: string;
  SalesCoordinator: string;
  SalesCoordinators: string;
  Product: string;
  Products: string;
  Inventory: string;
  PurchaseOrders: string;
  DeliveryChallans: string;
  EnquiryPriorities: string;
  QuotationStatuses: string;
  Currencies: string;
  SalesTerritories: string;
  PlaceOfSupplies: string;

  AuditLog: string;
  AuditLogSummary: string;

  [key: string]: string;
}

export const API_ENDPOINTS: ApiEndpoints = {
  // ExchangeRate: `https://v6.exchangerate-api.com/v6/c1d2fd789cda1a02192b1c64/latest/INR`,
  BaseUrl: BASE_URL,
  AuditLog: `${BASE_URL}/auditlog`,
  AuditLogSummary: `${BASE_URL}/auditlog/summary`,
  Login: `${BASE_URL}/auth/login`,
  Register: `${BASE_URL}/auth/register`,
  ForgotPassword: `${BASE_URL}/auth/forgot-password`,
  ResetPassword: `${BASE_URL}/auth/reset-password`,
  ChangePassword: `${BASE_URL}/auth/change-password`,
  Employees: `${BASE_URL}/employees`,
  CRMEmployees: `${BASE_URL}/employees`,
  CRMEmployee: `${BASE_URL}/employee`,
  EmployeesByRoleAndDepartment: `${BASE_URL}/employee`,
  WorkLocations: `${BASE_URL}/worklocations`,
  Departments: `${BASE_URL}/departments`,
  Designations: `${BASE_URL}/designations`,
  Roles: `${BASE_URL}/roles`,
  AccessControl: `${BASE_URL}/accesscontrol`,
  Dashboard: `${BASE_URL}/loan/dashboard`,
  EmployeeStatutoryDetails: `${BASE_URL}/employee-statutory-details`,
  EmployeeDocuments: `${BASE_URL}/employee-documents`,
  EmployeeBankDetails: `${BASE_URL}/employee-bank-details`,
  EmployeePFDetails: `${BASE_URL}/employee-pf-details`,
  EmployeeTDSDetails: `${BASE_URL}/employee-tds-details`,
  PaymentTerms: `${BASE_URL}/payment-term`,
  PaymentTerm: `${BASE_URL}/payment-term`,
  Industry: `${BASE_URL}/industry`,
  Industries: `${BASE_URL}/industry`,
  CustomerStatus: `${BASE_URL}/customer-status`,
  CustomerSource: `${BASE_URL}/customer-source`,
  CustomerArea: `${BASE_URL}/customer-area`,
  AddressType: `${BASE_URL}/address-type`,
  LeaveTypes: `${BASE_URL}/leave-types`,
  OnboardingChecklistMaster: `${BASE_URL}/onboarding-checklist-master`,
  AssetMaster: `${BASE_URL}/AssetMaster`,
  EmployeeSelectionList: `${BASE_URL}/employee/active`,
  ExpenseType: `${BASE_URL}/ExpenseType`,
  SalaryComponents: `${BASE_URL}/salary-components`,
  StatutorySetting: `${BASE_URL}/StatutorySetting`,
  ProfessionalTaxSlab: `${BASE_URL}/ProfessionalTaxSlab`,
  IncomeTaxSlab: `${BASE_URL}/IncomeTaxSlab`,
  LoanMaster: `${BASE_URL}/loan-master`,
  Advances: `${BASE_URL}/advances`,
  Holiday: `${BASE_URL}/Holiday`,
  WeekOffs: `${BASE_URL}/week-offs`,
  Sector: `${BASE_URL}/Sector`,
  SalarySettingPercentage: `${BASE_URL}/SalarySettingPercentage`,
  LabourWelfareFund: `${BASE_URL}/LabourWelfareFund`,
  SalaryStructure: `${BASE_URL}/SalaryStructure`,
  Payroll: `${BASE_URL}/Payroll`,
  Payslip: `${BASE_URL}/payslip`,
  LeaveAllocations: `${BASE_URL}/leave-allocations`,
  LeaveRequests: `${BASE_URL}/leave-requests`,
  Onboarding: `${BASE_URL}/onboarding`,
  EmployeeAsset: `${BASE_URL}/EmployeeAsset`,
  Calendar: `${BASE_URL}/Calendar`,
  Attendance: `${BASE_URL}/Attendance`,
  AddManualAttendance: `${BASE_URL}/Attendance/manual`,
  GetAttendanceByEmployee: `${BASE_URL}/Attendance/by-employee`,
  BulkAttendance: `${BASE_URL}/Attendance/bulk`,
  EmployeeAttendanceEntry: `${BASE_URL}/Attendance/employee-entry`,
  LocationPunch: `${BASE_URL}/Attendance/location-punch`,
  AttendanceLocationLogs: `${BASE_URL}/AttendanceLocationLog`,
  OutdoorDuty: `${BASE_URL}/OutdoorDuty`,
  Country: `${BASE_URL}/country`,
  State: `${BASE_URL}/state`,
  Company: `${BASE_URL}/company-profile`,
  SetEmployeeReporting: `${BASE_URL}/employee`,
  Notifications: `${BASE_URL}/Notification`,
  MarkAllNotificationsRead: `${BASE_URL}/Notification/mark-all-as-read`,
  BdeUsers: `${BASE_URL}/bdeuser`,
  BdeUser: `${BASE_URL}/bdeuser`,
  Contact: `${BASE_URL}/Contact`,
  Contacts: `${BASE_URL}/Contact`,
  ContactTypes: `${BASE_URL}/contacttype`,
  ContactType: `${BASE_URL}/contacttype`,
  ClientType: `${BASE_URL}/contacttype`,
  ClientTypes: `${BASE_URL}/contacttype`,
  SalesUserManagers: `${BASE_URL}/salesusermanager`,
  SalesUserManager: `${BASE_URL}/salesusermanager`,
  CustomerCategory: `${BASE_URL}/customer-category`,
  CustomerType: `${BASE_URL}/customer-type`,
  City: `${BASE_URL}/city`,
  Cities: `${BASE_URL}/city`,
  Customer: `${BASE_URL}/customer`,
  Customers: `${BASE_URL}/customer`,
  SalesAttachments: `${BASE_URL}/SalesAttachments`,
  SalesAttachment: `${BASE_URL}/SalesAttachments`,
  DocumentType: `${BASE_URL}/documenttype`,
  DocumentTypes: `${BASE_URL}/documenttype`,
  ActivityType: `${BASE_URL}/ActivityType`,
  ActivityTypes: `${BASE_URL}/ActivityType`,
  SalesActivity: `${BASE_URL}/SalesActivity`,
  SalesActivities: `${BASE_URL}/SalesActivity`,
  MeetingType: `${BASE_URL}/meetingtypes`,
  MeetingTypes: `${BASE_URL}/meetingtypes`,
  CallType: `${BASE_URL}/CallType`,
  CallTypes: `${BASE_URL}/CallType`,
  FollowUp: `${BASE_URL}/FollowUp`,
  FollowUps: `${BASE_URL}/FollowUp`,
  Priority: `${BASE_URL}/priority`,
  Priorities: `${BASE_URL}/priority`,
  Call: `${BASE_URL}/Call`,
  Calls: `${BASE_URL}/Call`,
  Meeting: `${BASE_URL}/Meeting`,
  ExpenseClaim: `${BASE_URL}/ExpenseClaim`,
  Meetings: `${BASE_URL}/Meeting`,
  Reminder: `${BASE_URL}/Reminder`,
  Reminders: `${BASE_URL}/Reminder`,
  Quotations: `${BASE_URL}/quotation`,
  Quotation: `${BASE_URL}/quotation`,
  QuotationItems: `${BASE_URL}/quotation-item`,
  QuotationItem: `${BASE_URL}/quotation-item`,
  QuotationApprovals: `${BASE_URL}/quotation-approval`,
  QuotationApproval: `${BASE_URL}/quotation-approval`,
  QuotationCharges: `${BASE_URL}/quotation-charge`,
  QuotationCharge: `${BASE_URL}/quotation-charge`,
  QuotationDefaults: `${BASE_URL}/quotation-default`,
  QuotationDefault: `${BASE_URL}/quotation-default`,
  QuotationRevisions: `${BASE_URL}/quotation-revision`,
  QuotationRevision: `${BASE_URL}/quotation-revision`,
  SalesOrders: `${BASE_URL}/sales-order`,
  SalesOrder: `${BASE_URL}/sales-order`,
  SalesOrderItems: `${BASE_URL}/sales-order-item`,
  SalesOrderItem: `${BASE_URL}/sales-order-item`,
  CompanyProfile: `${BASE_URL}/company-profile`,
  CompanyProfiles: `${BASE_URL}/company-profile`,
  Products: `${BASE_URL}/product`,
  Product: `${BASE_URL}/product`,
  Inventory: `${BASE_URL}/Inventory`,
  PurchaseOrders: `${BASE_URL}/purchase-order`,
  DeliveryChallans: `${BASE_URL}/delivery-challan`,
  Director: `${BASE_URL}/employee`,
  Directors: `${BASE_URL}/employee`,
  SalesCoordinator: `${BASE_URL}/sales-coordinator`,
  SalesCoordinators: `${BASE_URL}/sales-coordinator`,
  EnquirySources: `${BASE_URL}/EnquirySource`,
  EnquiryTypes: `${BASE_URL}/EnquiryType`,
  EnquiryStatuses: `${BASE_URL}/EnquiryStatus`,
  EnquiryStages: `${BASE_URL}/EnquiryStage`,
  UnitOfMeasures: `${BASE_URL}/UnitOfMeasure`,
  LostReasons: `${BASE_URL}/LostReason`,
  ExitChecklistMaster: `${BASE_URL}/ExitChecklistMaster`, Levels: `${BASE_URL}/levels`,
  LevelMaster: `${BASE_URL}/level-master`,
  Task: `${BASE_URL}/Task`,
  Tasks: `${BASE_URL}/Task`,
  TaskStatus: `${BASE_URL}/TaskStatus`,
  TaskStatuses: `${BASE_URL}/TaskStatus`,
  TaskAttachment: `${BASE_URL}/TaskAttachment`,
  TaskAttachments: `${BASE_URL}/TaskAttachment`,
  TaskAssignment: `${BASE_URL}/TaskAssignment`,
  TaskAssignments: `${BASE_URL}/TaskAssignment`,
  TaskHistory: `${BASE_URL}/TaskHistory`,
  TaskHistories: `${BASE_URL}/TaskHistory`,
  EnquiryPriorities: `${BASE_URL}/EnquiryPriority`,
  QuotationStatuses: `${BASE_URL}/quotation-status`,
  Currencies: `${BASE_URL}/Currency`,
  SalesTerritories: `${BASE_URL}/SalesTerritory`,
  PlaceOfSupplies: `${BASE_URL}/PlaceOfSupply`,
  Enquiry: `${BASE_URL}/Enquiry`,
  Enquiries: `${BASE_URL}/Enquiry`,
  HelpDeskTickets: `${BASE_URL}/helpdesk/tickets`,
  HelpDeskCategories: `${BASE_URL}/helpdesk/categories`,
  ExternalSupportTickets: "https://mindaxis-001-site1.jtempurl.com/api/external-support/tickets",
};

/**
 * MindAxis Customer Support API Integration Configuration (Option A - External Software Integration)
 * Base URL: https://mindaxis-001-site1.jtempurl.com/api
 * Base Path: /api/external-support
 */
export const MINDAXIS_SUPPORT_BASE_URL = "https://mindaxis-001-site1.jtempurl.com/api/external-support";

export const MINDAXIS_SUPPORT_CONFIG = {
  BaseUrl: MINDAXIS_SUPPORT_BASE_URL,
  CompanyCode: "CMP#126",
  SoftwareCode: "IS_001",
  Endpoints: {
    Tickets: `${MINDAXIS_SUPPORT_BASE_URL}/tickets`,
    TicketDetails: (ticketNumber: string) =>
      `${MINDAXIS_SUPPORT_BASE_URL}/tickets/${encodeURIComponent(ticketNumber)}`,
    TicketReplies: (ticketNumber: string) =>
      `${MINDAXIS_SUPPORT_BASE_URL}/tickets/${encodeURIComponent(ticketNumber)}/replies`,
    DownloadAttachment: (ticketNumber: string, attachmentId: string | number) =>
      `${MINDAXIS_SUPPORT_BASE_URL}/tickets/${encodeURIComponent(ticketNumber)}/attachments/${encodeURIComponent(attachmentId)}/download`,
  },
};

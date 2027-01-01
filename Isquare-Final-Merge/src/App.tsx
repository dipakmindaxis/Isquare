// Inside App.tsx
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Login from "./Modules/HRMS/Pages/Auth/Login";
import ProtectedRoute from "./Modules/HRMS/Pages/Auth/ProtectedRoute";
import PermissionProtectedRoute from "./Modules/HRMS/Pages/Auth/PermissionProtectedRoute";
import HomeHub from "./Pages/HomeHub";
import EmployeeMaster from "./Modules/HRMS/Pages/Employee/EmployeeMaster";
import Role from "./Modules/HRMS/Pages/Masters/Role/Role";
import AccessControlManagement from "./Modules/HRMS/Pages/Masters/AccessControl/AccessControlManagement";
import Designation from "./Modules/HRMS/Pages/Masters/Designation/Designation";
import Departments from "./Modules/HRMS/Pages/Masters/Department/Departments";
import MultiLocation from "./Modules/HRMS/Pages/Location/MultiLocation";
import ChecklistPage from "./Modules/HRMS/Pages/ExitChecklist/ChecklistPage";
import BasicMasters from "./Modules/HRMS/Pages/Masters/BasicMasters/BasicMastersPage";
import LeaveTypeMaster from "./Modules/HRMS/Pages/Masters/LeaveType/LeaveTypeMaster";
import OnboardingChecklistMaster from "./Modules/HRMS/Pages/Masters/OnboardingChecklist/OnboardingChecklistMaster";
import AssetMaster from "./Modules/HRMS/Pages/Masters/Asset/AssetMaster";
import ExpenseTypeMaster from "./Modules/HRMS/Pages/Masters/ExpenseType/ExpenseTypeMaster";
import SalaryComponentMaster from "./Modules/HRMS/Pages/Masters/SalaryComponent/SalaryComponentMaster";
import StatutoryMaster from "./Modules/HRMS/Pages/Masters/Statutory/StatutoryMaster";
import ProfessionalTaxMaster from "./Modules/HRMS/Pages/Masters/ProfessionalTax/ProfessionalTaxMaster";
import IncomeTaxSlabMaster from "./Modules/HRMS/Pages/Masters/IncomeTaxSlab/IncomeTaxSlabMaster";
import LoanMasterPage from "./Modules/HRMS/Pages/Masters/LoanMaster/LoanMasterPage";
import HolidayMaster from "./Modules/HRMS/Pages/Masters/Holiday/HolidayMaster";
import WeekOffMaster from "./Modules/HRMS/Pages/Masters/WeekOff/WeekOffMaster";
import SalarySettingMaster from "./Modules/HRMS/Pages/Masters/SalarySetting/SalarySettingMaster";
import EmployeeStatutoryMaster from "./Modules/HRMS/Pages/Masters/EmployeeStatutory/EmployeeStatutoryMaster";

import AdminExpenseClaimPage from "./Modules/HRMS/Pages/Masters/ExpenseClaim/Admin/AdminExpenseClaimPage";
import ExpenseClaimPage from "./Modules/HRMS/Pages/Masters/ExpenseClaim/ExpenseClaimPage";
import AddEditExpenseClaim from "./Modules/HRMS/Pages/Masters/ExpenseClaim/AddEditExpenseClaim";
import ViewExpenseClaim from "./Modules/HRMS/Pages/Masters/ExpenseClaim/ViewExpenseClaim";
import LeaveAllocationPage from "./Modules/HRMS/Pages/Masters/LeaveAllocation/LeaveAllocationPage";
import LeaveRequestPage from "./Modules/HRMS/Pages/LeaveRequest/LeaveRequestPage";
import Advances from "./Modules/HRMS/Pages/Advance/Advances";
import AdvanceDetailsPage from "./Modules/HRMS/Pages/Advance/AdvanceDetailsPage";
import OnboardingPage from "./Modules/HRMS/Pages/Onboarding/OnboardingPage";
import MyOnboardingPage from "./Modules/HRMS/Pages/Onboarding/MyOnboardingPage";
import OnboardingEmailHistoryPage from "./Modules/HRMS/Pages/Onboarding/OnboardingEmailHistoryPage";
import AttendancePage from "./Modules/HRMS/Pages/Attendance/AttendancePage";
import OutdoorDutyPage from "./Modules/HRMS/Pages/OutdoorDuty/OutdoorDutyPage";
import SalaryManagementMaster from "./Modules/HRMS/Pages/Masters/SalaryManagement/SalaryManagementMaster";
import SalaryStructurePage from "./Modules/HRMS/Pages/SalaryStructure/SalaryStructurePage";
import PayrollDashboard from "./Modules/HRMS/Pages/Payroll/PayrollDashboard";
import PayslipsPage from "./Modules/HRMS/Pages/Payroll/PayslipsPage";
import ActiveAllocationPage from "./Modules/HRMS/Pages/EmployeeAsset/ActiveAllocationPage";
import AllocationHistoryPage from "./Modules/HRMS/Pages/EmployeeAsset/AllocationHistoryPage";
import CalendarPage from "./Modules/HRMS/Pages/Calendar/CalendarPage";
import CompanyProfilePage from "./Modules/HRMS/Pages/CompanyProfile/CompanyProfilePage";
import PaymentTerm from "./Modules/RSM/Pages/Master/PaymentTerm/PaymentTerm";
import CustomerClassificationMaster from "./Modules/RSM/Pages/Master/CustomerClassification/CustomerClassificationMaster";
import RoleMaster from "./Modules/RSM/Pages/Master/Role/RoleMaster";
import FollowUpContactUpdatesMaster from "./Modules/RSM/Pages/Master/FollowUpContactUpdates/FollowUpContactUpdatesMaster";
import DocumentAddressSettingsMaster from "./Modules/RSM/Pages/Master/DocumentAddressSettings/DocumentAddressSettingsMaster";
import Industry from "./Modules/RSM/Pages/Master/Industry/Industry";
import ContactPersonMaster from "./Modules/RSM/Pages/Master/Contact/ContactPersonMaster";
import CustomerStatus from "./Modules/RSM/Pages/Master/CustomerStatus/CustomerStatus";
import CustomerSource from "./Modules/RSM/Pages/Master/CustomerSource/CustomerSource";
import CustomerArea from "./Modules/RSM/Pages/Master/CustomerArea/CustomerArea";
import AddressType from "./Modules/RSM/Pages/Master/AddressType/AddressType";
import CustomerMaster from "./Modules/RSM/Pages/Customer/CustomerMaster";
import SalesActivities from "./Modules/RSM/Pages/SalesActivities/SalesActivities";
import TaskAssignmentPage from "./Modules/RSM/Pages/TaskAssignment/TaskAssignmentPage";
import MySupportTicketsPage from "./Modules/HelpDesk/Pages/MySupportTicketsPage";
import { CallsMaster } from "./Modules/RSM/Pages/Sales/Calls/CallsMaster";
import { MeetingsMaster } from "./Modules/RSM/Pages/Sales/Meetings/MeetingsMaster";
import SalesAttachmentsMaster from "./Modules/RSM/Pages/Master/SalesAttachments/SalesAttachmentsMaster";
import ActivityOutcomes from "./Modules/RSM/Pages/Sales/Masters/ActivityOutcomes/ActivityOutcomes";
import LocationMaster from "./Modules/RSM/Pages/LocationMasters/LocationMaster";
import NotFoundPage from "./Modules/HRMS/Pages/Error/NotFoundPage";
import ResetPassword from "./Modules/HRMS/Pages/Auth/ResetPassword";
import ForgotPassword from "./Modules/HRMS/Pages/Auth/ForgotPassword";
import ErrorPage from "./Modules/HRMS/Pages/Error/ErrorPage";

import Dashboard from "./Modules/HRMS/Pages/Dashboard/Dashboard";
import RSMDashboard from "./Modules/RSM/Dashboard/RSMDashboard";
import VMSDashboard from "./Modules/VMS/Pages/Dashboard/VMSDashboard";
import Home from "./Modules/HRMS/Pages/Dashboard/Home";
import quotationRoutes from "./Modules/Quotation/routes/quotationRoutes";
import PublicQuotationResponsePage from "./Modules/Quotation/pages/PublicQuotationResponsePage";
import EnquiryMaster from "./Modules/RSM/Pages/Master/EnquiryMaster/EnquiryMaster";
import EnquiriesList from "./Modules/RSM/Pages/Enquiry/EnquiryMaster";
import AuditLogPage from "./Modules/RSM/Pages/AuditLog/AuditLogPage";

const router = createBrowserRouter([
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPassword />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/reset-password",
    element: <ResetPassword />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/quotation-response/:publicResponseId",
    element: <PublicQuotationResponsePage />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <HomeHub />
      </ProtectedRoute>
    ),
  },
  {
    path: "/dashboard",
    element: (
      <ProtectedRoute>
        <Dashboard />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "",
        element: <Home />,
      },
    ],
  },
  {
    path: "/hrms",
    element: (
      <ProtectedRoute>
        <Dashboard />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "",
        element: <Home />,
      },
      {
        path: "employees",
        element: <EmployeeMaster />,
      },
      {
        path: "employee",
        element: <EmployeeMaster />,
      },
      {
        path: "master/employee",
        element: <EmployeeMaster />,
      },
      {
        path: "master/employees",
        element: <EmployeeMaster />,
      },
      {
        path: "locations",
        element: <MultiLocation />,
      },
      {
        path: "masters",
        element: <BasicMasters />,
      },
      {
        path: "basimasters",
        element: <BasicMasters />,
      },
      {
        path: "basicmasters",
        element: <BasicMasters />,
      },
      {
        path: "masters/departments",
        element: <Departments />,
      },
      {
        path: "masters/designations",
        element: <Designation />,
      },
      {
        path: "masters/roles",
        element: <Role />,
      },
      {
        path: "masters/leave-types",
        element: (
          <PermissionProtectedRoute formName="LeaveType">
            <LeaveTypeMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/onboarding-checklist",
        element: (
          <PermissionProtectedRoute formName="OnboardingChecklistMaster">
            <OnboardingChecklistMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/assets",
        element: (
          <PermissionProtectedRoute formName="AssetMaster">
            <AssetMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/expense-types",
        element: (
          <PermissionProtectedRoute formName="ExpenseType">
            <ExpenseTypeMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
  path: "expense-claims",
  element: <ExpenseClaimPage />,
},
{
  path: "expense-claims/add",
  element: <AddEditExpenseClaim />,
},
{
  path: "expense-claims/edit/:id",
  element: <AddEditExpenseClaim />,
},
{
  path: "expense-claims/view/:id",
  element: <ViewExpenseClaim />,
},

{
  path: "admin/expense-claims",
  element: <AdminExpenseClaimPage />,
},
      {
        path: "masters/salary-components",
        element: (
          <PermissionProtectedRoute formName="SalaryComponent">
            <SalaryComponentMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/statutory",
        element: (
          <PermissionProtectedRoute formName="StatutorySetting">
            <StatutoryMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/professional-tax",
        element: (
          <PermissionProtectedRoute formName="ProfessionalTaxSlab">
            <ProfessionalTaxMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/income-tax-slabs",
        element: (
          <PermissionProtectedRoute formName="IncomeTaxSlab">
            <IncomeTaxSlabMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/loan-master",
        element: (
          <PermissionProtectedRoute formName="LoanMaster">
            <LoanMasterPage />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/holidays",
        element: (
          <PermissionProtectedRoute formName="HolidayMaster">
            <HolidayMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/week-offs",
        element: <WeekOffMaster />,
      },
      {
        path: "masters/salary-settings",
        element: (
          <PermissionProtectedRoute formName="SalarySettingPercentage">
            <SalarySettingMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/employee-statutory",
        element: (
          <PermissionProtectedRoute formName="EmployeeStatutory">
            <EmployeeStatutoryMaster />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/leave-allocation",
        element: (
          <PermissionProtectedRoute formName="LeaveAllocation">
            <LeaveAllocationPage />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "leave-requests",
        element: <LeaveRequestPage />,
      },
      {
        path: "advances",
        element: <Advances />,
      },
      {
        path: "advances/:id",
        element: <AdvanceDetailsPage />,
      },
      {
        path: "onboarding",
        element: <OnboardingPage />,
      },
      {
        path: "onboarding/email-history",
        element: <OnboardingEmailHistoryPage />,
      },
      {
        path: "my-onboarding",
        element: <MyOnboardingPage />,
      },
      {
        path: "attendance",
        element: <AttendancePage />,
      },
      {
        path: "outdoor-duty",
        element: <OutdoorDutyPage />,
      },
      {
        path: "masters/salary-management",
        element: <SalaryManagementMaster />,
      },
      {
        path: "salary-structure",
        element: <SalaryStructurePage />,
      },
      {
        path: "payroll-dashboard",
        element: <PayrollDashboard />,
      },
      {
        path: "payslips",
        element: <PayslipsPage />,
      },
      {
        path: "outdoor",
        element: <OutdoorDutyPage />,
      },
      {
        path: "calendar",
        element: <CalendarPage />,
      },
      {
        path: "company-profile",
        element: <CompanyProfilePage />,
      },
      {
        path: "employee-assets/active",
        element: (
          <PermissionProtectedRoute formName="EmployeeAsset">
            <ActiveAllocationPage />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "employee-assets/history",
        element: (
          <PermissionProtectedRoute formName="EmployeeAsset">
            <AllocationHistoryPage />
          </PermissionProtectedRoute>
        ),
      },
      {
        path: "masters/access-control",
        element: <AccessControlManagement />,
      },
      {
        path: "access-control",
        element: <AccessControlManagement />,
      },
      {
        path: "audit-log",
        element: (
          <ProtectedRoute adminOnly>
            <AuditLogPage />
          </ProtectedRoute>
        ),
      },
      {
  path: "masters/exit-checklist",
  element: (
    <PermissionProtectedRoute formName="ExitChecklistMaster">
      <ChecklistPage />
    </PermissionProtectedRoute>
  ),
},
    ],
  },
  {
    path: "/audit-log",
    element: (
      <ProtectedRoute adminOnly>
        <Dashboard />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "",
        element: (
          <ProtectedRoute adminOnly>
            <AuditLogPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: "/rsm",
    element: (
      <ProtectedRoute>
        <Dashboard />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "",
        element: <RSMDashboard />,
      },
      ...quotationRoutes,
      {
        path: "customers",
        element: <CustomerMaster />,
      },
      {
        path: "company-profile",
        element: <CompanyProfilePage />,
      },
      {
        path: "customer",
        element: <CustomerMaster />,
      },
      {
        path: "enquiries",
        element: <EnquiriesList />,
      },
      {
        path: "sales/customers",
        element: <CustomerMaster />,
      },
      {
        path: "sales/customer",
        element: <CustomerMaster />,
      },
      {
        path: "sales-activities",
        element: <SalesActivities />,
      },
      {
        path: "task-assignment",
        element: <TaskAssignmentPage />,
      },
      {
        path: "audit-log",
        element: (
          <ProtectedRoute adminOnly>
            <AuditLogPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "auditlog",
        element: (
          <ProtectedRoute adminOnly>
            <AuditLogPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "sales/activities",
        element: <SalesActivities />,
      },
      {
        path: "sales/calls",
        element: <CallsMaster />,
      },
      {
        path: "sales/meetings",
        element: <MeetingsMaster />,
      },
      {
        path: "sales/follow-ups",
        element: <SalesActivities defaultTab="followups" />,
      },
      {
        path: "sales/tasks",
        element: <TaskAssignmentPage />,
      },
      {
        path: "support-tickets",
        element: <MySupportTicketsPage />,
      },
      {
        path: "help-desk",
        element: <MySupportTicketsPage />,
      },
      {
        path: "sales/attachments",
        element: <SalesAttachmentsMaster />,
      },
      {
        path: "sales/follow-up-intervals",
        element: <FollowUpContactUpdatesMaster initialTab="follow-up" />,
      },
      {
        path: "sales/document-types",
        element: <DocumentAddressSettingsMaster initialTab="document-type" />,
      },
      {
        path: "sales/activity-outcomes",
        element: <ActivityOutcomes />,
      },
      {
        path: "sales/outcomes",
        element: <ActivityOutcomes />,
      },
      {
        path: "master/enquiry-master",
        element: <EnquiryMaster />,
      },
      // Enquiry Master Tabs direct / alias routes
      {
        path: "master/place-of-supply",
        element: <EnquiryMaster initialTab="place-of-supply" />,
      },
      {
        path: "place-of-supply",
        element: <EnquiryMaster initialTab="place-of-supply" />,
      },
      {
        path: "master/sales-manager",
        element: <EnquiryMaster initialTab="sales-manager" />,
      },
      {
        path: "sales-manager",
        element: <EnquiryMaster initialTab="sales-manager" />,
      },
      {
        path: "master/sales-territory",
        element: <EnquiryMaster initialTab="territory" />,
      },
      {
        path: "sales-territory",
        element: <EnquiryMaster initialTab="territory" />,
      },
      {
        path: "master/lost-reason",
        element: <EnquiryMaster initialTab="lost-reason" />,
      },
      {
        path: "lost-reason",
        element: <EnquiryMaster initialTab="lost-reason" />,
      },
      // Consolidated Master Routes
      {
        path: "master/customer-classification",
        element: <CustomerClassificationMaster />,
      },
      {
        path: "customer-classification",
        element: <CustomerClassificationMaster />,
      },
      {
        path: "master/sales-team",
        element: <RoleMaster />,
      },
      {
        path: "sales-team",
        element: <RoleMaster />,
      },
      {
        path: "master/sales-assignment",
        element: <CustomerMaster initialTab="assignment" />,
      },
      {
        path: "sales-assignment",
        element: <CustomerMaster initialTab="assignment" />,
      },
      {
        path: "hierarchy-management",
        element: <CustomerMaster initialTab="assignment" />,
      },
      {
        path: "master/follow-up-contact-updates",
        element: <FollowUpContactUpdatesMaster />,
      },
      {
        path: "follow-up-contact-updates",
        element: <FollowUpContactUpdatesMaster />,
      },
      {
        path: "master/document-address-settings",
        element: <DocumentAddressSettingsMaster />,
      },
      {
        path: "document-address-settings",
        element: <DocumentAddressSettingsMaster />,
      },

      // Sub-master / tab / category direct routes
      {
        path: "master/follow-up-intervals",
        element: <FollowUpContactUpdatesMaster initialTab="follow-up" />,
      },
      {
        path: "master/follow-up",
        element: <FollowUpContactUpdatesMaster initialTab="follow-up" />,
      },
      {
        path: "master/document-types",
        element: <DocumentAddressSettingsMaster initialTab="document-type" />,
      },
      {
        path: "master/document-type",
        element: <DocumentAddressSettingsMaster initialTab="document-type" />,
      },
      {
        path: "master/activity-outcomes",
        element: <ActivityOutcomes />,
      },
      {
        path: "master/activity-type",
        element: <FollowUpContactUpdatesMaster initialTab="activity-type" />,
      },
      {
        path: "master/priority",
        element: <FollowUpContactUpdatesMaster initialTab="priority" />,
      },
      {
        path: "master/priorities",
        element: <FollowUpContactUpdatesMaster initialTab="priority" />,
      },
      {
        path: "priority",
        element: <FollowUpContactUpdatesMaster initialTab="priority" />,
      },
      {
        path: "master/outcomes",
        element: <ActivityOutcomes />,
      },
      {
        path: "master/sales-attachments",
        element: <SalesAttachmentsMaster />,
      },
      {
        path: "master/attachments",
        element: <SalesAttachmentsMaster />,
      },
      {
        path: "payment-term",
        element: <PaymentTerm />,
      },
      {
        path: "recruitment/payment-term",
        element: <PaymentTerm />,
      },
      {
        path: "industry",
        element: <CustomerClassificationMaster initialTab="industry" />,
      },
      {
        path: "recruitment/industry",
        element: <Industry />,
      },
      {
        path: "customer-status",
        element: <CustomerClassificationMaster initialTab="status" />,
      },
      {
        path: "recruitment/customer-status",
        element: <CustomerStatus />,
      },
      {
        path: "customer-source",
        element: <CustomerClassificationMaster initialTab="source" />,
      },
      {
        path: "recruitment/customer-source",
        element: <CustomerSource />,
      },
      {
        path: "customer-area",
        element: <CustomerClassificationMaster initialTab="area" />,
      },
      {
        path: "recruitment/customer-area",
        element: <CustomerArea />,
      },
      {
        path: "address-type",
        element: <DocumentAddressSettingsMaster initialTab="address-type" />,
      },
      {
        path: "recruitment/address-type",
        element: <AddressType />,
      },
      {
        path: "bde-users",
        element: <RoleMaster />,
      },
      {
        path: "bde-user",
        element: <RoleMaster />,
      },
      {
        path: "de-user",
        element: <RoleMaster />,
      },
      {
        path: "deUser",
        element: <RoleMaster />,
      },
      {
        path: "recruitment/bde-users",
        element: <RoleMaster />,
      },
      {
        path: "recruitment/bde-user",
        element: <RoleMaster />,
      },
      {
        path: "contact-person",
        element: <ContactPersonMaster />,
      },
      {
        path: "contacts",
        element: <ContactPersonMaster />,
      },
      {
        path: "master/contact-person",
        element: <ContactPersonMaster />,
      },
      {
        path: "master/contacts",
        element: <ContactPersonMaster />,
      },
      {
        path: "sales-user-manager",
        element: <RoleMaster />,
      },
      {
        path: "sales-user-managers",
        element: <RoleMaster />,
      },
      {
        path: "salesusermanager",
        element: <RoleMaster />,
      },
      {
        path: "recruitment/sales-user-manager",
        element: <RoleMaster />,
      },
      {
        path: "recruitment/sales-user-managers",
        element: <RoleMaster />,
      },
      {
        path: "master/payment-term",
        element: <PaymentTerm />,
      },
      {
        path: "master/industry",
        element: <CustomerClassificationMaster initialTab="industry" />,
      },
      {
        path: "master/customer-status",
        element: <CustomerClassificationMaster initialTab="status" />,
      },
      {
        path: "master/customer-source",
        element: <CustomerClassificationMaster initialTab="source" />,
      },
      {
        path: "master/customer-area",
        element: <CustomerClassificationMaster initialTab="area" />,
      },
      {
        path: "master/address-type",
        element: <DocumentAddressSettingsMaster initialTab="address-type" />,
      },
      {
        path: "master/country",
        element: <LocationMaster kind="country" />,
      },
      {
        path: "master/state",
        element: <LocationMaster kind="state" />,
      },
      {
        path: "master/city",
        element: <LocationMaster kind="city" />,
      },
      {
        path: "master/bde-users",
        element: <RoleMaster />,
      },
      {
        path: "master/bde-user",
        element: <RoleMaster />,
      },
      {
        path: "master/sales-user-manager",
        element: <RoleMaster />,
      },
      {
        path: "master/sales-user-managers",
        element: <RoleMaster />,
      },
      {
        path: "master/customer",
        element: <CustomerMaster />,
      },
      {
        path: "master/customers",
        element: <CustomerMaster />,
      },
      {
        path: "sales-coordinator",
        element: <RoleMaster />,
      },
      {
        path: "sales-coordinators",
        element: <RoleMaster />,
      },
      {
        path: "master/sales-coordinator",
        element: <RoleMaster />,
      },
      {
        path: "master/sales-coordinators",
        element: <RoleMaster />,
      },
      {
        path: "role",
        element: <RoleMaster />,
      },
      {
        path: "roles",
        element: <RoleMaster />,
      },
      {
        path: "master/role",
        element: <RoleMaster />,
      },
      {
        path: "master/roles",
        element: <RoleMaster />,
      },
    ],
  },
  {
    path: "/vms",
    element: (
      <ProtectedRoute>
        <Dashboard />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "",
        element: <VMSDashboard />,
      },
    ],
  },

  {
    element: (
      <ProtectedRoute>
        <Dashboard />
      </ProtectedRoute>
    ),
    children: [
      // Consolidated Masters (Root paths)
      { path: "/customer-classification", element: <CustomerClassificationMaster /> },
      { path: "/master/customer-classification", element: <CustomerClassificationMaster /> },
      { path: "/sales-team", element: <RoleMaster /> },
      { path: "/master/sales-team", element: <RoleMaster /> },
      { path: "/follow-up-contact-updates", element: <FollowUpContactUpdatesMaster /> },
      { path: "/master/follow-up-contact-updates", element: <FollowUpContactUpdatesMaster /> },
      { path: "/document-address-settings", element: <DocumentAddressSettingsMaster /> },
      { path: "/master/document-address-settings", element: <DocumentAddressSettingsMaster /> },

      // Legacy and Category mappings
      { path: "/bde-users", element: <RoleMaster /> },
      { path: "/bde-user", element: <RoleMaster /> },
      { path: "/de-user", element: <RoleMaster /> },
      { path: "/deUser", element: <RoleMaster /> },
      { path: "/recruitment/bde-users", element: <RoleMaster /> },
      { path: "/recruitment/bde-user", element: <RoleMaster /> },
      { path: "/sales-user-manager", element: <RoleMaster /> },
      { path: "/sales-user-managers", element: <RoleMaster /> },
      { path: "/salesusermanager", element: <RoleMaster /> },
      { path: "/recruitment/sales-user-manager", element: <RoleMaster /> },
      { path: "/payment-term", element: <PaymentTerm /> },
      { path: "/priority", element: <FollowUpContactUpdatesMaster initialTab="priority" /> },
      { path: "/priorities", element: <FollowUpContactUpdatesMaster initialTab="priority" /> },
      { path: "/master/priority", element: <FollowUpContactUpdatesMaster initialTab="priority" /> },
      { path: "/master/priorities", element: <FollowUpContactUpdatesMaster initialTab="priority" /> },
      { path: "/industry", element: <CustomerClassificationMaster initialTab="industry" /> },
      { path: "/customer-status", element: <CustomerClassificationMaster initialTab="status" /> },
      { path: "/customer-source", element: <CustomerClassificationMaster initialTab="source" /> },
      { path: "/customer-area", element: <CustomerClassificationMaster initialTab="area" /> },
      { path: "/address-type", element: <DocumentAddressSettingsMaster initialTab="address-type" /> },
      { path: "/sales-coordinator", element: <RoleMaster /> },
      { path: "/sales-coordinators", element: <RoleMaster /> },
      { path: "/master/sales-coordinator", element: <RoleMaster /> },
      { path: "/master/sales-coordinators", element: <RoleMaster /> },
      { path: "/customers", element: <CustomerMaster /> },
      { path: "/sales-activities", element: <SalesActivities defaultTab="all" key="all-sales-activities-root" /> },
      { path: "/task-assignment", element: <TaskAssignmentPage key="task-assignment-root" /> },
      { path: "/support-tickets", element: <MySupportTicketsPage key="support-tickets-root" /> },
      { path: "/help-desk", element: <MySupportTicketsPage key="help-desk-root" /> },
      { path: "/all-sales-activities", element: <SalesActivities defaultTab="all" key="all-sales-activities-alt" /> },
      { path: "/customer", element: <CustomerMaster /> },
      { path: "/rsm/customers", element: <CustomerMaster /> },
      { path: "/rsm/customer", element: <CustomerMaster /> },
      { path: "/rsm/sales/customers", element: <CustomerMaster /> },
      { path: "/sales-assignment", element: <CustomerMaster initialTab="assignment" /> },
      { path: "/master/sales-assignment", element: <CustomerMaster initialTab="assignment" /> },
      { path: "/hierarchy-management", element: <CustomerMaster initialTab="assignment" /> },
      { path: "/employees", element: <EmployeeMaster /> },
      { path: "/employee", element: <EmployeeMaster /> },
      { path: "/master/employee", element: <EmployeeMaster /> },
      { path: "/master/employees", element: <EmployeeMaster /> },
      
  
    ],
  },

  {
    path: "*",
    element: <NotFoundPage />,
  },
],
{
  basename: "/frontend",
}
);

const App: React.FC = () => {
  return <RouterProvider router={router} />;
};

export default App;

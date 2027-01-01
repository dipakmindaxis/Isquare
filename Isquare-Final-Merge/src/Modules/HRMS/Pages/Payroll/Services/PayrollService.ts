import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface PayrollComponentLine {
  name: string;
  type: "Earning" | "Deduction" | string;
  source: "SalaryStructure" | "Statutory" | "Advance" | "Canteen" | string;
  amount: number;
  fullAmount: number | null;
}

export interface EmployeePayrollRow {
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  email: string;
  departmentName: string;
  designationName: string;
  totalDaysInMonth: number;
  payableDays: number;
  presentDays: number;
  paidLeaveDays: number;
  holidayWeekOffDays: number;
  outdoorDutyDays: number;
  lopDays: number;
  grossSalary: number;
  totalEarnings: number;
  totalDeductions: number;
  netSalary: number;
  pfDeduction: number;
  ptDeduction: number;
  lwfDeduction: number;
  advanceDeduction: number;
  canteenDeduction: number;
  status: string;
  components: PayrollComponentLine[];
}

export interface PayrollOverview {
  month: number;
  year: number;
  totalEmployees: number;
  processedCount: number;
  pendingCount: number;
  totalGrossSalary: number;
  totalEarnings: number;
  totalDeductions: number;
  totalNetSalary: number;
  isVerified: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  isProcessed: boolean;
  processedBy: string | null;
  processedAt: string | null;
  employees: EmployeePayrollRow[];
}

export interface AttendanceIssueItem {
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  issue: string;
}

export interface PendingLeaveReviewItem {
  leaveRequestId: number;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  leaveTypeName: string;
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
}

export interface PayrollVerificationSummary {
  month: number;
  year: number;
  isVerified: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  remarks: string | null;
  attendanceIssuesCount: number;
  attendanceReady: boolean;
  pendingLeaveCount: number;
  leaveReady: boolean;
  pendingOutdoorDutyCount: number;
  attendanceIssues: AttendanceIssueItem[];
  pendingLeaves: PendingLeaveReviewItem[];
  lwfWarnings: string[];
  blockers: string[];
}

export interface PayrollRunHistoryItem {
  id: number;
  month: number;
  year: number;
  isVerified: boolean;
  isProcessed: boolean;
  totalEmployees: number;
  totalGrossSalary: number;
  totalNetSalary: number;
  processedBy: string | null;
  processedAt: string | null;
}

export const getPayrollOverview = async (
  month: number,
  year: number,
): Promise<PayrollOverview> => {
  const res = await apiClient.get<PayrollOverview>(API_ENDPOINTS.Payroll, {
    params: { month, year },
  });
  return res.data;
};

export const runPayroll = async (
  month: number,
  year: number,
): Promise<PayrollOverview> => {
  const res = await apiClient.post<PayrollOverview>(API_ENDPOINTS.Payroll, {
    month,
    year,
  });
  return res.data;
};

export const getPayrollHistory = async (): Promise<
  PayrollRunHistoryItem[]
> => {
  const res = await apiClient.get<PayrollRunHistoryItem[]>(
    `${API_ENDPOINTS.Payroll}/history`,
  );
  return Array.isArray(res.data) ? res.data : [];
};

export const exportPayrollExcel = async (
  month: number,
  year: number,
): Promise<{ blob: Blob; fileName: string }> => {
  const res = await apiClient.get<Blob>(`${API_ENDPOINTS.Payroll}/export`, {
    params: { month, year },
    responseType: "blob",
  });
  const disposition = String(res.headers["content-disposition"] || "");
  const match = disposition.match(/filename\*?=([^;]+)/i);
  let fileName = `Payroll_Processing_Report_${month}_${year}.xlsx`;
  if (match && match[1]) {
    fileName = match[1].replace(/UTF-8''/i, "").replace(/["']/g, "").trim();
  }
  return { blob: res.data, fileName };
};

export const getPayrollVerification = async (
  month: number,
  year: number,
): Promise<PayrollVerificationSummary> => {
  const res = await apiClient.get<PayrollVerificationSummary>(
    `${API_ENDPOINTS.Payroll}/verification`,
    { params: { month, year } },
  );
  return res.data;
};

export const completePayrollVerification = async (
  month: number,
  year: number,
  remarks: string | null,
): Promise<PayrollVerificationSummary> => {
  const res = await apiClient.post<PayrollVerificationSummary>(
    `${API_ENDPOINTS.Payroll}/verification/complete`,
    { month, year, remarks },
  );
  return res.data;
};

export const approveVerificationLeave = async (
  leaveRequestId: number,
): Promise<void> => {
  await apiClient.post(
    `${API_ENDPOINTS.Payroll}/verification/leave/${leaveRequestId}/approve`,
  );
};

export const rejectVerificationLeave = async (
  leaveRequestId: number,
): Promise<void> => {
  await apiClient.post(
    `${API_ENDPOINTS.Payroll}/verification/leave/${leaveRequestId}/reject`,
  );
};

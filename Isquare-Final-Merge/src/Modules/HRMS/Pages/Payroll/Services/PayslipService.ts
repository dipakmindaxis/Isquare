import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";
import type {
  PayrollComponentLine,
  PayrollRunHistoryItem,
} from "./PayrollService";

export interface PayslipSummary {
  month: number;
  year: number;
  isPayrollProcessed: boolean;
  totalProcessedEmployees: number;
  payslipsGenerated: number;
  emailsSent: number;
  downloads: number;
}

export interface PayslipListItem {
  payslipId: number;
  monthlySalaryRecordId: number;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  email: string;
  departmentName: string;
  designationName: string;
  month: number;
  year: number;
  payslipNumber: string;
  grossSalary: number;
  totalEarnings: number;
  totalDeductions: number;
  netSalary: number;
  payableDays: number;
  lopDays: number;
  generatedDate: string;
  emailSentCount: number;
  lastEmailSentAt: string | null;
  downloadCount: number;
  lastDownloadedAt: string | null;
}

export interface PayslipDetail extends PayslipListItem {
  companyName: string;
  companyAddress: string;
  companyPan: string;
  companyTan: string;
  panNumber: string | null;
  uanNumber: string | null;
  pfNumber: string | null;
  esiNumber: string | null;
  bankAccountNumber: string | null;
  bankName: string | null;
  workLocationName: string;
  dateOfJoining: string | null;
  totalDaysInMonth: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  paidLeaveDays: number;
  holidayWeekOffDays: number;
  outdoorDutyDays: number;
  otHours: string;
  totalFineHours: string;
  pfDeduction: number;
  ptDeduction: number;
  lwfDeduction: number;
  advanceDeduction: number;
  canteenDeduction: number;
  netPayInWords: string;
  earnings: PayrollComponentLine[];
  deductions: PayrollComponentLine[];
}

export const getAllPayrollRunsForPayslip = async (): Promise<
  PayrollRunHistoryItem[]
> => {
  const res = await apiClient.get<PayrollRunHistoryItem[]>(
    `${API_ENDPOINTS.Payslip}/all-runs`,
  );
  return Array.isArray(res.data) ? res.data : [];
};

export const getPayslipSummary = async (
  month: number,
  year: number,
): Promise<PayslipSummary> => {
  const res = await apiClient.get<PayslipSummary>(
    `${API_ENDPOINTS.Payslip}/summary`,
    { params: { month, year } },
  );
  return res.data;
};

export const getPayslipsForRun = async (
  month: number,
  year: number,
): Promise<PayslipListItem[]> => {
  const res = await apiClient.get<PayslipListItem[]>(
    `${API_ENDPOINTS.Payslip}/run`,
    { params: { month, year } },
  );
  return Array.isArray(res.data) ? res.data : [];
};

export const generateAllPayslips = async (
  month: number,
  year: number,
): Promise<{ generatedCount: number; message: string }> => {
  const res = await apiClient.post<{ generatedCount: number; message: string }>(
    `${API_ENDPOINTS.Payslip}/generate-all`,
    { month, year },
  );
  return res.data;
};

export const getPayslipDetails = async (
  id: number,
): Promise<PayslipDetail> => {
  const res = await apiClient.get<PayslipDetail>(
    `${API_ENDPOINTS.Payslip}/details/${id}`,
  );
  return res.data;
};

export const getPayslipHistory = async (): Promise<PayslipListItem[]> => {
  const res = await apiClient.get<PayslipListItem[]>(
    `${API_ENDPOINTS.Payslip}/history`,
  );
  return Array.isArray(res.data) ? res.data : [];
};

export const markPayslipDownloaded = async (
  id: number,
): Promise<PayslipListItem> => {
  const res = await apiClient.post<PayslipListItem>(
    `${API_ENDPOINTS.Payslip}/mark-downloaded/${id}`,
  );
  return res.data;
};

export const sendPayslipEmail = async (payload: {
  payslipId: number;
  recipientEmail: string | null;
  subject: string | null;
  pdfBase64: string | null;
}): Promise<{ message: string }> => {
  const res = await apiClient.post<{ message: string }>(
    `${API_ENDPOINTS.Payslip}/send-email-with-attachment`,
    payload,
  );
  return res.data;
};

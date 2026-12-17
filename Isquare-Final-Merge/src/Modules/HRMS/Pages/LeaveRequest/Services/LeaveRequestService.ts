import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface LeaveRequestItem {
  id: number;
  employeeId: number;
  employeeName: string;
  leaveTypeName: string;
  fromDate: string;
  toDate: string;
  days: number;
  isHalfDay: boolean;
  halfDayPeriod: string | null;
  reason: string;
  status: string;
  appliedDate: string;
  approvedBy: string | null;
}

export interface LeaveBalanceItem {
  leaveTypeName: string;
  allocatedDays: number;
  availedDays: number;
  balanceDays: number;
}

export interface LeaveRequestCreatePayload {
  employeeID: number;
  leaveTypeID: number;
  fromDate: string;
  toDate: string;
  appliedDate: string;
  reason: string;
  days: number;
  isHalfDay: boolean;
  halfDayPeriod: string | null;
  isDeleted: boolean;
}

export interface LeaveActionResponse {
  success: boolean;
  message: string;
}

export const applyLeaveRequest = async (
  payload: LeaveRequestCreatePayload,
): Promise<LeaveActionResponse> => {
  const response = await apiClient.post<LeaveActionResponse>(
    API_ENDPOINTS.LeaveRequests,
    payload,
  );
  return response.data;
};

export const getMyLeaveRequests = async (): Promise<LeaveRequestItem[]> => {
  const response = await apiClient.get<LeaveRequestItem[]>(
    `${API_ENDPOINTS.LeaveRequests}/my`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getMyLeaveBalances = async (
  financialYear?: number,
): Promise<LeaveBalanceItem[]> => {
  const params = financialYear ? { financialYear } : undefined;
  const response = await apiClient.get<LeaveBalanceItem[]>(
    `${API_ENDPOINTS.LeaveRequests}/my-balances`,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getTeamPendingLeaveRequests = async (): Promise<
  LeaveRequestItem[]
> => {
  const response = await apiClient.get<LeaveRequestItem[]>(
    `${API_ENDPOINTS.LeaveRequests}/team-pending`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getTeamLeaveHistory = async (): Promise<LeaveRequestItem[]> => {
  const response = await apiClient.get<LeaveRequestItem[]>(
    `${API_ENDPOINTS.LeaveRequests}/team-history`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const approveTeamLeave = async (
  id: number,
): Promise<LeaveActionResponse> => {
  const response = await apiClient.put<LeaveActionResponse>(
    `${API_ENDPOINTS.LeaveRequests}/${id}/approve`,
  );
  return response.data;
};

export const rejectTeamLeave = async (
  id: number,
): Promise<LeaveActionResponse> => {
  const response = await apiClient.put<LeaveActionResponse>(
    `${API_ENDPOINTS.LeaveRequests}/${id}/reject`,
  );
  return response.data;
};

export const getAllPendingLeaveRequests = async (): Promise<
  LeaveRequestItem[]
> => {
  const response = await apiClient.get<LeaveRequestItem[]>(
    `${API_ENDPOINTS.LeaveRequests}/admin-hr/pending`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getAllLeaveHistory = async (): Promise<LeaveRequestItem[]> => {
  const response = await apiClient.get<LeaveRequestItem[]>(
    `${API_ENDPOINTS.LeaveRequests}/admin-hr/history`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const adminApproveLeave = async (
  id: number,
): Promise<LeaveActionResponse> => {
  const response = await apiClient.put<LeaveActionResponse>(
    `${API_ENDPOINTS.LeaveRequests}/${id}/admin-approve`,
  );
  return response.data;
};

export const adminRejectLeave = async (
  id: number,
): Promise<LeaveActionResponse> => {
  const response = await apiClient.put<LeaveActionResponse>(
    `${API_ENDPOINTS.LeaveRequests}/${id}/admin-reject`,
  );
  return response.data;
};

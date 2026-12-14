import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface LeaveAllocationItem {
  assignLeaveTypeID: number;
  employeeID: number;
  employeeName: string;
  leaveTypeName: string;
  allocatedDays: number;
  financialYear: number;
  isDeleted: boolean;
}

export interface LeaveAllocationPayload {
  leaveTypeID: number;
  allocatedDays: number;
  financialYear: number;
  employeeID: number | null;
}

export interface LeaveAllocationResponse {
  message: string;
}

export const getLeaveAllocations = async (
  financialYear: number,
  leaveTypeId: number | null = null,
): Promise<LeaveAllocationItem[]> => {
  const params: Record<string, number> = { financialYear };
  if (leaveTypeId !== null) {
    params.leaveTypeId = leaveTypeId;
  }
  const response = await apiClient.get<LeaveAllocationItem[]>(
    API_ENDPOINTS.LeaveAllocations,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const allocateLeaveToSingleEmployee = async (
  payload: LeaveAllocationPayload,
): Promise<LeaveAllocationResponse> => {
  const response = await apiClient.post<LeaveAllocationResponse>(
    API_ENDPOINTS.LeaveAllocations,
    payload,
  );
  return response.data;
};

export const allocateLeaveToAllEmployees = async (
  payload: LeaveAllocationPayload,
): Promise<LeaveAllocationResponse> => {
  const response = await apiClient.post<LeaveAllocationResponse>(
    `${API_ENDPOINTS.LeaveAllocations}/allocate-all`,
    payload,
  );
  return response.data;
};

export const updateLeaveAllocation = async (
  id: number,
  payload: LeaveAllocationPayload,
): Promise<LeaveAllocationResponse> => {
  const response = await apiClient.put<LeaveAllocationResponse>(
    `${API_ENDPOINTS.LeaveAllocations}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteLeaveAllocation = async (
  id: number,
): Promise<LeaveAllocationResponse> => {
  const response = await apiClient.delete<LeaveAllocationResponse>(
    `${API_ENDPOINTS.LeaveAllocations}/${id}`,
  );
  return response.data;
};

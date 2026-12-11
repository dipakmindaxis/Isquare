import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface LeaveType {
  id: number;
  leaveTypeName: string;
  isDeleted: boolean;
}

export interface LeaveTypePayload {
  leaveTypeName: string;
}

export const getAllLeaveTypes = async (): Promise<LeaveType[]> => {
  const response = await apiClient.get<LeaveType[]>(API_ENDPOINTS.LeaveTypes);
  return Array.isArray(response.data) ? response.data : [];
};

export const getLeaveTypeById = async (id: number): Promise<LeaveType> => {
  const response = await apiClient.get<LeaveType>(`${API_ENDPOINTS.LeaveTypes}/${id}`);
  return response.data;
};

export const createLeaveType = async (payload: LeaveTypePayload): Promise<LeaveType> => {
  const response = await apiClient.post<LeaveType>(API_ENDPOINTS.LeaveTypes, payload);
  return response.data;
};

export const updateLeaveType = async (id: number, payload: LeaveTypePayload): Promise<void> => {
  await apiClient.put(`${API_ENDPOINTS.LeaveTypes}/${id}`, payload);
};

export const deleteLeaveType = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.LeaveTypes}/${id}`);
};

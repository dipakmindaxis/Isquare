import axios from "axios";
import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export type OutdoorDutyStatus = "Pending" | "Approved" | "Rejected";

export interface OutdoorDutyItem {
  id: number;
  employeeID: number;
  employeeName: string;
  employeeCode: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  description: string;
  appliedDate: string;
  status: OutdoorDutyStatus | string;
  approverID: number | null;
  approverName: string | null;
  approvalDate: string | null;
  managerRemarks: string | null;
}

export interface CreateOutdoorDutyPayload {
  fromDate: string;
  toDate: string;
  description: string;
}

export interface UpdateOutdoorDutyStatusPayload {
  status: "Approved" | "Rejected";
  managerRemarks: string | null;
}

export const extractOutdoorDutyError = (
  err: Error | object | string | null,
  fallback: string,
): string => {
  if (axios.isAxiosError<{ message?: string; title?: string }>(err)) {
    const status = err.response?.status;
    if (status === 401) return "Session expired. Please log in again.";
    if (status === 403)
      return "You do not have permission to perform this action.";
    return (
      err.response?.data?.message ||
      err.response?.data?.title ||
      err.message ||
      fallback
    );
  }
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err.trim() !== "") return err;
  return fallback;
};

export const createOutdoorDuty = async (
  payload: CreateOutdoorDutyPayload,
): Promise<OutdoorDutyItem> => {
  const response = await apiClient.post<OutdoorDutyItem>(
    API_ENDPOINTS.OutdoorDuty,
    payload,
  );
  return response.data;
};

export const getMyOutdoorDuties = async (): Promise<OutdoorDutyItem[]> => {
  const response = await apiClient.get<OutdoorDutyItem[]>(
    `${API_ENDPOINTS.OutdoorDuty}/my-ods`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getPendingOutdoorDutyApprovals = async (): Promise<
  OutdoorDutyItem[]
> => {
  const response = await apiClient.get<OutdoorDutyItem[]>(
    `${API_ENDPOINTS.OutdoorDuty}/pending-approvals`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getOutdoorDutyHistory = async (): Promise<OutdoorDutyItem[]> => {
  const response = await apiClient.get<OutdoorDutyItem[]>(
    `${API_ENDPOINTS.OutdoorDuty}/history`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getOutdoorDutyById = async (
  id: number,
): Promise<OutdoorDutyItem | null> => {
  const response = await apiClient.get<OutdoorDutyItem>(
    `${API_ENDPOINTS.OutdoorDuty}/${id}`,
  );
  return response.data || null;
};

export const updateOutdoorDutyStatus = async (
  id: number,
  payload: UpdateOutdoorDutyStatusPayload,
): Promise<OutdoorDutyItem> => {
  const response = await apiClient.put<OutdoorDutyItem>(
    `${API_ENDPOINTS.OutdoorDuty}/${id}/status`,
    payload,
  );
  return response.data;
};

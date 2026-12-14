import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface SalarySettingItem {
  id: number;
  componentId: number;
  componentName: string;
  percentage: number;
  calculationBase: string;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  isDeleted: boolean;
}

export interface SalarySettingPayload {
  componentId: number;
  percentage: number;
  calculationBase: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
}

export const getAllSalarySettings = async (): Promise<SalarySettingItem[]> => {
  const response = await apiClient.get<SalarySettingItem[]>(
    API_ENDPOINTS.SalarySettingPercentage,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getSalarySettingById = async (
  id: number,
): Promise<SalarySettingItem> => {
  const response = await apiClient.get<SalarySettingItem>(
    `${API_ENDPOINTS.SalarySettingPercentage}/${id}`,
  );
  return response.data;
};

export const createSalarySetting = async (
  payload: SalarySettingPayload,
): Promise<SalarySettingItem> => {
  const response = await apiClient.post<SalarySettingItem>(
    API_ENDPOINTS.SalarySettingPercentage,
    payload,
  );
  return response.data;
};

export const updateSalarySetting = async (
  id: number,
  payload: SalarySettingPayload,
): Promise<SalarySettingItem> => {
  const response = await apiClient.put<SalarySettingItem>(
    `${API_ENDPOINTS.SalarySettingPercentage}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteSalarySetting = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.SalarySettingPercentage}/${id}`);
};

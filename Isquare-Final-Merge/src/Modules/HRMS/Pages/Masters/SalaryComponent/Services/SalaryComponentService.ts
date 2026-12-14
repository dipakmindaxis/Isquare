import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface SalaryComponentItem {
  id: number;
  componentName: string;
  componentType: string;
  isTaxable: boolean;
}

export interface SalaryComponentPayload {
  componentName: string;
  componentType: string;
  isTaxable: boolean;
}

export const COMPONENT_TYPE_OPTIONS = ["Earning", "Deduction"] as const;

export const getAllSalaryComponents = async (): Promise<SalaryComponentItem[]> => {
  const response = await apiClient.get<SalaryComponentItem[]>(
    API_ENDPOINTS.SalaryComponents,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getSalaryComponentById = async (
  id: number,
): Promise<SalaryComponentItem> => {
  const response = await apiClient.get<SalaryComponentItem>(
    `${API_ENDPOINTS.SalaryComponents}/${id}`,
  );
  return response.data;
};

export const createSalaryComponent = async (
  payload: SalaryComponentPayload,
): Promise<SalaryComponentItem> => {
  const response = await apiClient.post<SalaryComponentItem>(
    API_ENDPOINTS.SalaryComponents,
    payload,
  );
  return response.data;
};

export const updateSalaryComponent = async (
  id: number,
  payload: SalaryComponentPayload,
): Promise<void> => {
  await apiClient.put(`${API_ENDPOINTS.SalaryComponents}/${id}`, payload);
};

export const deleteSalaryComponent = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.SalaryComponents}/${id}`);
};

import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface LabourWelfareFundItem {
  id: number;
  stateId: number | null;
  stateName: string;
  employeeContribution: number;
  employerContribution: number;
  deductionFrequency: string;
  deductionMonth: string | null;
  isActive: boolean;
}

export interface LabourWelfareFundPayload {
  stateId: number | null;
  employeeContribution: number;
  employerContribution: number;
  deductionFrequency: string;
  deductionMonth: string | null;
  isActive: boolean;
}

export const getAllLabourWelfareFunds = async (): Promise<
  LabourWelfareFundItem[]
> => {
  const response = await apiClient.get<LabourWelfareFundItem[]>(
    API_ENDPOINTS.LabourWelfareFund,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const createLabourWelfareFund = async (
  payload: LabourWelfareFundPayload,
): Promise<LabourWelfareFundItem> => {
  const response = await apiClient.post<LabourWelfareFundItem>(
    API_ENDPOINTS.LabourWelfareFund,
    payload,
  );
  return response.data;
};

export const updateLabourWelfareFund = async (
  id: number,
  payload: LabourWelfareFundPayload,
): Promise<LabourWelfareFundItem> => {
  const response = await apiClient.put<LabourWelfareFundItem>(
    `${API_ENDPOINTS.LabourWelfareFund}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteLabourWelfareFund = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.LabourWelfareFund}/${id}`);
};

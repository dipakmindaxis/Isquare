import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface LoanMasterItem {
  id: number;
  loanTypeName: string;
  description: string;
  isDeleted: boolean;
}

export interface LoanMasterCreatePayload {
  loanTypeName: string;
  description: string;
}

export interface LoanMasterUpdatePayload {
  loanTypeName: string;
  description: string;
  isDeleted: boolean;
}

export const getAllLoanTypes = async (): Promise<LoanMasterItem[]> => {
  const response = await apiClient.get<LoanMasterItem[]>(API_ENDPOINTS.LoanMaster);
  return Array.isArray(response.data) ? response.data : [];
};

export const getLoanTypeById = async (id: number): Promise<LoanMasterItem> => {
  const response = await apiClient.get<LoanMasterItem>(
    `${API_ENDPOINTS.LoanMaster}/${id}`,
  );
  return response.data;
};

export const createLoanType = async (
  payload: LoanMasterCreatePayload,
): Promise<LoanMasterItem> => {
  const response = await apiClient.post<LoanMasterItem>(
    API_ENDPOINTS.LoanMaster,
    payload,
  );
  return response.data;
};

export const updateLoanType = async (
  id: number,
  payload: LoanMasterUpdatePayload,
): Promise<LoanMasterItem> => {
  const response = await apiClient.put<LoanMasterItem>(
    `${API_ENDPOINTS.LoanMaster}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteLoanType = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.LoanMaster}/${id}`);
};

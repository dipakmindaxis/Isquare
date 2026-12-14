import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface ProfessionalTaxSlabItem {
  id: number;
  stateId: number;
  state: string;
  gender: string;
  minGrossSalary: number;
  maxGrossSalary: number | null;
  monthlyTaxAmount: number;
}

export interface ProfessionalTaxSlabPayload {
  id?: number;
  stateId: number;
  state?: string;
  gender: string;
  minGrossSalary: number;
  maxGrossSalary: number | null;
  monthlyTaxAmount: number;
}

export const GENDER_OPTIONS = ["All", "Male", "Female"] as const;

export const getAllProfessionalTaxSlabs = async (): Promise<
  ProfessionalTaxSlabItem[]
> => {
  const response = await apiClient.get<ProfessionalTaxSlabItem[]>(
    API_ENDPOINTS.ProfessionalTaxSlab,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getProfessionalTaxSlabById = async (
  id: number,
): Promise<ProfessionalTaxSlabItem> => {
  const response = await apiClient.get<ProfessionalTaxSlabItem>(
    `${API_ENDPOINTS.ProfessionalTaxSlab}/${id}`,
  );
  return response.data;
};

export const createProfessionalTaxSlab = async (
  payload: ProfessionalTaxSlabPayload,
): Promise<ProfessionalTaxSlabItem> => {
  const response = await apiClient.post<ProfessionalTaxSlabItem>(
    API_ENDPOINTS.ProfessionalTaxSlab,
    payload,
  );
  return response.data;
};

export const updateProfessionalTaxSlab = async (
  id: number,
  payload: ProfessionalTaxSlabPayload,
): Promise<void> => {
  await apiClient.put(`${API_ENDPOINTS.ProfessionalTaxSlab}/${id}`, {
    ...payload,
    id,
  });
};

export const deleteProfessionalTaxSlab = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.ProfessionalTaxSlab}/${id}`);
};

import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface OnboardingChecklistItem {
  id: number;
  checklistName: string;
  category: string;
  description: string | null;
  isMandatory: boolean;
  requiresDocument: boolean;
  isActive: boolean;
  createdDate: string;
  updatedDate: string | null;
}

export interface OnboardingChecklistPayload {
  checklistName: string;
  category: string;
  description: string | null;
  isMandatory: boolean;
  requiresDocument: boolean;
  isActive: boolean;
}

export const getAllOnboardingChecklists = async (
  activeOnly = false,
): Promise<OnboardingChecklistItem[]> => {
  const response = await apiClient.get<OnboardingChecklistItem[]>(
    API_ENDPOINTS.OnboardingChecklistMaster,
    { params: { activeOnly } },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getOnboardingChecklistById = async (
  id: number,
): Promise<OnboardingChecklistItem> => {
  const response = await apiClient.get<OnboardingChecklistItem>(
    `${API_ENDPOINTS.OnboardingChecklistMaster}/${id}`,
  );
  return response.data;
};

export const createOnboardingChecklist = async (
  payload: OnboardingChecklistPayload,
): Promise<OnboardingChecklistItem> => {
  const response = await apiClient.post<OnboardingChecklistItem>(
    API_ENDPOINTS.OnboardingChecklistMaster,
    payload,
  );
  return response.data;
};

export const updateOnboardingChecklist = async (
  id: number,
  payload: OnboardingChecklistPayload,
): Promise<OnboardingChecklistItem> => {
  const response = await apiClient.put<OnboardingChecklistItem>(
    `${API_ENDPOINTS.OnboardingChecklistMaster}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteOnboardingChecklist = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.OnboardingChecklistMaster}/${id}`);
};

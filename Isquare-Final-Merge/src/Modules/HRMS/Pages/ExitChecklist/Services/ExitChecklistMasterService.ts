import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface ExitChecklistMaster {
  id: number;
  checklistName: string;
  description?: string | null;
  isMandatory: boolean;
  isActive: boolean;
}

export interface CreateExitChecklistMaster {
  checklistName: string;
  description?: string | null;
  isMandatory: boolean;
  isActive: boolean;
}

// Get All Exit Checklists
export const getAllExitChecklists = async (): Promise<
  ExitChecklistMaster[]
> => {
  const response = await apiClient.get<ExitChecklistMaster[]>(
    API_ENDPOINTS.ExitChecklistMaster,
  );

  return Array.isArray(response.data) ? response.data : [];
};

// Get Exit Checklist By ID
export const getExitChecklistById = async (
  id: number,
): Promise<ExitChecklistMaster> => {
  const response = await apiClient.get<ExitChecklistMaster>(
    `${API_ENDPOINTS.ExitChecklistMaster}/${id}`,
  );

  return response.data;
};

// Create Exit Checklist
export const createExitChecklist = async (
  data: CreateExitChecklistMaster,
): Promise<ExitChecklistMaster> => {
  const response = await apiClient.post<ExitChecklistMaster>(
    API_ENDPOINTS.ExitChecklistMaster,
    data,
  );

  return response.data;
};

// Update Exit Checklist
export const updateExitChecklist = async (
  id: number,
  data: CreateExitChecklistMaster,
): Promise<ExitChecklistMaster> => {
  const response = await apiClient.put<ExitChecklistMaster>(
    `${API_ENDPOINTS.ExitChecklistMaster}/${id}`,
    data,
  );

  return response.data;
};

// Delete Exit Checklist
export const deleteExitChecklist = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.ExitChecklistMaster}/${id}`);
};
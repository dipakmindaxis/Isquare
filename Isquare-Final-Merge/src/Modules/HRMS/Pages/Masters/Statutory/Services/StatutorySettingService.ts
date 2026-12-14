import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface StatutorySettingItem {
  id: number;
  settingName: string;
  settingValue: string;
  effectiveDate: string;
  createdDate: string;
  updatedDate: string | null;
  rowVersion: string;
}

export interface CreateStatutorySettingPayload {
  settingName: string;
  settingValue: string;
  effectiveDate: string;
}

export interface UpdateStatutorySettingPayload {
  settingName: string;
  settingValue: string;
  effectiveDate: string;
  rowVersion: string | null;
}

export const getAllStatutorySettings = async (
  search?: string,
  effectiveAsOf?: string,
): Promise<StatutorySettingItem[]> => {
  const params: Record<string, string> = {};
  if (search && search.trim()) params.search = search.trim();
  if (effectiveAsOf && effectiveAsOf.trim()) {
    params.effectiveAsOf = effectiveAsOf.trim();
  }

  const response = await apiClient.get<StatutorySettingItem[]>(
    API_ENDPOINTS.StatutorySetting,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getStatutorySettingById = async (
  id: number,
): Promise<StatutorySettingItem> => {
  const response = await apiClient.get<StatutorySettingItem>(
    `${API_ENDPOINTS.StatutorySetting}/${id}`,
  );
  return response.data;
};

export const createStatutorySetting = async (
  payload: CreateStatutorySettingPayload,
): Promise<StatutorySettingItem> => {
  const response = await apiClient.post<StatutorySettingItem>(
    API_ENDPOINTS.StatutorySetting,
    payload,
  );
  return response.data;
};

export const updateStatutorySetting = async (
  id: number,
  payload: UpdateStatutorySettingPayload,
): Promise<StatutorySettingItem> => {
  const response = await apiClient.put<StatutorySettingItem>(
    `${API_ENDPOINTS.StatutorySetting}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteStatutorySetting = async (
  id: number,
  rowVersion?: string,
): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.StatutorySetting}/${id}`, {
    params: rowVersion ? { rowVersion } : {},
  });
};

import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface HolidayItem {
  id: number;
  date: string;
  description: string;
  year: number;
  isDeleted: boolean;
}

export interface HolidayPayload {
  id: number;
  date: string;
  description: string;
  year: number;
  isDeleted: boolean;
}

export const getHolidays = async (
  year: number | null = null,
): Promise<HolidayItem[]> => {
  const params: Record<string, number> = {};
  if (year !== null) {
    params.year = year;
  }
  const response = await apiClient.get<HolidayItem[]>(API_ENDPOINTS.Holiday, {
    params,
  });
  return Array.isArray(response.data) ? response.data : [];
};

export const getHolidayById = async (id: number): Promise<HolidayItem> => {
  const response = await apiClient.get<HolidayItem>(
    `${API_ENDPOINTS.Holiday}/${id}`,
  );
  return response.data;
};

export const createHoliday = async (
  payload: HolidayPayload,
): Promise<HolidayItem> => {
  const response = await apiClient.post<HolidayItem>(
    API_ENDPOINTS.Holiday,
    payload,
  );
  return response.data;
};

export const updateHoliday = async (
  id: number,
  payload: HolidayPayload,
): Promise<HolidayItem> => {
  const response = await apiClient.put<HolidayItem>(
    `${API_ENDPOINTS.Holiday}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteHoliday = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.Holiday}/${id}`);
};

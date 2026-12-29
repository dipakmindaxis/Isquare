import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

const ENDPOINT = API_ENDPOINTS.Sector || `${API_ENDPOINTS.BaseUrl}/Sector`;

export interface SectorItem {
  sectorId: number;
  sectorName: string;
  description: string | null;
  sortOrder: number | null;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string | null;
  categoryCount: number;
}

export interface SectorCreatePayload {
  sectorName: string;
  description: string | null;
  sortOrder: number | null;
  isActive: boolean;
}

export interface SectorUpdatePayload {
  sectorName: string;
  description: string | null;
  sortOrder: number | null;
  isActive: boolean;
}

export const getAllSectors = async (): Promise<SectorItem[]> => {
  const response = await apiClient.get<SectorItem[]>(ENDPOINT);
  return Array.isArray(response.data) ? response.data : [];
};

export const getActiveSectors = async (): Promise<SectorItem[]> => {
  const response = await apiClient.get<SectorItem[]>(`${ENDPOINT}/active`);
  return Array.isArray(response.data) ? response.data : [];
};

export const getSectorById = async (id: number): Promise<SectorItem> => {
  const response = await apiClient.get<SectorItem>(`${ENDPOINT}/${id}`);
  return response.data;
};

export const createSector = async (
  payload: SectorCreatePayload,
): Promise<SectorItem> => {
  const response = await apiClient.post<SectorItem>(ENDPOINT, payload);
  return response.data;
};

export const updateSector = async (
  id: number,
  payload: SectorUpdatePayload,
): Promise<SectorItem> => {
  const response = await apiClient.put<SectorItem>(`${ENDPOINT}/${id}`, payload);
  return response.data;
};

export const deleteSector = async (id: number): Promise<void> => {
  await apiClient.delete(`${ENDPOINT}/${id}`);
};

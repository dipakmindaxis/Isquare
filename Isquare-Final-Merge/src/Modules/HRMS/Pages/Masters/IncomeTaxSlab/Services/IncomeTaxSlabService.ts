import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface IncomeTaxSlabItem {
  id: number;
  fromAmount: number;
  toAmount: number | null;
  rate: number;
  createdDate: string;
  updatedDate: string | null;
  rowVersion: string;
}

export interface CreateIncomeTaxSlabPayload {
  fromAmount: number;
  toAmount: number | null;
  rate: number;
}

export interface UpdateIncomeTaxSlabPayload {
  fromAmount: number;
  toAmount: number | null;
  rate: number;
  rowVersion: string | null;
}

export const getAllIncomeTaxSlabs = async (
  search?: string,
): Promise<IncomeTaxSlabItem[]> => {
  const params: Record<string, string> = {};
  if (search && search.trim()) params.search = search.trim();

  const response = await apiClient.get<IncomeTaxSlabItem[]>(
    API_ENDPOINTS.IncomeTaxSlab,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getIncomeTaxSlabById = async (
  id: number,
): Promise<IncomeTaxSlabItem> => {
  const response = await apiClient.get<IncomeTaxSlabItem>(
    `${API_ENDPOINTS.IncomeTaxSlab}/${id}`,
  );
  return response.data;
};

export const createIncomeTaxSlab = async (
  payload: CreateIncomeTaxSlabPayload,
): Promise<IncomeTaxSlabItem> => {
  const response = await apiClient.post<IncomeTaxSlabItem>(
    API_ENDPOINTS.IncomeTaxSlab,
    payload,
  );
  return response.data;
};

export const updateIncomeTaxSlab = async (
  id: number,
  payload: UpdateIncomeTaxSlabPayload,
): Promise<IncomeTaxSlabItem> => {
  const response = await apiClient.put<IncomeTaxSlabItem>(
    `${API_ENDPOINTS.IncomeTaxSlab}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteIncomeTaxSlab = async (
  id: number,
  rowVersion?: string,
): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.IncomeTaxSlab}/${id}`, {
    params: rowVersion ? { rowVersion } : {},
  });
};

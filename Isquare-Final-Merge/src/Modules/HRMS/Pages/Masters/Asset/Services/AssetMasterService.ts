import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface CurrentAssetAllocation {
  employeeAssetID: number;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  allocationDate: string;
  expectedReturnDate: string | null;
  allocationStatus: string;
}

export interface AssetMasterItem {
  assetID: number;
  assetCode: string;
  assetName: string;
  category: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  purchaseDate: string | null;
  warrantyExpiryDate: string | null;
  assetStatus: string;
  remarks: string | null;
  isActive: boolean;
  createdDate: string;
  updatedDate: string | null;
  currentAllocation: CurrentAssetAllocation | null;
}

export interface AssetMasterPayload {
  assetName: string;
  category: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  purchaseDate: string | null;

  warrantyExpiryDate: string | null;
  remarks: string | null;
}

export interface UpdateAssetStatusPayload {
  status: string;
  remarks: string;
}

export interface NextAssetCodeResponse {
  assetCode: string;
  isReserved: boolean;
}

export const ASSET_STATUS_OPTIONS = [
  "Available",
  "Allocated",
  "Under Repair",
  "Lost",
] as const;

export const getAllAssets = async (
  search?: string,
  category?: string,
  status?: string,
): Promise<AssetMasterItem[]> => {
  const params: Record<string, string> = {};
  if (search && search.trim()) params.search = search.trim();
  if (category && category.trim()) params.category = category.trim();
  if (status && status.trim()) params.status = status.trim();

  const response = await apiClient.get<AssetMasterItem[]>(
    API_ENDPOINTS.AssetMaster,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getAvailableAssets = async (): Promise<AssetMasterItem[]> => {
  const response = await apiClient.get<AssetMasterItem[]>(
    `${API_ENDPOINTS.AssetMaster}/available`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getNextAssetCodePreview = async (): Promise<NextAssetCodeResponse> => {
  const response = await apiClient.get<NextAssetCodeResponse>(
    `${API_ENDPOINTS.AssetMaster}/next-code`,
  );
  return response.data;
};

export const getAssetById = async (id: number): Promise<AssetMasterItem> => {
  const response = await apiClient.get<AssetMasterItem>(
    `${API_ENDPOINTS.AssetMaster}/${id}`,
  );
  return response.data;
};

export const createAsset = async (
  payload: AssetMasterPayload,
): Promise<AssetMasterItem> => {
  const response = await apiClient.post<AssetMasterItem>(
    API_ENDPOINTS.AssetMaster,
    payload,
  );
  return response.data;
};

export const updateAsset = async (
  id: number,
  payload: AssetMasterPayload,
): Promise<AssetMasterItem> => {
  const response = await apiClient.put<AssetMasterItem>(
    `${API_ENDPOINTS.AssetMaster}/${id}`,
    payload,
  );
  return response.data;
};

export const updateAssetStatus = async (
  id: number,
  payload: UpdateAssetStatusPayload,
): Promise<AssetMasterItem> => {
  const response = await apiClient.put<AssetMasterItem>(
    `${API_ENDPOINTS.AssetMaster}/${id}/status`,
    payload,
  );
  return response.data;
};

export const deleteAsset = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.AssetMaster}/${id}`);
};

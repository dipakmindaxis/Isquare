import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface EmployeeAssetItem {
  employeeAssetID: number;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string | null;
  assetID: number;
  assetCode: string;
  assetName: string;
  category: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  currentAssetStatus: string;
  allocationDate: string;
  expectedReturnDate: string | null;
  actualReturnDate: string | null;
  closureDate: string | null;
  allocationStatus: string;
  returnCondition: string | null;
  remarks: string | null;
  returnRemarks: string | null;
  lossReason: string | null;
  assignedByName: string | null;
  returnedByName: string | null;
  isOverdue: boolean;
  createdDate: string;
  updatedDate: string | null;
}

export interface CreateEmployeeAssetPayload {
  employeeID: number;
  assetID: number;
  allocationDate: string;
  expectedReturnDate: string | null;
  remarks: string | null;
}

export interface ReturnEmployeeAssetPayload {
  actualReturnDate: string;
  returnCondition: string;
  returnRemarks: string | null;
}

export interface CloseLostEmployeeAssetPayload {
  closureDate: string;
  lossReason: string;
}

export interface EligibleEmployeeOption {
  id: number;
  employeeCode: string;
  fullName: string;
  departmentName: string | null;
}

export interface AvailableAssetOption {
  assetID: number;
  assetCode: string;
  assetName: string;
  category: string;
  brand: string | null;
  model: string | null;
}

export interface EmployeeAssetHistoryFilter {
  search?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
}

export const getActiveEmployeeAssets = async (): Promise<
  EmployeeAssetItem[]
> => {
  const response = await apiClient.get<EmployeeAssetItem[]>(
    `${API_ENDPOINTS.EmployeeAsset}/active`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getEmployeeAssetHistory = async (
  filter?: EmployeeAssetHistoryFilter,
): Promise<EmployeeAssetItem[]> => {
  const params: Record<string, string> = {};
  if (filter?.search?.trim()) params.search = filter.search.trim();
  if (filter?.status && filter.status !== "All") params.status = filter.status;
  if (filter?.fromDate) params.fromDate = filter.fromDate;
  if (filter?.toDate) params.toDate = filter.toDate;

  const response = await apiClient.get<EmployeeAssetItem[]>(
    `${API_ENDPOINTS.EmployeeAsset}/history`,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getAvailableAssetsForAllocation = async (): Promise<
  AvailableAssetOption[]
> => {
  const response = await apiClient.get<AvailableAssetOption[]>(
    `${API_ENDPOINTS.EmployeeAsset}/available-assets`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getEligibleEmployeesForAllocation = async (): Promise<
  EligibleEmployeeOption[]
> => {
  const response = await apiClient.get<EligibleEmployeeOption[]>(
    `${API_ENDPOINTS.EmployeeAsset}/eligible-employees`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const assignEmployeeAsset = async (
  payload: CreateEmployeeAssetPayload,
): Promise<EmployeeAssetItem> => {
  const response = await apiClient.post<EmployeeAssetItem>(
    `${API_ENDPOINTS.EmployeeAsset}/assign`,
    payload,
  );
  return response.data;
};

export const returnEmployeeAsset = async (
  id: number,
  payload: ReturnEmployeeAssetPayload,
): Promise<EmployeeAssetItem> => {
  const response = await apiClient.put<EmployeeAssetItem>(
    `${API_ENDPOINTS.EmployeeAsset}/${id}/return`,
    payload,
  );
  return response.data;
};

export const closeLostEmployeeAsset = async (
  id: number,
  payload: CloseLostEmployeeAssetPayload,
): Promise<EmployeeAssetItem> => {
  const response = await apiClient.put<EmployeeAssetItem>(
    `${API_ENDPOINTS.EmployeeAsset}/${id}/lost`,
    payload,
  );
  return response.data;
};

export const getMyEmployeeAssets = async (): Promise<
  EmployeeAssetItem[]
> => {
  const response = await apiClient.get<EmployeeAssetItem[]>(
    `${API_ENDPOINTS.EmployeeAsset}/my-assets`,
  );

  return Array.isArray(response.data) ? response.data : [];
};
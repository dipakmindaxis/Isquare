import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface CompanyProfileItem {
  companyProfileId: number;
  companyName: string;
  legalName: string | null;
  gstin: string | null;
  pan: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  country: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  logoPath: string | null;
  bankName: string | null;
  accountHolderName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  branchName: string | null;
  accountType: string | null;
  isDefault: boolean;
  isActive: boolean;
  isDeleted: boolean;
}

export interface CompanyProfilePayload {
  companyProfileId?: number;
  companyName: string;
  legalName: string | null;
  gstin: string | null;
  pan: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  country: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  logoPath: string | null;
  bankName: string | null;
  accountHolderName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  branchName: string | null;
  accountType: string | null;
  isDefault: boolean;
  isActive: boolean;
  isDeleted: boolean;
}

export const getAllCompanyProfiles = async (): Promise<
  CompanyProfileItem[]
> => {
  const response = await apiClient.get<CompanyProfileItem[]>(
    API_ENDPOINTS.CompanyProfile,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const createCompanyProfile = async (
  payload: CompanyProfilePayload,
): Promise<CompanyProfileItem> => {
  const response = await apiClient.post<CompanyProfileItem>(
    API_ENDPOINTS.CompanyProfile,
    payload,
  );
  return response.data;
};

export const updateCompanyProfile = async (
  id: number,
  payload: CompanyProfilePayload,
): Promise<{ message: string }> => {
  const response = await apiClient.put<{ message?: string; Message?: string }>(
    `${API_ENDPOINTS.CompanyProfile}/${id}`,
    payload,
  );
  return {
    message:
      response.data?.message ||
      response.data?.Message ||
      "Company profile updated successfully.",
  };
};

export const deleteCompanyProfile = async (
  id: number,
): Promise<{ message: string }> => {
  const response = await apiClient.delete<{
    message?: string;
    Message?: string;
  }>(`${API_ENDPOINTS.CompanyProfile}/${id}`);
  return {
    message:
      response.data?.message ||
      response.data?.Message ||
      "Company profile deleted successfully.",
  };
};

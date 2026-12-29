import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface EmployeeOnboardingChecklistItem {
  id: number;
  onboardingID: number;
  checklistMasterID: number;
  checklistName: string;
  category: string;
  description: string | null;
  isMandatory: boolean;
  requiresDocument: boolean;
  hasUploadedDocument: boolean;
  isCompleted: boolean;
  completedDate: string | null;
  remarks: string | null;
}

export interface OnboardingSummaryItem {
  id: number;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  emailAddress: string | null;
  mobileNumber: string | null;
  departmentName: string | null;
  designationName: string | null;
  workLocationName: string | null;
  joiningDate: string;
  offerAcceptedDate: string | null;
  probationEndDate: string | null;
  status: string;
  progress: number;
  remarks: string | null;
  totalChecklistItems: number;
  completedChecklistItems: number;
  createdDate: string;
  updatedDate: string | null;
}

export interface OnboardingDetailItem extends OnboardingSummaryItem {
  reportingToName: string | null;
  checklistItems: EmployeeOnboardingChecklistItem[];
}

export interface InitiateOnboardingPayload {
  employeeID: number;
  joiningDate: string;
  offerAcceptedDate: string | null;
  probationEndDate: string | null;
  remarks: string | null;
  checklistMasterIds: number[] | null;
}

export interface UpdateOnboardingPayload {
  joiningDate: string;
  offerAcceptedDate: string | null;
  probationEndDate: string | null;
  status: string | null;
  remarks: string | null;
}

export interface UpdateChecklistItemStatusPayload {
  isCompleted: boolean;
  remarks: string | null;
}

export const getAllOnboardings = async (): Promise<OnboardingSummaryItem[]> => {
  const response = await apiClient.get<OnboardingSummaryItem[]>(
    API_ENDPOINTS.Onboarding,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getOnboardingById = async (
  id: number,
): Promise<OnboardingDetailItem | null> => {
  const response = await apiClient.get<OnboardingDetailItem>(
    `${API_ENDPOINTS.Onboarding}/${id}`,
  );
  return response.data || null;
};

export const getMyOnboarding = async (): Promise<OnboardingDetailItem | null> => {
  const response = await apiClient.get<OnboardingDetailItem>(
    `${API_ENDPOINTS.Onboarding}/my`,
  );
  return response.data || null;
};

export const initiateOnboarding = async (
  payload: InitiateOnboardingPayload,
): Promise<OnboardingDetailItem> => {
  const response = await apiClient.post<OnboardingDetailItem>(
    API_ENDPOINTS.Onboarding,
    payload,
  );
  return response.data;
};

export const updateOnboarding = async (
  id: number,
  payload: UpdateOnboardingPayload,
): Promise<OnboardingDetailItem> => {
  const response = await apiClient.put<OnboardingDetailItem>(
    `${API_ENDPOINTS.Onboarding}/${id}`,
    payload,
  );
  return response.data;
};

export const updateOnboardingChecklistItem = async (
  onboardingId: number,
  itemId: number,
  payload: UpdateChecklistItemStatusPayload,
): Promise<OnboardingDetailItem> => {
  const response = await apiClient.patch<OnboardingDetailItem>(
    `${API_ENDPOINTS.Onboarding}/${onboardingId}/checklist/${itemId}`,
    payload,
  );
  return response.data;
};

export const updateMyOnboardingChecklistItem = async (
  itemId: number,
  payload: UpdateChecklistItemStatusPayload,
): Promise<OnboardingDetailItem> => {
  const response = await apiClient.patch<OnboardingDetailItem>(
    `${API_ENDPOINTS.Onboarding}/my/checklist/${itemId}`,
    payload,
  );
  return response.data;
};

export const completeMyOnboarding = async (): Promise<OnboardingDetailItem> => {
  const response = await apiClient.post<OnboardingDetailItem>(
    `${API_ENDPOINTS.Onboarding}/my/complete`,
  );
  return response.data;
};

export const deleteOnboarding = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.Onboarding}/${id}`);
};

export type OnboardingEmailStatus = "Pending" | "Sending" | "Sent" | "Failed";

export interface OnboardingEmailHistoryItem {
  id: number;
  onboardingID: number;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  recipientEmail: string;
  emailSubject: string;
  emailStatus: OnboardingEmailStatus | string;
  createdDate: string;
  updatedDate: string | null;
  sentDate: string | null;
  sentBy: number | null;
  sentByName: string | null;
  errorMessage: string | null;
}

export interface OnboardingEmailHistoryDetail
  extends OnboardingEmailHistoryItem {
  emailBody: string;
}

export interface PagedOnboardingEmailHistoryResponse {
  items: OnboardingEmailHistoryItem[];
  pendingCount: number;
  sentCount: number;
  failedCount: number;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OnboardingEmailHistoryFilter {
  search: string;
  status: string;
  page: number;
  pageSize: number;
}

export interface UpdateOnboardingEmailQueuePayload {
  recipientEmail: string;
  emailSubject: string;
  emailBody: string;
}

export interface SendOnboardingEmailResult {
  success: boolean;
  message: string;
  record: OnboardingEmailHistoryDetail | null;
}

export const getOnboardingEmailHistory = async (
  filter: OnboardingEmailHistoryFilter,
): Promise<PagedOnboardingEmailHistoryResponse> => {
  const response = await apiClient.get<PagedOnboardingEmailHistoryResponse>(
    `${API_ENDPOINTS.Onboarding}/email-history`,
    {
      params: {
        search: filter.search,
        status: filter.status,
        page: filter.page,
        pageSize: filter.pageSize,
      },
    },
  );
  return response.data;
};

export const getOnboardingEmailHistoryById = async (
  id: number,
): Promise<OnboardingEmailHistoryDetail | null> => {
  const response = await apiClient.get<OnboardingEmailHistoryDetail>(
    `${API_ENDPOINTS.Onboarding}/email-history/${id}`,
  );
  return response.data || null;
};

export const updateOnboardingEmailHistory = async (
  id: number,
  payload: UpdateOnboardingEmailQueuePayload,
): Promise<OnboardingEmailHistoryDetail> => {
  const response = await apiClient.put<OnboardingEmailHistoryDetail>(
    `${API_ENDPOINTS.Onboarding}/email-history/${id}`,
    payload,
  );
  return response.data;
};

export const sendOnboardingEmailHistory = async (
  id: number,
): Promise<SendOnboardingEmailResult> => {
  const response = await apiClient.post<SendOnboardingEmailResult>(
    `${API_ENDPOINTS.Onboarding}/email-history/${id}/send`,
  );
  return response.data;
};

import apiClient from "../../../API/apiClient";
import { API_ENDPOINTS } from "../../../API/apiConfig";

export interface QuotationStatusItem {
  quotationStatusId: number;
  quotationStatusCode: string;
  quotationStatusName: string;
  quotationStatusDescription: string | null;
  quotationStatusSortOrder: number | null;
  quotationStatusIsActive: boolean;
  quotationStatusIsDeleted: boolean;
  quotationStatusCreatedAt: string;
  quotationStatusUpdatedAt: string | null;
}

export interface QuotationStatusCreatePayload {
  quotationStatusCode: string;
  quotationStatusName: string;
  quotationStatusDescription: string | null;
  quotationStatusSortOrder: number | null;
  quotationStatusIsActive: boolean;
}

export interface QuotationStatusUpdatePayload {
  quotationStatusName: string;
  quotationStatusDescription: string | null;
  quotationStatusSortOrder: number | null;
  quotationStatusIsActive: boolean;
}

type WrappedResponse<T> = T[] | { data?: T[]; result?: T[] } | null;

const unwrapList = <T>(raw: WrappedResponse<T>): T[] => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    if (Array.isArray(raw.data)) return raw.data;
    if (Array.isArray(raw.result)) return raw.result;
  }
  return [];
};

export const getAllQuotationStatuses = async (): Promise<QuotationStatusItem[]> => {
  try {
    const response = await apiClient.get<WrappedResponse<QuotationStatusItem>>(
      API_ENDPOINTS.QuotationStatuses,
    );
    return unwrapList(response.data);
  } catch {
    return [];
  }
};

export const getActiveQuotationStatuses = async (): Promise<QuotationStatusItem[]> => {
  try {
    const response = await apiClient.get<WrappedResponse<QuotationStatusItem>>(
      `${API_ENDPOINTS.QuotationStatuses}/active`,
    );
    return unwrapList(response.data);
  } catch {
    return [];
  }
};

export const createQuotationStatus = async (
  payload: QuotationStatusCreatePayload,
): Promise<QuotationStatusItem> => {
  const response = await apiClient.post<QuotationStatusItem>(
    API_ENDPOINTS.QuotationStatuses,
    payload,
  );
  return response.data;
};

export const updateQuotationStatus = async (
  id: number,
  payload: QuotationStatusUpdatePayload,
): Promise<QuotationStatusItem> => {
  const response = await apiClient.put<QuotationStatusItem>(
    `${API_ENDPOINTS.QuotationStatuses}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteQuotationStatus = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.QuotationStatuses}/${id}`);
};

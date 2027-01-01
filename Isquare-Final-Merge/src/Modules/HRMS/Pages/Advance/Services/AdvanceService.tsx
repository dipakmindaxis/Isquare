import axios from "axios";
import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";
import type {
  AdvanceDashboardStats,
  AdvanceDetail,
  AdvanceDisbursement,
  AdvanceFilter,
  AdvanceInstallment,
  AdvanceListItem,
  AdvanceRepayment,
  ApproveAdvancePayload,
  CreateAdvancePayload,
  PagedResult,
  RecordDisbursementPayload,
  RecordRepaymentPayload,
  UpdateAdvancePayload,
} from "../AdvanceTypes";

export const formatInr = (value: number | null | undefined): string => {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatAdvanceDate = (iso: string | null | undefined): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.split("T")[0];
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const generateIdempotencyKey = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const extractAdvanceError = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ message?: string; title?: string }>(err)) {
    return err.response?.data?.message || err.response?.data?.title || fallback;
  }
  return fallback;
};

export const getAdvanceDashboardStats = async (): Promise<AdvanceDashboardStats> => {
  const res = await apiClient.get<AdvanceDashboardStats>(
    `${API_ENDPOINTS.Advances}/dashboard-stats`,
  );
  return res.data;
};

const normalizePagedResult = <T,>(
  raw: unknown,
  fallbackPage = 1,
  fallbackPageSize = 10,
): PagedResult<T> => {
  if (Array.isArray(raw)) {
    return {
      items: raw as T[],
      totalCount: raw.length,
      page: fallbackPage,
      pageSize: fallbackPageSize,
      totalPages: Math.max(1, Math.ceil(raw.length / fallbackPageSize)),
    };
  }

  const obj =
    raw && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const inner =
    obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>)
      : obj;

  const rawItems =
    inner.items ?? inner.Items ?? (Array.isArray(obj.data) ? obj.data : []);
  const items = Array.isArray(rawItems) ? (rawItems as T[]) : [];

  const totalCount = Number(
    inner.totalCount ?? inner.TotalCount ?? items.length ?? 0,
  );
  const page = Number(inner.page ?? inner.Page ?? fallbackPage) || fallbackPage;
  const pageSize =
    Number(inner.pageSize ?? inner.PageSize ?? fallbackPageSize) ||
    fallbackPageSize;
  const totalPages = Math.max(
    1,
    Number(
      inner.totalPages ??
        inner.TotalPages ??
        Math.ceil(totalCount / pageSize),
    ) || 1,
  );

  return {
    items,
    totalCount: Number.isNaN(totalCount) ? 0 : totalCount,
    page,
    pageSize,
    totalPages,
  };
};

export const getMyAdvances = async (
  filter: AdvanceFilter = {},
): Promise<PagedResult<AdvanceListItem>> => {
  const res = await apiClient.get<unknown>(
    `${API_ENDPOINTS.Advances}/my`,
    { params: filter },
  );
  return normalizePagedResult<AdvanceListItem>(res.data, filter.page, filter.pageSize);
};

export const getTeamApprovalAdvances = async (
  filter: AdvanceFilter = {},
): Promise<PagedResult<AdvanceListItem>> => {
  const res = await apiClient.get<unknown>(
    `${API_ENDPOINTS.Advances}/team-approvals`,
    { params: filter },
  );
  return normalizePagedResult<AdvanceListItem>(res.data, filter.page, filter.pageSize);
};

export const getAllAdvances = async (
  filter: AdvanceFilter = {},
): Promise<PagedResult<AdvanceListItem>> => {
  const res = await apiClient.get<unknown>(
    API_ENDPOINTS.Advances,
    { params: filter },
  );
  return normalizePagedResult<AdvanceListItem>(res.data, filter.page, filter.pageSize);
};

export const getAdvanceById = async (id: number): Promise<AdvanceDetail> => {
  const res = await apiClient.get<AdvanceDetail>(`${API_ENDPOINTS.Advances}/${id}`);
  return res.data;
};

export const createAdvanceRequest = async (
  payload: CreateAdvancePayload,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(API_ENDPOINTS.Advances, payload);
  return res.data;
};

export const updateAdvanceRequest = async (
  id: number,
  payload: UpdateAdvancePayload,
): Promise<AdvanceDetail> => {
  const res = await apiClient.put<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}`,
    payload,
  );
  return res.data;
};

export const cancelAdvanceRequest = async (
  id: number,
  remarks?: string,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/cancel`,
    { remarks },
  );
  return res.data;
};

export const approveAdvanceRequest = async (
  id: number,
  payload: ApproveAdvancePayload,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/approve`,
    payload,
  );
  return res.data;
};

export const rejectAdvanceRequest = async (
  id: number,
  hrRemarks: string,
  rowVersionBase64?: string | null,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/reject`,
    { hrRemarks, rowVersionBase64 },
  );
  return res.data;
};

export const acceptAdvanceTerms = async (
  id: number,
  remarks?: string,
  rowVersionBase64?: string | null,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/accept-terms`,
    { remarks, rowVersionBase64 },
  );
  return res.data;
};

export const declineAdvanceTerms = async (
  id: number,
  remarks?: string,
  rowVersionBase64?: string | null,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/decline-terms`,
    { remarks, rowVersionBase64 },
  );
  return res.data;
};

export const disburseAdvance = async (
  id: number,
  payload: RecordDisbursementPayload,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/disburse`,
    { ...payload, idempotencyKey: payload.idempotencyKey || generateIdempotencyKey("disb") },
  );
  return res.data;
};

export const recordAdvanceRepayment = async (
  id: number,
  payload: RecordRepaymentPayload,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/repayments`,
    { ...payload, idempotencyKey: payload.idempotencyKey || generateIdempotencyKey("rep") },
  );
  return res.data;
};

export const settleAdvance = async (
  id: number,
  payload: RecordRepaymentPayload,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/settle`,
    { ...payload, idempotencyKey: payload.idempotencyKey || generateIdempotencyKey("settle") },
  );
  return res.data;
};

export const reverseAdvanceRepayment = async (
  id: number,
  repaymentId: number,
  reason: string,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/repayments/${repaymentId}/reverse`,
    { reason },
  );
  return res.data;
};

export const reverseAdvanceDisbursement = async (
  id: number,
  disbursementId: number,
  reason: string,
): Promise<AdvanceDetail> => {
  const res = await apiClient.post<AdvanceDetail>(
    `${API_ENDPOINTS.Advances}/${id}/disbursements/${disbursementId}/reverse`,
    { reason },
  );
  return res.data;
};

export const getAdvanceInstallments = async (
  id: number,
): Promise<AdvanceInstallment[]> => {
  const res = await apiClient.get<AdvanceInstallment[]>(
    `${API_ENDPOINTS.Advances}/${id}/installments`,
  );
  return Array.isArray(res.data) ? res.data : [];
};

export const getAdvanceDisbursements = async (
  id: number,
): Promise<AdvanceDisbursement[]> => {
  const res = await apiClient.get<AdvanceDisbursement[]>(
    `${API_ENDPOINTS.Advances}/${id}/disbursements`,
  );
  return Array.isArray(res.data) ? res.data : [];
};

export const getMyRepayments = async (
  page = 1,
  pageSize = 10,
): Promise<PagedResult<AdvanceRepayment>> => {
  const res = await apiClient.get<unknown>(
    `${API_ENDPOINTS.Advances}/my-repayments`,
    { params: { page, pageSize } },
  );
  return normalizePagedResult<AdvanceRepayment>(res.data, page, pageSize);
};

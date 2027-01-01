
import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

// -------------------- Interfaces --------------------

export interface ExpenseClaimDocument {
  id: number;
  expenseClaimDetailID: number;
  originalFileName: string;
  contentType: string;
  fileSizeBytes: number;
  uploadedDate: string;
}

export interface ExpenseClaimDetail {
  id: number;
  expenseClaimID: number;
  expenseTypeID: number;
  expenseTypeName: string;
  amount: number;
  remarks?: string;
  documents: ExpenseClaimDocument[];
}

export interface ExpenseClaim {
  id: number;
  claimCode: string;
  employeeID: number;
  employeeName: string;
  employeeCode: string;
  approvedByName?: string;
approvedByRole?: string;
  departmentName?: string;
  rejectedByName?: string | null;
  rejectedByRole?: string | null;
  claimTitle: string;
  startDate: string;
  endDate: string;
  purpose: string;
  totalAmount: number;
  status: string;
  submittedDate: string;

  approvedByEmployeeID?: number;
  approvedByUserID?: string;
  approvedDate?: string;
  approvalRemarks?: string;

  rejectedByEmployeeID?: number;
  rejectedByUserID?: string;
  rejectedDate?: string;
  rejectionReason?: string;

  paidByEmployeeID?: number;
  paidByUserID?: string;
  paidByName?: string | null;
paidByRole?: string | null;
  paidDate?: string;
  paymentReference?: string;
  paymentRemarks?: string;

  rowVersionBase64?: string;
  createdDate: string;
  updatedDate?: string;
  isDeleted: boolean;

  details: ExpenseClaimDetail[];
}

// -------------------- Payload Interfaces --------------------

export interface ExpenseClaimDetailPayload {
  id?: number;
  expenseTypeID: number;
  amount: number;
  remarks?: string;
  keepDocumentIds?: number[];
  files?: File[];
}

export interface ExpenseClaimPayload {
  claimTitle: string;
  startDate: string;
  endDate: string;
  purpose: string;
  rowVersionBase64?: string;
  details: ExpenseClaimDetailPayload[];
}

export interface ExpenseClaimDecisionPayload {
  remarks?: string;
  rowVersionBase64: string;
}

export interface PayExpenseClaimPayload {
  paymentDate: string;
  paymentReference?: string;
  paymentRemarks?: string;
  idempotencyKey: string;
  rowVersionBase64: string;
}

export interface ExpenseClaimSummary {
  totalClaims: number;
  pendingClaims: number;
  approvedClaims: number;
  rejectedClaims: number;
  paidClaims: number;
  totalAmount: number;
}

export interface ExpenseClaimPagedResult {
  items: ExpenseClaim[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

// -------------------- FormData Helper --------------------

const buildExpenseClaimFormData = (
  payload: ExpenseClaimPayload,
): FormData => {
  const formData = new FormData();

  formData.append("ClaimTitle", payload.claimTitle);
  formData.append("StartDate", payload.startDate);
  formData.append("EndDate", payload.endDate);
  formData.append("Purpose", payload.purpose);

  if (payload.rowVersionBase64) {
    formData.append("RowVersionBase64", payload.rowVersionBase64);
  }

  payload.details.forEach((detail, index) => {
    const prefix = `Details[${index}]`;

    if (detail.id !== undefined) {
      formData.append(`${prefix}.ID`, String(detail.id));
    }

    formData.append(
      `${prefix}.ExpenseTypeID`,
      String(detail.expenseTypeID),
    );

    formData.append(`${prefix}.Amount`, String(detail.amount));

    formData.append(`${prefix}.Remarks`, detail.remarks ?? "");

    detail.keepDocumentIds?.forEach((documentId) => {
      formData.append(
        `${prefix}.KeepDocumentIds`,
        String(documentId),
      );
    });

    detail.files?.forEach((file) => {
      formData.append(`${prefix}.Files`, file);
    });
  });

  return formData;
};

// -------------------- Employee APIs --------------------

// Get logged-in employee claims
export const getMyExpenseClaims = async (): Promise<ExpenseClaim[]> => {
  const response = await apiClient.get(
    `${API_ENDPOINTS.ExpenseClaim}/my-claims`
  );

  return response.data?.data ?? [];
};

// Get claim by ID
// Get claim by ID - Employee / Admin
export const getExpenseClaimById = async (
  id: number,
): Promise<ExpenseClaim> => {
  const response = await apiClient.get(
    `${API_ENDPOINTS.ExpenseClaim}/${id}`,
  );

  console.log("Expense Claim By ID API Response:", response.data);

  // Supports both wrapped and direct API responses
  const claim = response.data?.data ?? response.data;

  if (!claim || !claim.id) {
    throw new Error("Expense claim details not found in API response.");
  }

  return claim as ExpenseClaim;
};
// Create new claim
export const createExpenseClaim = async (
  payload: ExpenseClaimPayload,
): Promise<ExpenseClaim> => {
  const formData = buildExpenseClaimFormData(payload);

  const response = await apiClient.post<ExpenseClaim>(
    API_ENDPOINTS.ExpenseClaim,
    formData,
  );

  return response.data;
};

// Update existing claim
export const updateExpenseClaim = async (
  id: number,
  payload: ExpenseClaimPayload,
): Promise<ExpenseClaim> => {
  const formData = buildExpenseClaimFormData(payload);

  const response = await apiClient.put<ExpenseClaim>(
    `${API_ENDPOINTS.ExpenseClaim}/${id}`,
    formData,
  );

  return response.data;
};

// Delete claim
export const deleteExpenseClaim = async (
  id: number,
): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.ExpenseClaim}/${id}`);
};

// -------------------- Admin APIs --------------------

// Get all employee claims (Admin)
export const getAllExpenseClaims = async (): Promise<ExpenseClaim[]> => {
  const response = await apiClient.get(
    API_ENDPOINTS.ExpenseClaim
  );

  return response.data?.data ?? [];
};

// Approve claim
export const approveExpenseClaim = async (
  id: number,
  payload: ExpenseClaimDecisionPayload,
): Promise<ExpenseClaim> => {
  const response = await apiClient.post<ExpenseClaim>(
    `${API_ENDPOINTS.ExpenseClaim}/${id}/approve`,
    payload,
  );

  return response.data;
};

// Reject claim
export const rejectExpenseClaim = async (
  id: number,
  payload: ExpenseClaimDecisionPayload,
): Promise<ExpenseClaim> => {
  const response = await apiClient.post<ExpenseClaim>(
    `${API_ENDPOINTS.ExpenseClaim}/${id}/reject`,
    payload,
  );

  return response.data;
};

// Mark approved claim as paid
export const markExpenseClaimAsPaid = async (
  id: number,
  payload: PayExpenseClaimPayload,
): Promise<ExpenseClaim> => {
  const response = await apiClient.post<ExpenseClaim>(
    `${API_ENDPOINTS.ExpenseClaim}/${id}/pay`,
    payload,
  );

  return response.data;
};

// -------------------- Summary & Pagination --------------------

export const getExpenseClaimSummary = async (): Promise<ExpenseClaimSummary> => {
  const response = await apiClient.get<ExpenseClaimSummary>(
    `${API_ENDPOINTS.ExpenseClaim}/summary`,
  );

  return response.data;
};

export const getExpenseClaimPaged = async (
  pageNumber = 1,
  pageSize = 10,
  status?: string,
): Promise<ExpenseClaimPagedResult> => {
  const response = await apiClient.get<ExpenseClaimPagedResult>(
    `${API_ENDPOINTS.ExpenseClaim}/paged`,
    {
      params: {
        pageNumber,
        pageSize,
        status,
      },
    },
  );

  return response.data;
};

// -------------------- Document API --------------------

export const fetchExpenseDocumentBlob = async (
  documentId: number
): Promise<Blob> => {
  const response = await apiClient.get(
    `${API_ENDPOINTS.ExpenseClaim}/documents/${documentId}`,
    {
      responseType: "blob",
    }
  );

  return response.data;
};


export const extractExpenseClaimError = (
  error: unknown
): { message: string; status?: number } => {
  const err = error as {
    message?: string;
    response?: {
      status?: number;
      data?: {
        message?: string;
        title?: string;
        errors?: Record<string, string[]>;
      };
    };
  };

  const status = err?.response?.status;
  const data = err?.response?.data;

  let message =
    data?.message ||
    data?.title ||
    err?.message ||
    "Something went wrong. Please try again.";

  if (data?.errors) {
    const validationMessages = Object.values(data.errors)
      .flat()
      .filter(Boolean);

    if (validationMessages.length > 0) {
      message = validationMessages.join(", ");
    }
  }

  return { message, status };
};

export const formatCurrencyINR = (amount: number): string => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount || 0);
};

export const payExpenseClaim = markExpenseClaimAsPaid;

export const generateIdempotencyKey = (prefix = "EXP"): string => {
  const uniqueId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return `${prefix}-${uniqueId}`;
};
import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export interface ExpenseTypeItem {
  id: number;
  expenseTypeName: string;
  isDeleted: boolean;
}

export interface ExpenseTypePayload {
  id?: number;
  expenseTypeName: string;
}

export const getAllExpenseTypes = async (): Promise<ExpenseTypeItem[]> => {
  const response = await apiClient.get<ExpenseTypeItem[]>(API_ENDPOINTS.ExpenseType);
  return Array.isArray(response.data) ? response.data : [];
};

export const getExpenseTypeById = async (id: number): Promise<ExpenseTypeItem> => {
  const response = await apiClient.get<ExpenseTypeItem>(
    `${API_ENDPOINTS.ExpenseType}/${id}`,
  );
  return response.data;
};

export const createExpenseType = async (
  payload: ExpenseTypePayload,
): Promise<ExpenseTypeItem> => {
  const response = await apiClient.post<ExpenseTypeItem>(
    API_ENDPOINTS.ExpenseType,
    payload,
  );
  return response.data;
};

export const updateExpenseType = async (
  id: number,
  payload: ExpenseTypePayload,
): Promise<ExpenseTypeItem> => {
  const response = await apiClient.put<ExpenseTypeItem>(
    `${API_ENDPOINTS.ExpenseType}/${id}`,
    { ...payload, id },
  );
  return response.data;
};

export const deleteExpenseType = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.ExpenseType}/${id}`);
};

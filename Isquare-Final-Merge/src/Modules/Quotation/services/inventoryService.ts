import apiClient from "../../../API/apiClient";
import { API_ENDPOINTS } from "../../../API/apiConfig";

export interface InventorySummaryItem {
  productId: number;
  itemCode: string;
  productName: string;
  brand: string | null;
  standardRate: number;
  purchaseRate: number | null;
  currentStock: number;
  minStock: number | null;
  trackStock: boolean;
  stockStatus: "In Stock" | "Low Stock" | "Out of Stock" | "Not Tracked" | string;
  isActive: boolean;
}

export interface InventoryTransactionItem {
  transactionId: number;
  productId: number;
  itemCode: string;
  productName: string;
  transactionType: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  referenceNo: string | null;
  quotationId: number | null;
  invoiceId: number | null;
  remarks: string | null;
  createdBy: number | null;
  createdByName: string | null;
  createdAt: string;
}

export interface InventoryScrapItem {
  scrapId: number;
  productId: number;
  itemCode: string;
  productName: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  scrappedBy: number | null;
  scrappedByName: string | null;
  scrappedAt: string;
}

export interface InventoryAdjustPayload {
  productId: number;
  actionType: "StockIn" | "StockOut";
  quantity: number;
  referenceNo: string | null;
  remarks: string | null;
  clientRequestId?: string;
}

export interface InventoryScrapPayload {
  productId: number;
  quantity: number;
  reason: string;
  clientRequestId?: string;
}

export interface InventoryActionResponse {
  success: boolean;
  message: string;
  productId: number;
  newStock: number;
}

export const getInventorySummary = async (
  status?: string,
): Promise<InventorySummaryItem[]> => {
  const params = status && status !== "All" ? { status } : undefined;
  const response = await apiClient.get<InventorySummaryItem[]>(
    `${API_ENDPOINTS.Inventory}/summary`,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getInventoryTransactions = async (
  productId?: number,
): Promise<InventoryTransactionItem[]> => {
  if (productId !== undefined && (!Number.isInteger(productId) || productId <= 0)) {
    throw new Error("Valid product ID is required.");
  }
  const url =
    productId && productId > 0
      ? `${API_ENDPOINTS.Inventory}/transactions/product/${productId}`
      : `${API_ENDPOINTS.Inventory}/transactions`;
  const response = await apiClient.get<InventoryTransactionItem[]>(url);
  return Array.isArray(response.data) ? response.data : [];
};

export const getInventoryScrapHistory = async (
  productId?: number,
): Promise<InventoryScrapItem[]> => {
  if (productId !== undefined && (!Number.isInteger(productId) || productId <= 0)) {
    throw new Error("Valid product ID is required.");
  }
  const params = productId && productId > 0 ? { productId } : undefined;
  const response = await apiClient.get<InventoryScrapItem[]>(
    `${API_ENDPOINTS.Inventory}/scrap-history`,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const adjustInventoryStock = async (
  payload: InventoryAdjustPayload,
): Promise<InventoryActionResponse> => {
  if (!Number.isInteger(payload.productId) || payload.productId <= 0) {
    throw new Error("Valid product ID is required.");
  }
  if (!Number.isInteger(payload.quantity) || payload.quantity <= 0) {
    throw new Error("Adjustment quantity must be a positive whole number.");
  }
  if (payload.actionType !== "StockIn" && payload.actionType !== "StockOut") {
    throw new Error("Action type must be StockIn or StockOut.");
  }

  const response = await apiClient.post<InventoryActionResponse>(
    `${API_ENDPOINTS.Inventory}/adjust`,
    payload,
  );
  return response.data;
};

export const scrapInventoryStock = async (
  payload: InventoryScrapPayload,
): Promise<InventoryActionResponse> => {
  if (!Number.isInteger(payload.productId) || payload.productId <= 0) {
    throw new Error("Valid product ID is required.");
  }
  if (!Number.isInteger(payload.quantity) || payload.quantity <= 0) {
    throw new Error("Scrap quantity must be a positive whole number.");
  }
  if (!payload.reason || payload.reason.trim().length < 2) {
    throw new Error("Reason for scrapping is required.");
  }

  const response = await apiClient.post<InventoryActionResponse>(
    `${API_ENDPOINTS.Inventory}/scrap`,
    payload,
  );
  return response.data;
};

import apiClient from "../../../API/apiClient";
import { API_ENDPOINTS } from "../../../API/apiConfig";

export interface InventorySummaryItem {
  productId: number;
  itemCode: string;
  productName: string;
  productCategoryId: number | null;
  categoryName: string | null;
  sectorId?: number | null;
  sectorName?: string | null;
  brand: string | null;
  model: string | null;
  size: string | null;
  standardRate: number;
  purchaseRate: number | null;
  currentStock: number;
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  incomingStock: number;
  minStock: number | null;
  trackStock: boolean;
  stockStatus: "In Stock" | "Low Stock" | "Out of Stock" | "Not Tracked" | string;
  isActive: boolean;
}

export interface InventorySummaryFilters {
  status?: string;
  sectorId?: number;
  categoryId?: number;
  brand?: string;
  model?: string;
  size?: string;
  search?: string;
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
  referenceType: string | null;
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
  filters?: InventorySummaryFilters,
): Promise<InventorySummaryItem[]> => {
  const params: Record<string, string | number> = {};
  if (filters?.status && filters.status !== "All") {
    params.status = filters.status;
  }
  if (filters?.sectorId && filters.sectorId > 0) {
    params.sectorId = filters.sectorId;
  }
  if (filters?.categoryId && filters.categoryId > 0) {
    params.categoryId = filters.categoryId;
  }
  if (filters?.brand && filters.brand !== "All") {
    params.brand = filters.brand;
  }
  if (filters?.model && filters.model !== "All") {
    params.model = filters.model;
  }
  if (filters?.size && filters.size !== "All") {
    params.size = filters.size;
  }
  if (filters?.search && filters.search.trim()) {
    params.search = filters.search.trim();
  }

  const response = await apiClient.get<InventorySummaryItem[]>(
    `${API_ENDPOINTS.Inventory}/summary`,
    { params: Object.keys(params).length > 0 ? params : undefined },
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

export interface SectorStockSummaryItem {
  sectorId: number | null;
  sectorName: string;
  categoryCount: number;
  productCount: number;
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  incomingStock: number;
  stockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface CategoryStockSummaryItem {
  sectorId?: number | null;
  sectorName?: string;
  productCategoryId: number | null;
  categoryName: string;
  productCount: number;
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  incomingStock: number;
  stockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface InventoryDashboardData {
  totalProducts: number;
  totalPhysicalStock: number;
  availableStock: number;
  reservedStock: number;
  incomingStock: number;
  totalStockValue: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  sectorSummary?: SectorStockSummaryItem[];
  categorySummary: CategoryStockSummaryItem[];
}

export interface InventoryReturnItem {
  returnId: number;
  returnNumber: string;
  returnType: "PurchaseReturn" | "SalesReturn" | string;
  productId: number;
  itemCode: string;
  productName: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  partyName: string | null;
  referenceNo: string | null;
  reason: string;
  createdByName: string | null;
  createdAt: string;
}

export interface CreateInventoryReturnPayload {
  returnType: "PurchaseReturn" | "SalesReturn";
  productId: number;
  quantity: number;
  partyName: string | null;
  referenceNo: string | null;
  reason: string;
}

export interface InventorySampleItem {
  sampleId: number;
  sampleNumber: string;
  productId: number;
  itemCode: string;
  productName: string;
  customerId: number | null;
  customerName: string;
  quantity: number;
  returnedQuantity: number;
  pendingQuantity: number;
  issueDate: string;
  expectedReturnDate: string | null;
  returnedDate: string | null;
  status: string;
  remarks: string | null;
  createdByName: string | null;
}

export interface CreateInventorySamplePayload {
  productId: number;
  customerId: number | null;
  customerName: string;
  quantity: number;
  expectedReturnDate: string | null;
  remarks: string | null;
}

export interface StockAuditItemEntry {
  stockAuditItemId: number;
  productId: number;
  itemCode: string;
  productName: string;
  systemStock: number;
  physicalCount: number;
  variance: number;
  remarks: string | null;
}

export interface StockAuditRecord {
  stockAuditId: number;
  auditNumber: string;
  auditDate: string;
  status: string;
  adjustStock: boolean;
  notes: string | null;
  auditedByName: string | null;
  totalItems: number;
  discrepancyCount: number;
  items: StockAuditItemEntry[];
}

export interface CreateStockAuditPayload {
  adjustStock: boolean;
  notes: string | null;
  items: {
    productId: number;
    physicalCount: number;
    remarks: string | null;
  }[];
}

export interface StockValuationItem {
  productId: number;
  itemCode: string;
  productName: string;
  categoryName: string | null;
  brand: string | null;
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  purchaseRate: number | null;
  standardRate: number;
  purchaseValue: number;
  saleValue: number;
}

export interface StockAgeingItem {
  productId: number;
  itemCode: string;
  productName: string;
  categoryName: string | null;
  brand: string | null;
  physicalStock: number;
  stockValue: number;
  lastMovementDate: string | null;
  ageDays: number;
  ageingBucket: string;
}

export interface BulkStockImportRow {
  itemCode: string;
  actionType: "Opening" | "StockIn" | "StockOut";
  quantity: number;
  referenceNo: string | null;
  remarks: string | null;
}

export interface BulkStockImportResult {
  totalRows: number;
  succeeded: number;
  failed: number;
  errors: string[];
}

export interface PurchaseOrderItem {
  purchaseOrderItemId: number;
  purchaseOrderId: number;
  productId: number;
  itemCode: string;
  itemName: string;
  orderedQty: number;
  receivedQty: number;
  pendingQty: number;
  unitRate: number;
  gstRate: number;
  lineTotal: number;
}

export interface PurchaseOrderRecord {
  purchaseOrderId: number;
  purchaseOrderNumber: string;
  supplierName: string;
  supplierContact: string | null;
  supplierEmail: string | null;
  orderDate: string;
  expectedDeliveryDate: string | null;
  status: string;
  subtotal: number;
  taxAmount: number;
  grandTotal: number;
  remarks: string | null;
  createdByName: string | null;
  createdAt: string;
  items: PurchaseOrderItem[];
}

export interface CreatePurchaseOrderPayload {
  supplierName: string;
  supplierContact: string | null;
  supplierEmail: string | null;
  expectedDeliveryDate: string | null;
  remarks: string | null;
  items: {
    productId: number;
    orderedQty: number;
    unitRate: number;
    gstRate: number;
  }[];
}

export interface ReceivePurchaseOrderPayload {
  remarks: string | null;
  items: {
    purchaseOrderItemId: number;
    receiveQty: number;
  }[];
}

export interface DeliveryChallanItem {
  deliveryChallanItemId: number;
  deliveryChallanId: number;
  salesOrderItemId: number | null;
  productId: number;
  itemCode: string;
  itemName: string;
  quantity: number;
  unitRate: number;
}

export interface DeliveryChallanRecord {
  deliveryChallanId: number;
  challanNumber: string;
  salesOrderId: number | null;
  salesOrderNumber: string | null;
  customerId: number;
  customerName: string | null;
  challanDate: string;
  status: string;
  vehicleNumber: string | null;
  transporterName: string | null;
  deliveryAddress: string | null;
  remarks: string | null;
  createdByName: string | null;
  createdAt: string;
  items: DeliveryChallanItem[];
}

export interface CreateDeliveryChallanPayload {
  salesOrderId: number | null;
  customerId: number;
  challanDate: string | null;
  vehicleNumber: string | null;
  transporterName: string | null;
  deliveryAddress: string | null;
  remarks: string | null;
  items: {
    salesOrderItemId: number | null;
    productId: number;
    quantity: number;
    unitRate: number;
  }[];
}

export const getInventoryDashboard = async (): Promise<InventoryDashboardData> => {
  const response = await apiClient.get<InventoryDashboardData>(
    `${API_ENDPOINTS.Inventory}/dashboard`,
  );
  return response.data;
};

export const getInventoryReturns = async (
  returnType?: string,
): Promise<InventoryReturnItem[]> => {
  const params = returnType && returnType !== "All" ? { returnType } : undefined;
  const response = await apiClient.get<InventoryReturnItem[]>(
    `${API_ENDPOINTS.Inventory}/returns`,
    { params },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const createInventoryReturn = async (
  payload: CreateInventoryReturnPayload,
): Promise<InventoryReturnItem> => {
  const response = await apiClient.post<InventoryReturnItem>(
    `${API_ENDPOINTS.Inventory}/returns`,
    payload,
  );
  return response.data;
};

export const getInventorySamples = async (): Promise<InventorySampleItem[]> => {
  const response = await apiClient.get<InventorySampleItem[]>(
    `${API_ENDPOINTS.Inventory}/samples`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const issueInventorySample = async (
  payload: CreateInventorySamplePayload,
): Promise<InventorySampleItem> => {
  const response = await apiClient.post<InventorySampleItem>(
    `${API_ENDPOINTS.Inventory}/samples`,
    payload,
  );
  return response.data;
};

export const returnInventorySample = async (
  sampleId: number,
  returnQuantity: number,
  remarks: string | null,
): Promise<InventorySampleItem> => {
  const response = await apiClient.post<InventorySampleItem>(
    `${API_ENDPOINTS.Inventory}/samples/${sampleId}/return`,
    { returnQuantity, remarks },
  );
  return response.data;
};

export const closeInventorySample = async (sampleId: number): Promise<void> => {
  await apiClient.post(`${API_ENDPOINTS.Inventory}/samples/${sampleId}/close`);
};

export const getStockAudits = async (): Promise<StockAuditRecord[]> => {
  const response = await apiClient.get<StockAuditRecord[]>(
    `${API_ENDPOINTS.Inventory}/audits`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const createStockAudit = async (
  payload: CreateStockAuditPayload,
): Promise<StockAuditRecord> => {
  const response = await apiClient.post<StockAuditRecord>(
    `${API_ENDPOINTS.Inventory}/audits`,
    payload,
  );
  return response.data;
};

export const getStockValuation = async (): Promise<StockValuationItem[]> => {
  const response = await apiClient.get<StockValuationItem[]>(
    `${API_ENDPOINTS.Inventory}/valuation`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getStockAgeing = async (): Promise<StockAgeingItem[]> => {
  const response = await apiClient.get<StockAgeingItem[]>(
    `${API_ENDPOINTS.Inventory}/ageing`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const bulkAdjustInventory = async (
  rows: BulkStockImportRow[],
): Promise<BulkStockImportResult> => {
  const response = await apiClient.post<BulkStockImportResult>(
    `${API_ENDPOINTS.Inventory}/bulk-adjust`,
    rows,
  );
  return response.data;
};

export const getPurchaseOrders = async (): Promise<PurchaseOrderRecord[]> => {
  const response = await apiClient.get<PurchaseOrderRecord[]>(
    API_ENDPOINTS.PurchaseOrders,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const createPurchaseOrder = async (
  payload: CreatePurchaseOrderPayload,
): Promise<PurchaseOrderRecord> => {
  const response = await apiClient.post<PurchaseOrderRecord>(
    API_ENDPOINTS.PurchaseOrders,
    payload,
  );
  return response.data;
};

export const receivePurchaseOrder = async (
  id: number,
  payload: ReceivePurchaseOrderPayload,
): Promise<PurchaseOrderRecord> => {
  const response = await apiClient.post<PurchaseOrderRecord>(
    `${API_ENDPOINTS.PurchaseOrders}/${id}/receive`,
    payload,
  );
  return response.data;
};

export const cancelPurchaseOrder = async (id: number): Promise<void> => {
  await apiClient.post(`${API_ENDPOINTS.PurchaseOrders}/${id}/cancel`);
};

export const getDeliveryChallans = async (): Promise<DeliveryChallanRecord[]> => {
  const response = await apiClient.get<DeliveryChallanRecord[]>(
    API_ENDPOINTS.DeliveryChallans,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const createDeliveryChallan = async (
  payload: CreateDeliveryChallanPayload,
): Promise<DeliveryChallanRecord> => {
  const response = await apiClient.post<DeliveryChallanRecord>(
    API_ENDPOINTS.DeliveryChallans,
    payload,
  );
  return response.data;
};

export const cancelDeliveryChallan = async (id: number): Promise<void> => {
  await apiClient.post(`${API_ENDPOINTS.DeliveryChallans}/${id}/cancel`);
};

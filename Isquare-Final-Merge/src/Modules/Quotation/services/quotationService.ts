import axios from "axios";
import apiClient from "../../../API/apiClient";
import { API_ENDPOINTS } from "../../../API/apiConfig";
import type {
  Quotation,
  QuotationReferencePreview,
  QuotationItem,
  QuotationCharge,
  CreateQuotationChargeDto,
  QuotationApproval,
  CreateQuotationApprovalDto,
  DecideQuotationApprovalDto,
  QuotationRevision,
  CreateQuotationRevisionDto,
  QuotationDefault,
  CompanyProfile,
  SalesOrder,
  CreateSalesOrderDto,
  SalesOrderItem,
  CreateSalesOrderItemDto,
  Product,
  SendQuotationEmailDto,
  QuotationCustomerDecisionDto,
  QuotationCustomerResponseDto,
  PublicQuotationResponseDto,
} from "../models/quotationModels";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";
import type { PaymentTerm } from "../../RSM/Pages/Recruitment/PaymentTerm/Services/PaymentTermService";
import { getAllUnitOfMeasures } from "../../RSM/Pages/Master/EnquiryMaster/UnitOfMeasure/UnitOfMeasureService";
import { STANDARD_UOMS } from "../utils/quotationCalculations";

// Helper to normalize array responses
function normalizeArray<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.data)) return data.data;
  if (data && Array.isArray(data.result)) return data.result;
  if (data && Array.isArray(data.items)) return data.items;
  return [];
}

export const getApiErrorMessage = (data: unknown): string | undefined => {
  if (typeof data === "string" && data.trim()) return data;
  if (!data || typeof data !== "object") return undefined;

  const body = data as Record<string, unknown>;
  for (const key of ["detail", "message", "title"]) {
    const value = body[key];
    if (typeof value === "string" && value.trim()) return value;
  }

  const errors = body.errors;
  if (errors && typeof errors === "object") {
    const messages = Object.values(errors as Record<string, unknown>)
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter(
        (value): value is string =>
          typeof value === "string" && !!value.trim(),
      );
    if (messages.length > 0) return messages.join(" ");
  }

  return undefined;
};

// ==========================================
// 1. QUOTATION SERVICE
// ==========================================
// ==========================================
// 0. QUOTATION ENRICHMENT CACHE & HELPERS
// ==========================================
export const QUOTATION_ENRICHMENT_KEY = "isquare_quotation_enrichment_cache_v2";

export interface QuotationEnrichmentData {
  customerName?: string | null;
  enquiryRef?: string | null;
  enquiryId?: number | null;
  customerId?: number | null;
  subject?: string | null;
  greeting?: string | null;
  introduction?: string | null;
  customerGstin?: string | null;
  enquiryType?: string | null;
  enquiryDate?: string | null;
  closingMessage?: string | null;
  salesCoordinatorName?: string | null;
  salesCoordinatorPhone?: string | null;
  quotationOwnerName?: string | null;
  quotationOwnerPhone?: string | null;
  termsMap?: Record<string, string>;
}

/**
 * Generates an enquiry-date-based quotation reference number:
 * Format: QT-YYYY-MM-DD-X (for initial proposal, where X is 1, 2, ... for that enquiry date)
 * For revisions: QT-YYYY-MM-DD-X-R (where R is revisionNumber, e.g. 1, 2)
 * Preserves existing reference during editing.
 */
export function generateEnquiryDateQuotationNumber(
  enquiryDate?: string | null,
  existingQuotations: { quotationNumber?: string | null; revisionNumber?: number }[] = [],
  revisionNumber: number = 0,
  baseQuotationNumber?: string | null
): string {
  // If editing an existing quotation or base quotation number is provided:
  if (baseQuotationNumber && baseQuotationNumber !== "QT-2026-DRAFT" && !baseQuotationNumber.includes("DRAFT")) {
    if (revisionNumber > 0) {
      const baseMatch = baseQuotationNumber.match(/^(QT-\d{4}-\d{2}-\d{2}-\d+)(?:-\d+)?$/i);
      const root = baseMatch ? baseMatch[1] : baseQuotationNumber;
      return `${root}-${revisionNumber}`;
    }
    return baseQuotationNumber;
  }

  // Determine date string YYYY-MM-DD
  let datePart = "";
  if (enquiryDate && enquiryDate.trim()) {
    const d = new Date(enquiryDate);
    if (!isNaN(d.getTime())) {
      datePart = d.toISOString().split("T")[0];
    } else {
      const match = enquiryDate.match(/\d{4}-\d{2}-\d{2}/);
      if (match) datePart = match[0];
    }
  }
  if (!datePart) {
    datePart = new Date().toISOString().split("T")[0];
  }

  const prefix = `QT-${datePart}-`;
  // Find highest sequence number X for this datePart among existingQuotations
  let maxSeq = 0;
  for (const q of existingQuotations) {
    const num = q.quotationNumber;
    if (num && num.startsWith(prefix)) {
      const remainder = num.slice(prefix.length);
      const parts = remainder.split("-");
      const seq = parseInt(parts[0], 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  const newSeq = maxSeq + 1;
  const root = `${prefix}${newSeq}`;
  if (revisionNumber > 0) {
    return `${root}-${revisionNumber}`;
  }
  return root;
}

export function getQuotationEnrichmentCache(): Record<string, QuotationEnrichmentData> {
  if (typeof window === "undefined" || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(QUOTATION_ENRICHMENT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveQuotationEnrichment(
  quotationIdOrNum: string | number,
  data: QuotationEnrichmentData
): void {
  if (!quotationIdOrNum || typeof window === "undefined" || !window.localStorage) return;
  try {
    const cache = getQuotationEnrichmentCache();
    const key = String(quotationIdOrNum).trim();
    cache[key] = { ...(cache[key] || {}), ...data };
    window.localStorage.setItem(QUOTATION_ENRICHMENT_KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn("Failed to save quotation enrichment to cache:", e);
  }
}

export async function enrichQuotations(quotations: Quotation[]): Promise<Quotation[]> {
  if (!quotations || quotations.length === 0) return quotations;

  // 1. Synchronous enrichment from local cache
  const localCache = getQuotationEnrichmentCache();
  for (const q of quotations) {
    const cached =
      localCache[String(q.quotationId)] ||
      (q.quotationNumber ? localCache[q.quotationNumber] : undefined);
    if (cached) {
      if (!q.customerName && cached.customerName) q.customerName = cached.customerName;
      if (!q.enquiryRef && cached.enquiryRef) q.enquiryRef = cached.enquiryRef;
      if (!q.enquiryId && cached.enquiryId) q.enquiryId = cached.enquiryId;
      if (!q.subject && cached.subject) q.subject = cached.subject;
      if (!q.greeting && cached.greeting) q.greeting = cached.greeting;
      if (!q.introduction && cached.introduction) q.introduction = cached.introduction;
      if (!q.customerGstin && cached.customerGstin) q.customerGstin = cached.customerGstin;
      if (!q.enquiryType && cached.enquiryType) q.enquiryType = cached.enquiryType;
      if (!q.enquiryDate && cached.enquiryDate) q.enquiryDate = cached.enquiryDate;
      if (!q.closingMessage && cached.closingMessage) q.closingMessage = cached.closingMessage;
      if (!q.salesCoordinatorName && cached.salesCoordinatorName) q.salesCoordinatorName = cached.salesCoordinatorName;
      if (!q.salesCoordinatorPhone && cached.salesCoordinatorPhone) q.salesCoordinatorPhone = cached.salesCoordinatorPhone;
      if (!q.quotationOwnerName && cached.quotationOwnerName) q.quotationOwnerName = cached.quotationOwnerName;
      if (!q.quotationOwnerPhone && cached.quotationOwnerPhone) q.quotationOwnerPhone = cached.quotationOwnerPhone;
      if (!q.termsMap && cached.termsMap) q.termsMap = cached.termsMap;
    }
  }

  // 2. Fetch master data in parallel
  let customers: Customer[] = [];
  let enquiries: any[] = [];
  try {
    const [custsRes, enqsRes] = await Promise.allSettled([
      masterDataService.getCustomers(),
      masterDataService.getEnquiries(),
    ]);
    if (custsRes.status === "fulfilled") customers = custsRes.value;
    if (enqsRes.status === "fulfilled") enquiries = enqsRes.value;
  } catch (err) {
    console.warn("Enrichment master data fetch error:", err);
  }

  const customerMap = new Map<number, string>();
  const customerGstinMap = new Map<number, string>();
  for (const c of customers) {
    const id = Number(c.customerId || (c as any).companyId || 0);
    const name = c.companyName || c.customerName || (c as any).clientName || "";
    const gstin = c.gstin || (c as any).taxNumber || "";
    if (id && name) {
      customerMap.set(id, name);
    }
    if (id && gstin) {
      customerGstinMap.set(id, gstin);
    }
  }

  const enquiryMap = new Map<number, string>();
  const enquiryDetailMap = new Map<number, {
    ref: string;
    date?: string;
    type?: string;
    salesCoordinatorName?: string;
    salesCoordinatorPhone?: string;
  }>();
  for (const e of enquiries) {
    const id = Number(e.enquiryId || (e as any).id || 0);
    const no =
      e.enquiryNumber ||
      e.enquiryNo ||
      (id ? `ENQ-${String(id).padStart(3, "0")}` : "");
    if (id && no) {
      enquiryMap.set(id, no);
    }
    if (id) {
      enquiryDetailMap.set(id, {
        ref: no || `ENQ-${String(id).padStart(3, "0")}`,
        date: e.enquiryDate || (e as any).date || undefined,
        type: e.enquiryTypeName || e.enquiryType || undefined,
        salesCoordinatorName: e.salesManagerName || e.bdeUserName || e.salesCoordinatorName || undefined,
        salesCoordinatorPhone: e.contactMobile || e.salesManagerMobile || e.bdeUserMobile || undefined,
      });
    }
  }

  // 3. Map customerName, customerGstin, enquiryRef, enquiryDate, enquiryType, salesCoordinator
  for (const q of quotations) {
    if (q.customerId) {
      const matchName = customerMap.get(Number(q.customerId));
      if (matchName) {
        q.customerName = matchName;
      }
      if (!q.customerGstin) {
        const matchGstin = customerGstinMap.get(Number(q.customerId));
        if (matchGstin) q.customerGstin = matchGstin;
      }
    }

    if (q.enquiryId) {
      const eqDetail = enquiryDetailMap.get(Number(q.enquiryId));
      if (eqDetail) {
        if (!q.enquiryRef) q.enquiryRef = eqDetail.ref;
        if (!q.enquiryDate && eqDetail.date) q.enquiryDate = eqDetail.date;
        if (!q.enquiryType && eqDetail.type) q.enquiryType = eqDetail.type;
        if (!q.salesCoordinatorName && eqDetail.salesCoordinatorName) q.salesCoordinatorName = eqDetail.salesCoordinatorName;
        if (!q.salesCoordinatorPhone && eqDetail.salesCoordinatorPhone) q.salesCoordinatorPhone = eqDetail.salesCoordinatorPhone;
      } else if (!q.enquiryRef) {
        q.enquiryRef = `ENQ-${String(q.enquiryId).padStart(3, "0")}`;
      }
    } else if (q.enquiryRef && q.enquiryRef.includes(" - ")) {
      const match = q.enquiryRef.match(/(ENQ-[A-Za-z0-9-]+)/i);
      if (match) q.enquiryRef = match[1];
    }

    // Persist enrichment
    if (q.quotationId && (q.customerName || q.enquiryRef || q.subject || q.greeting || q.introduction || q.customerGstin || q.enquiryType || q.enquiryDate || q.closingMessage)) {
      const enrichmentToSave: QuotationEnrichmentData = {
        customerName: q.customerName,
        enquiryRef: q.enquiryRef,
        enquiryId: q.enquiryId,
        customerId: q.customerId,
        subject: q.subject,
        greeting: q.greeting,
        introduction: q.introduction,
        customerGstin: q.customerGstin,
        enquiryType: q.enquiryType,
        enquiryDate: q.enquiryDate,
        closingMessage: q.closingMessage,
        salesCoordinatorName: q.salesCoordinatorName,
        salesCoordinatorPhone: q.salesCoordinatorPhone,
        quotationOwnerName: q.quotationOwnerName,
        quotationOwnerPhone: q.quotationOwnerPhone,
        termsMap: q.termsMap,
      };
      saveQuotationEnrichment(q.quotationId, enrichmentToSave);
      if (q.quotationNumber) {
        saveQuotationEnrichment(q.quotationNumber, enrichmentToSave);
      }
    }
  }

  return quotations;
}

export const quotationService = {
  getAll: async (): Promise<Quotation[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.Quotations);
      const list = normalizeArray<Quotation>(response.data);
      return await enrichQuotations(list);
    } catch (error) {
      console.warn("Failed to fetch quotations from backend via apiClient, attempting fallback:", error);
      try {
        let token = sessionStorage.getItem("token") || localStorage.getItem("token");
        if (token) {
          token = token.trim();
          if (token.startsWith('"') && token.endsWith('"')) token = token.slice(1, -1);
        }
        const headers = token ? { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` } : {};
        const fallbackRes = await axios.get(API_ENDPOINTS.Quotations, { headers });
        const list = normalizeArray<Quotation>(fallbackRes.data);
        return await enrichQuotations(list);
      } catch {}
      return [];
    }
  },

  getById: async (id: number): Promise<Quotation> => {
    const response = await apiClient.get<Quotation>(`${API_ENDPOINTS.Quotations}/${id}`);
    const [enriched] = await enrichQuotations([response.data]);
    return enriched || response.data;
  },

  previewReference: async (
    customerId: number,
    enquiryId: number | null,
  ): Promise<QuotationReferencePreview | null> => {
    if (!customerId && (!enquiryId || enquiryId <= 0)) return null;
    try {
      const params: Record<string, number> = {};
      if (customerId > 0) params.customerId = customerId;
      if (enquiryId && enquiryId > 0) params.enquiryId = enquiryId;
      const response = await apiClient.get<QuotationReferencePreview>(
        `${API_ENDPOINTS.Quotations}/preview-reference`,
        { params },
      );
      return response.data;
    } catch {
      return null;
    }
  },

  create: async (payload: Partial<Quotation>): Promise<Quotation> => {
    const response = await apiClient.post<Quotation>(API_ENDPOINTS.Quotations, payload);
    const created = response.data;
    if (created && created.quotationId) {
      const cleanRef = payload.enquiryRef
        ? payload.enquiryRef.match(/(ENQ-[A-Za-z0-9-]+)/i)?.[1] ||
          payload.enquiryRef.split(" - ")[0].trim()
        : null;
      saveQuotationEnrichment(created.quotationId, {
        customerName: payload.customerName,
        enquiryRef: cleanRef,
        enquiryId: payload.enquiryId,
        customerId: payload.customerId,
        subject: payload.subject,
        greeting: payload.greeting,
        introduction: payload.introduction,
      });
      if (created.quotationNumber) {
        saveQuotationEnrichment(created.quotationNumber, {
          customerName: payload.customerName,
          enquiryRef: cleanRef,
          enquiryId: payload.enquiryId,
          customerId: payload.customerId,
          subject: payload.subject,
          greeting: payload.greeting,
          introduction: payload.introduction,
        });
      }
    }
    return created;
  },

  update: async (id: number, payload: Partial<Quotation>): Promise<Quotation | void> => {
    const response = await apiClient.put(`${API_ENDPOINTS.Quotations}/${id}`, payload);
    if (id) {
      const cleanRef = payload.enquiryRef
        ? payload.enquiryRef.match(/(ENQ-[A-Za-z0-9-]+)/i)?.[1] ||
          payload.enquiryRef.split(" - ")[0].trim()
        : null;
      saveQuotationEnrichment(id, {
        customerName: payload.customerName,
        enquiryRef: cleanRef,
        enquiryId: payload.enquiryId,
        customerId: payload.customerId,
        subject: payload.subject,
        greeting: payload.greeting,
        introduction: payload.introduction,
      });
      if (payload.quotationNumber) {
        saveQuotationEnrichment(payload.quotationNumber, {
          customerName: payload.customerName,
          enquiryRef: cleanRef,
          enquiryId: payload.enquiryId,
          customerId: payload.customerId,
          subject: payload.subject,
          greeting: payload.greeting,
          introduction: payload.introduction,
        });
      }
    }
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.Quotations}/${id}`);
  },

  sendEmail: async (
    quotationId: number,
    dto?: SendQuotationEmailDto
  ): Promise<{ message: string; data: QuotationCustomerResponseDto }> => {
    const response = await apiClient.post(
      `${API_ENDPOINTS.Quotations}/${quotationId}/send-email`,
      dto || {},
      { timeout: 120000 }
    );
    return response.data;
  },

  getAllCustomerResponses: async (): Promise<QuotationCustomerResponseDto[]> => {
    const response = await apiClient.get(
      `${API_ENDPOINTS.Quotations}/customer-responses`
    );
    return normalizeArray<QuotationCustomerResponseDto>(response.data);
  },

  getCustomerResponses: async (
    quotationId: number
  ): Promise<QuotationCustomerResponseDto[]> => {
    const response = await apiClient.get(
      `${API_ENDPOINTS.Quotations}/${quotationId}/customer-responses`
    );
    return normalizeArray<QuotationCustomerResponseDto>(response.data);
  },

  getPublicQuotation: async (
    publicResponseId: string
  ): Promise<PublicQuotationResponseDto> => {
    const response = await axios.get<PublicQuotationResponseDto>(
      `${API_ENDPOINTS.Quotations}/public/${publicResponseId}`
    );
    return response.data;
  },

  submitPublicDecision: async (
    publicResponseId: string,
    dto: QuotationCustomerDecisionDto
  ): Promise<{ message: string; data: QuotationCustomerResponseDto }> => {
    const response = await axios.post(
      `${API_ENDPOINTS.Quotations}/public/${publicResponseId}/respond`,
      dto
    );
    return response.data;
  },
};

// ==========================================
// 2. QUOTATION ITEM SERVICE
// ==========================================
function sanitizeQuotationItemPayload(payload: Partial<QuotationItem>): Record<string, any> {
  const body: Record<string, any> = {
    quotationId: Number(payload.quotationId) || 0,
    isAccessory: Boolean(payload.isAccessory),
    itemName: (payload.itemName || "").trim(),
    quantity: Math.max(0.001, Number(payload.quantity) || 1),
    rate: Math.max(0, Number(payload.rate) || 0),
    discountPercentage: Math.max(0, Math.min(100, Number(payload.discountPercentage) || 0)),
    discountAmount: Math.max(0, Number(payload.discountAmount) || 0),
    gstRate: Math.max(0, Math.min(100, Number(payload.gstRate) || 0)),
    taxableAmount: Math.max(0, Number(payload.taxableAmount) || 0),
    taxAmount: Math.max(0, Number(payload.taxAmount) || 0),
    lineTotal: Math.max(0, Number(payload.lineTotal) || 0),
    displayOrder: Number(payload.displayOrder) || 1,
    isActive: payload.isActive ?? true,
    isDeleted: payload.isDeleted ?? false,
  };

  if (payload.quotationItemId && payload.quotationItemId > 0) {
    body.quotationItemId = payload.quotationItemId;
  }
  if (payload.productId != null && Number(payload.productId) > 0) {
    body.productId = Number(payload.productId);
  }
  if (payload.parentQuotationItemId != null && Number(payload.parentQuotationItemId) > 0) {
    body.parentQuotationItemId = Number(payload.parentQuotationItemId);
  }
  if (payload.itemCode) {
    body.itemCode = payload.itemCode;
  }
  if (payload.brand) {
    body.brand = payload.brand;
  }
  if (payload.specification) {
    body.specification = payload.specification;
  }
  if (payload.unitOfMeasurementId != null) {
    body.unitOfMeasurementId = Number(payload.unitOfMeasurementId);
  }

  return body;
}

export const quotationItemService = {
  getAll: async (): Promise<QuotationItem[]> => {
    const response = await apiClient.get(API_ENDPOINTS.QuotationItems);
    return normalizeArray<QuotationItem>(response.data);
  },

  getByQuotation: async (quotationId: number): Promise<QuotationItem[]> => {
    try {
      const response = await apiClient.get(
        `${API_ENDPOINTS.QuotationItems}/by-quotation/${quotationId}`
      );
      return normalizeArray<QuotationItem>(response.data);
    } catch (error) {
      console.warn(`Failed to fetch quotation items for quotation ${quotationId}:`, error);
      return [];
    }
  },

  getById: async (id: number): Promise<QuotationItem> => {
    const response = await apiClient.get<QuotationItem>(`${API_ENDPOINTS.QuotationItems}/${id}`);
    return response.data;
  },

  create: async (payload: Partial<QuotationItem>): Promise<QuotationItem> => {
    const cleanBody = sanitizeQuotationItemPayload(payload);
    const response = await apiClient.post<QuotationItem>(API_ENDPOINTS.QuotationItems, cleanBody);
    return response.data;
  },

  update: async (id: number, payload: Partial<QuotationItem>): Promise<QuotationItem | void> => {
    const cleanBody = sanitizeQuotationItemPayload(payload);
    const response = await apiClient.put(`${API_ENDPOINTS.QuotationItems}/${id}`, cleanBody);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.QuotationItems}/${id}`);
  },
};

// ==========================================
// 3. QUOTATION APPROVAL SERVICE
// ==========================================
export const quotationApprovalService = {
  getAll: async (): Promise<QuotationApproval[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.QuotationApprovals);
      return normalizeArray<QuotationApproval>(response.data);
    } catch (error) {
      console.warn("Failed to fetch quotation approvals:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<QuotationApproval> => {
    const response = await apiClient.get<QuotationApproval>(
      `${API_ENDPOINTS.QuotationApprovals}/${id}`
    );
    return response.data;
  },

  getByQuotation: async (quotationId: number): Promise<QuotationApproval[]> => {
    try {
      const response = await apiClient.get(
        `${API_ENDPOINTS.QuotationApprovals}/quotation/${quotationId}`
      );
      return normalizeArray<QuotationApproval>(response.data);
    } catch (error) {
      console.warn(`Failed to fetch approvals for quotation ${quotationId}:`, error);
      return [];
    }
  },

  requestApproval: async (payload: CreateQuotationApprovalDto): Promise<QuotationApproval> => {
    const response = await apiClient.post<QuotationApproval>(
      API_ENDPOINTS.QuotationApprovals,
      payload
    );
    return response.data;
  },

  decideApproval: async (
    id: number,
    payload: DecideQuotationApprovalDto
  ): Promise<QuotationApproval | void> => {
    const response = await apiClient.put(
      `${API_ENDPOINTS.QuotationApprovals}/${id}/decision`,
      payload
    );
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.QuotationApprovals}/${id}`);
  },
};

// ==========================================
// 4. QUOTATION REVISION SERVICE
// ==========================================
export const quotationRevisionService = {
  getAll: async (): Promise<QuotationRevision[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.QuotationRevisions);
      return normalizeArray<QuotationRevision>(response.data);
    } catch (error) {
      console.warn("Failed to fetch quotation revisions:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<QuotationRevision> => {
    const response = await apiClient.get<QuotationRevision>(
      `${API_ENDPOINTS.QuotationRevisions}/${id}`
    );
    return response.data;
  },

  getByQuotation: async (quotationId: number): Promise<QuotationRevision[]> => {
    try {
      const response = await apiClient.get(
        `${API_ENDPOINTS.QuotationRevisions}/quotation/${quotationId}`
      );
      return normalizeArray<QuotationRevision>(response.data);
    } catch (error) {
      console.warn(`Failed to fetch revisions for quotation ${quotationId}:`, error);
      return [];
    }
  },

  create: async (payload: CreateQuotationRevisionDto): Promise<QuotationRevision> => {
    const response = await apiClient.post<QuotationRevision>(
      API_ENDPOINTS.QuotationRevisions,
      payload
    );
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.QuotationRevisions}/${id}`);
  },
};

// ==========================================
// 5. QUOTATION CHARGE SERVICE
// ==========================================
export const quotationChargeService = {
  getAll: async (): Promise<QuotationCharge[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.QuotationCharges);
      return normalizeArray<QuotationCharge>(response.data);
    } catch (error) {
      console.warn("Failed to fetch quotation charges:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<QuotationCharge> => {
    const response = await apiClient.get<QuotationCharge>(
      `${API_ENDPOINTS.QuotationCharges}/${id}`
    );
    return response.data;
  },

  getByQuotation: async (quotationId: number): Promise<QuotationCharge[]> => {
    try {
      const response = await apiClient.get(
        `${API_ENDPOINTS.QuotationCharges}/quotation/${quotationId}`
      );
      return normalizeArray<QuotationCharge>(response.data);
    } catch (error) {
      console.warn(`Failed to fetch charges for quotation ${quotationId}:`, error);
      return [];
    }
  },

  create: async (payload: CreateQuotationChargeDto): Promise<QuotationCharge> => {
    const response = await apiClient.post<QuotationCharge>(
      API_ENDPOINTS.QuotationCharges,
      payload
    );
    return response.data;
  },

  update: async (
    id: number,
    payload: CreateQuotationChargeDto
  ): Promise<QuotationCharge | void> => {
    const response = await apiClient.put(
      `${API_ENDPOINTS.QuotationCharges}/${id}`,
      payload
    );
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.QuotationCharges}/${id}`);
  },
};

// ==========================================
// 6. QUOTATION DEFAULT SERVICE
// ==========================================
export const quotationDefaultService = {
  getAll: async (): Promise<QuotationDefault[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.QuotationDefaults);
      return normalizeArray<QuotationDefault>(response.data);
    } catch (error) {
      console.warn("Failed to fetch quotation defaults:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<QuotationDefault> => {
    const response = await apiClient.get<QuotationDefault>(
      `${API_ENDPOINTS.QuotationDefaults}/${id}`
    );
    return response.data;
  },

  getDefault: async (): Promise<QuotationDefault | null> => {
    const list = await quotationDefaultService.getAll();
    return list.find((item) => item.isActive && !item.isDeleted) || list[0] || null;
  },

  create: async (payload: Partial<QuotationDefault>): Promise<QuotationDefault> => {
    const response = await apiClient.post<QuotationDefault>(
      API_ENDPOINTS.QuotationDefaults,
      payload
    );
    return response.data;
  },

  update: async (
    id: number,
    payload: Partial<QuotationDefault>
  ): Promise<QuotationDefault | void> => {
    const response = await apiClient.put(
      `${API_ENDPOINTS.QuotationDefaults}/${id}`,
      payload
    );
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.QuotationDefaults}/${id}`);
  },
};

// ==========================================
// 7. COMPANY PROFILE SERVICE
// ==========================================
export const companyProfileService = {
  getAll: async (): Promise<CompanyProfile[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.CompanyProfile);
      return normalizeArray<CompanyProfile>(response.data);
    } catch (error) {
      console.warn("Failed to fetch company profiles:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<CompanyProfile> => {
    const response = await apiClient.get<CompanyProfile>(
      `${API_ENDPOINTS.CompanyProfile}/${id}`
    );
    return response.data;
  },

  getDefaultProfile: async (): Promise<CompanyProfile | null> => {
    const list = await companyProfileService.getAll();
    return list.find((c) => c.isDefault && c.isActive && !c.isDeleted) || list[0] || null;
  },

  create: async (payload: Partial<CompanyProfile>): Promise<CompanyProfile> => {
    const response = await apiClient.post<CompanyProfile>(
      API_ENDPOINTS.CompanyProfile,
      payload
    );
    return response.data;
  },

  update: async (
    id: number,
    payload: Partial<CompanyProfile>
  ): Promise<CompanyProfile | void> => {
    const response = await apiClient.put(
      `${API_ENDPOINTS.CompanyProfile}/${id}`,
      payload
    );
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.CompanyProfile}/${id}`);
  },
};

// ==========================================
// 8. SALES ORDER SERVICE
// ==========================================
export const salesOrderService = {
  getAll: async (): Promise<SalesOrder[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.SalesOrders);
      return normalizeArray<SalesOrder>(response.data);
    } catch (error) {
      console.warn("Failed to fetch sales orders:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<SalesOrder> => {
    const response = await apiClient.get<SalesOrder>(`${API_ENDPOINTS.SalesOrders}/${id}`);
    return response.data;
  },

  getByQuotation: async (quotationId: number): Promise<SalesOrder | null> => {
    // Keep lookup failures visible so conversion never proceeds when existence is unknown.
    const response = await apiClient.get(API_ENDPOINTS.SalesOrders);
    return (
      normalizeArray<SalesOrder>(response.data).find(
        (order) => order.quotationId === quotationId,
      ) || null
    );
  },

  create: async (payload: CreateSalesOrderDto): Promise<SalesOrder | undefined> => {
    const response = await apiClient.post<SalesOrder>(API_ENDPOINTS.SalesOrders, payload);
    return response.data;
  },

  update: async (
    id: number,
    payload: Partial<CreateSalesOrderDto>
  ): Promise<SalesOrder | void> => {
    const response = await apiClient.put(`${API_ENDPOINTS.SalesOrders}/${id}`, payload);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.SalesOrders}/${id}`);
  },

  confirm: async (id: number): Promise<SalesOrder> => {
    const response = await apiClient.post<SalesOrder>(`${API_ENDPOINTS.SalesOrders}/${id}/confirm`);
    return response.data;
  },

  cancel: async (id: number): Promise<SalesOrder> => {
    const response = await apiClient.post<SalesOrder>(`${API_ENDPOINTS.SalesOrders}/${id}/cancel`);
    return response.data;
  },
};

// ==========================================
// 9. SALES ORDER ITEM SERVICE
// ==========================================
export const salesOrderItemService = {
  getAll: async (): Promise<SalesOrderItem[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.SalesOrderItems);
      return normalizeArray<SalesOrderItem>(response.data);
    } catch (error) {
      console.warn("Failed to fetch sales order items:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<SalesOrderItem> => {
    const response = await apiClient.get<SalesOrderItem>(
      `${API_ENDPOINTS.SalesOrderItems}/${id}`
    );
    return response.data;
  },

  getBySalesOrder: async (salesOrderId: number): Promise<SalesOrderItem[]> => {
    try {
      const response = await apiClient.get(
        `${API_ENDPOINTS.SalesOrderItems}/sales-order/${salesOrderId}`
      );
      return normalizeArray<SalesOrderItem>(response.data);
    } catch (error) {
      console.warn(`Failed to fetch items for sales order ${salesOrderId}:`, error);
      return [];
    }
  },

  create: async (payload: CreateSalesOrderItemDto): Promise<SalesOrderItem> => {
    const response = await apiClient.post<SalesOrderItem>(
      API_ENDPOINTS.SalesOrderItems,
      payload
    );
    return response.data;
  },

  update: async (
    id: number,
    payload: Partial<CreateSalesOrderItemDto>
  ): Promise<SalesOrderItem | void> => {
    const response = await apiClient.put(
      `${API_ENDPOINTS.SalesOrderItems}/${id}`,
      payload
    );
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.SalesOrderItems}/${id}`);
  },
};

const PRODUCT_IMAGE_STORAGE_KEY = "isquare_product_images_cache_v1";

export function getProductImageCache(path?: string | null): string | null {
  if (!path || typeof path !== "string") return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  try {
    const raw = localStorage.getItem(PRODUCT_IMAGE_STORAGE_KEY);
    if (raw) {
      const map = JSON.parse(raw);
      const cleanBase = trimmed.replace(/^.*[\\\/]/, "").replace(/\.[^/.]+$/, "");
      return (
        map[trimmed] ||
        map[trimmed.toLowerCase()] ||
        map[cleanBase] ||
        map[cleanBase.toLowerCase()] ||
        map[trimmed.replace(/\s+/g, "-")] ||
        map[trimmed.replace(/\s+/g, "-").toLowerCase()] ||
        map[trimmed.replace(/-/g, " ")] ||
        map[trimmed.replace(/-/g, " ").toLowerCase()] ||
        null
      );
    }
  } catch (e) {
    console.warn("Failed to get product image from cache", e);
  }
  return null;
}

export function saveProductImageCache(path: string, dataUrl: string): void {
  if (!path || !dataUrl) return;
  try {
    const raw = localStorage.getItem(PRODUCT_IMAGE_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[path] = dataUrl;
    map[path.toLowerCase()] = dataUrl;
    localStorage.setItem(PRODUCT_IMAGE_STORAGE_KEY, JSON.stringify(map));
  } catch (e) {
    console.warn("Failed to save product image to cache", e);
  }
}

export function resolveImageUrl(path?: string | null): string | null {
  if (!path || typeof path !== "string") return null;
  const trimmed = path.trim();
  if (!trimmed) return null;

  // 1. Direct usable protocols (http, https, blob:, data:)
  if (/^(?:https?:|blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }

  // Windows local drive paths (e.g. D:\... or C:\...) cannot be loaded as browser image URLs
  if (/^[a-zA-Z]:[\\\/]/.test(trimmed)) {
    return null;
  }

  // 2. Check local product image cache (saved on file upload in Product Master)
  const cached = getProductImageCache(trimmed);
  if (cached) return cached;
  const withPrefix = trimmed.startsWith("/") ? `/images/products${trimmed}` : `/images/products/${trimmed}`;
  const cachedWithPrefix = getProductImageCache(withPrefix);
  if (cachedWithPrefix) return cachedWithPrefix;
  if (cached) {
    return cached;
  }

  // 3. Resolve relative path against backend BaseUrl
  const backendBase = (API_ENDPOINTS?.BaseUrl || "")
    .replace(/\/api\/?$/i, "")
    .replace(/\/+$/, "");

  if (!backendBase) {
    return trimmed;
  }

  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${backendBase}${cleanPath}`;
}

export function resolveProductImage(
  rawImage?: string | null,
  itemCode?: string | null,
  productName?: string | null,
): string {
  const raw = typeof rawImage === "string" ? rawImage.trim() : "";
  if (raw) {
    const resolved = resolveImageUrl(raw);
    if (resolved) return resolved;
  }

  const cleanCode =
    typeof itemCode === "string" && itemCode.trim() && itemCode.trim() !== "—"
      ? itemCode.trim()
      : "";
  const cleanName = typeof productName === "string" ? productName.trim() : "";
  const namePrefix = cleanName ? cleanName.split(/\s+/)[0]?.trim() || "" : "";

  return (
    (raw ? getProductImageCache(raw) : null) ||
    (cleanCode ? getProductImageCache(cleanCode) : null) ||
    (cleanCode ? getProductImageCache(cleanCode.replace(/\s+/g, "-")) : null) ||
    (cleanCode ? getProductImageCache(cleanCode.replace(/-/g, " ")) : null) ||
    (namePrefix ? getProductImageCache(namePrefix) : null) ||
    (namePrefix ? getProductImageCache(namePrefix.replace(/\s+/g, "-")) : null) ||
    (cleanName ? getProductImageCache(cleanName) : null) ||
    (cleanCode
      ? getProductImageCache(`/images/products/${cleanCode.replace(/\s+/g, "-")}.png`)
      : null) ||
    ""
  );
}

const PRODUCT_UOM_STORAGE_KEY = "isquare_product_uom_cache_v1";
const PRODUCT_META_STORAGE_KEY = "isquare_product_meta_cache_v1";

export interface ProductMetaData {
  uom?: string | null;
  purchaseRate?: number | null;
  profitPercentage?: number | null;
  stock?: number | null;
}

export function getAllProductMeta(): Record<string, ProductMetaData> {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(PRODUCT_META_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn("Failed to get product meta cache", e);
    return {};
  }
}

export function saveProductMeta(key: string | number, meta: ProductMetaData): void {
  if (!key || !meta || typeof window === "undefined" || typeof window.localStorage === "undefined") return;
  try {
    const all = getAllProductMeta();
    const str = String(key).trim();
    all[str] = { ...(all[str] || {}), ...meta };
    all[str.toLowerCase()] = { ...(all[str.toLowerCase()] || {}), ...meta };
    window.localStorage.setItem(PRODUCT_META_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {
    console.warn("Failed to save product meta to cache", e);
  }
}

export function getProductMeta(id?: string | number | null, fallback?: any): ProductMetaData | null {
  const all = getAllProductMeta();
  if (id != null) {
    const str = String(id).trim();
    if (all[str]) return all[str];
    if (all[str.toLowerCase()]) return all[str.toLowerCase()];
  }
  if (fallback) {
    if (fallback.productId && all[String(fallback.productId)]) {
      return all[String(fallback.productId)];
    }
    if (fallback.itemCode) {
      const code = String(fallback.itemCode).trim();
      if (all[code]) return all[code];
      if (all[code.toLowerCase()]) return all[code.toLowerCase()];
    }
    if (fallback.productName) {
      const name = String(fallback.productName).trim();
      if (all[name]) return all[name];
      if (all[name.toLowerCase()]) return all[name.toLowerCase()];
    }
  }
  return null;
}

export function getAllProductUoms(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PRODUCT_UOM_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn("Failed to get product UOM cache", e);
    return {};
  }
}

export function saveProductUom(key: string | number, uom: string): void {
  if (!key || !uom) return;
  try {
    const all = getAllProductUoms();
    const str = String(key).trim();
    all[str] = uom.trim();
    all[str.toLowerCase()] = uom.trim();
    localStorage.setItem(PRODUCT_UOM_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {
    console.warn("Failed to save product UOM to cache", e);
  }
}

export function getProductUom(id?: string | number | null, fallback?: any): string | null {
  const all = getAllProductUoms();
  if (id != null) {
    const str = String(id).trim();
    if (all[str]) return all[str];
    if (all[str.toLowerCase()]) return all[str.toLowerCase()];
  }
  if (fallback) {
    if (fallback.productId && all[String(fallback.productId)]) {
      return all[String(fallback.productId)];
    }
    if (fallback.itemCode) {
      const code = String(fallback.itemCode).trim();
      if (all[code]) return all[code];
      if (all[code.toLowerCase()]) return all[code.toLowerCase()];
    }
    if (fallback.productName) {
      const name = String(fallback.productName).trim();
      if (all[name]) return all[name];
      if (all[name.toLowerCase()]) return all[name.toLowerCase()];
    }
    if (fallback.unitName) return fallback.unitName;
    if (fallback.uom) return fallback.uom;
  }
  return null;
}

export function resolveUomId(uomText: string): number {
  const trimmed = (uomText || "").trim().toLowerCase();
  if (!trimmed) return 1;
  const match = STANDARD_UOMS.find(
    (u) =>
      u.name.toLowerCase() === trimmed ||
      u.code.toLowerCase() === trimmed ||
      (u.name.toLowerCase() + "s") === trimmed ||
      (u.name.toLowerCase() + "es") === trimmed ||
      (trimmed === "meters" || trimmed === "meter" ? u.code === "MTR" : false) ||
      (trimmed === "liters" || trimmed === "litres" || trimmed === "litre" || trimmed === "liter" ? u.code === "LTR" : false) ||
      (trimmed === "pieces" || trimmed === "piece" ? u.code === "PCS" : false) ||
      (trimmed === "kilograms" || trimmed === "kilogram" ? u.code === "KG" : false)
  );
  return match ? match.id : 1;
}

export function mapProductFromApi(raw: any): Product {
  if (!raw || typeof raw !== "object") {
    return {
      productId: 0,
      itemCode: "",
      productName: "",
      brand: "",
      specification: "",
      unitOfMeasurementId: 1,
      standardRate: 0,
      gstRate: 18,
      isActive: true,
      isDeleted: false,
    };
  }

  const productId = Number(raw.productId ?? raw.ProductId ?? raw.id ?? raw.Id ?? 0);
  const itemCode = (raw.itemCode ?? raw.ItemCode ?? raw.code ?? raw.Code ?? "") || "";
  const productName = (raw.productName ?? raw.ProductName ?? raw.name ?? raw.Name ?? "") || "";
  const brand = (raw.brand ?? raw.Brand ?? "") || "";
  const rawCategoryId = raw.productCategoryId ?? raw.ProductCategoryId;
  const productCategoryId =
    rawCategoryId != null && !isNaN(Number(rawCategoryId)) && Number(rawCategoryId) > 0
      ? Number(rawCategoryId)
      : null;
  const rawCategoryName = raw.categoryName ?? raw.CategoryName;
  const categoryName =
    rawCategoryName != null && String(rawCategoryName).trim() !== ""
      ? String(rawCategoryName).trim()
      : null;
  const rawModel = raw.model ?? raw.Model;
  const model = rawModel != null && String(rawModel).trim() !== "" ? String(rawModel).trim() : null;
  const rawSize = raw.size ?? raw.Size;
  const size = rawSize != null && String(rawSize).trim() !== "" ? String(rawSize).trim() : null;
  const specification =
    (raw.specification ?? raw.Specification ?? raw.description ?? raw.Description ?? "") || "";
  const rawUom = raw.unitOfMeasurementId ?? raw.UnitOfMeasurementId;
  const unitOfMeasurementId = rawUom != null && !isNaN(Number(rawUom)) ? Number(rawUom) : 1;

  const cachedMeta = getProductMeta(productId, { itemCode, productName });

  const rawUnitName =
    raw.unitName ??
    raw.UnitName ??
    raw.unitOfMeasurement ??
    raw.UnitOfMeasurement ??
    raw.defaultUom ??
    raw.DefaultUom ??
    raw.defaultUOM ??
    raw.DefaultUOM ??
    raw.unitOfMeasure ??
    raw.UnitOfMeasure ??
    raw.uomName ??
    raw.UomName ??
    raw.uom ??
    raw.Uom ??
    null;
  const unitName =
    (rawUnitName != null && String(rawUnitName).trim() !== "" ? String(rawUnitName).trim() : null) ||
    cachedMeta?.uom ||
    getProductUom(productId, { itemCode, productName }) ||
    STANDARD_UOMS.find((u) => u.id === unitOfMeasurementId)?.name ||
    "Nos";
  const rawRate = raw.standardRate ?? raw.StandardRate ?? raw.rate ?? raw.Rate;
  const standardRate = rawRate != null && !isNaN(Number(rawRate)) ? Number(rawRate) : 0;
  const rawGst = raw.gstRate ?? raw.GstRate ?? raw.gst ?? raw.Gst;
  const gstRate = rawGst != null && !isNaN(Number(rawGst)) ? Number(rawGst) : 18;
  const isActive = raw.isActive ?? raw.IsActive ?? true;
  const isDeleted = raw.isDeleted ?? raw.IsDeleted ?? false;
  const productImage =
    raw.productImageUrl ??
    raw.ProductImageUrl ??
    raw.productImage ??
    raw.ProductImage ??
    raw.productImagePath ??
    raw.ProductImagePath ??
    raw.imageUrl ??
    raw.ImageUrl ??
    raw.image ??
    raw.Image ??
    raw.imagePath ??
    raw.ImagePath ??
    null;

  const resolved = resolveImageUrl(productImage);

  const rawHsn = raw.hsnCode ?? raw.HsnCode ?? raw.hsn ?? raw.Hsn;
  const hsnCode = rawHsn != null ? String(rawHsn).trim() : null;

  const parseSafeNumeric = (val: any): number | null => {
    if (val == null) return null;
    if (typeof val === "number") return isNaN(val) ? null : val;
    if (typeof val === "string") {
      const cleaned = val.replace(/[^0-9.-]/g, "").trim();
      if (!cleaned || cleaned === "-" || cleaned === "." || cleaned === "-.") return null;
      const num = Number(cleaned);
      return isNaN(num) ? null : num;
    }
    return null;
  };

  const rawPurchaseRate =
    raw.purchaseRate ??
    raw.PurchaseRate ??
    raw.purchaserate ??
    raw.PURCHASERATE ??
    raw.purchase_rate ??
    raw.Purchase_Rate ??
    raw.purchasePrice ??
    raw.PurchasePrice ??
    raw.buyingPrice ??
    raw.BuyingPrice ??
    raw.costPrice ??
    raw.CostPrice ??
    raw.cost ??
    raw.Cost;
  const parsedPR = parseSafeNumeric(rawPurchaseRate);
  const purchaseRate = parsedPR != null ? parsedPR : (cachedMeta?.purchaseRate ?? null);

  const rawProfit =
    raw.profitPercentage ??
    raw.ProfitPercentage ??
    raw.profit_percentage ??
    raw.Profit_Percentage ??
    raw.profitpercentage ??
    raw.PROFITPERCENTAGE ??
    raw.profitPercent ??
    raw.ProfitPercent ??
    raw.profit ??
    raw.Profit ??
    raw.profitMargin ??
    raw.ProfitMargin ??
    raw.margin ??
    raw.Margin;
  const parsedProfit = parseSafeNumeric(rawProfit);
  const profitPercentage = parsedProfit != null ? parsedProfit : (cachedMeta?.profitPercentage ?? null);

  const rawStock =
    raw.stock ??
    raw.Stock ??
    raw.STOCK ??
    raw.stockQty ??
    raw.StockQty ??
    raw.stockQuantity ??
    raw.StockQuantity ??
    raw.availableStock ??
    raw.AvailableStock;
  const parsedStock = parseSafeNumeric(rawStock);
  const stock =
    parsedStock != null
      ? Math.round(parsedStock)
      : cachedMeta?.stock != null
      ? Math.round(cachedMeta.stock)
      : null;

  const trackStockRaw = raw.trackStock ?? raw.TrackStock;
  const trackStock = trackStockRaw === undefined || trackStockRaw === null ? true : Boolean(trackStockRaw);
  const rawMinStock = raw.minStock ?? raw.MinStock;
  const parsedMinStock = parseSafeNumeric(rawMinStock);
  const minStock = parsedMinStock != null ? Math.round(parsedMinStock) : null;
  const rawReservedStock = raw.reservedStock ?? raw.ReservedStock;
  const parsedReservedStock = parseSafeNumeric(rawReservedStock);
  const reservedStock = parsedReservedStock != null ? Math.max(0, Math.round(parsedReservedStock)) : 0;
  const rawAvailableStock = raw.availableStock ?? raw.AvailableStock;
  const parsedAvailableStock = parseSafeNumeric(rawAvailableStock);
  const availableStock =
    parsedAvailableStock != null
      ? Math.max(0, Math.round(parsedAvailableStock))
      : trackStock
        ? Math.max(0, (stock ?? 0) - reservedStock)
        : 0;

  return {
    productId,
    itemCode,
    productName,
    brand,
    productCategoryId,
    categoryName,
    model,
    size,
    specification,
    unitOfMeasurementId,
    unitName,
    uom: unitName,
    standardRate,
    gstRate,
    hsnCode: hsnCode || null,
    purchaseRate,
    profitPercentage,
    profit: profitPercentage,
    stock,
    reservedStock,
    availableStock,
    trackStock,
    minStock,
    isActive: Boolean(isActive),
    isDeleted: Boolean(isDeleted),
    productImage: productImage || null,
    productImageUrl: resolved || productImage || null,
    productImagePath: productImage || null,
    imageUrl: resolved || productImage || null,
  };
}

// ==========================================
// 10. PRODUCT SERVICE
// ==========================================
export const productService = {
  getAll: async (): Promise<Product[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.Products);
      const rawList = normalizeArray<any>(response.data);
      return rawList.map(mapProductFromApi).filter((p) => !p.isDeleted);
    } catch (error) {
      console.warn("Failed to fetch products:", error);
      return [];
    }
  },

  getById: async (id: number): Promise<Product> => {
    const response = await apiClient.get<Product>(`${API_ENDPOINTS.Products}/${id}`);
    const raw = (response.data as any)?.data ?? (response.data as any)?.result ?? response.data;
    return mapProductFromApi(raw);
  },

  uploadImage: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<{ imagePath?: string; ImagePath?: string }>(
      `${API_ENDPOINTS.Products}/upload-image`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return response.data?.imagePath || response.data?.ImagePath || "";
  },

  create: async (payload: Partial<Product>): Promise<Product> => {
    const img =
      payload.productImage ??
      payload.productImagePath ??
      payload.imageUrl ??
      null;
    const body: Record<string, any> = {
      productName: payload.productName?.trim() || "",
      itemCode: payload.itemCode?.trim() || null,
      brand: payload.brand?.trim() || null,
      productCategoryId:
        payload.productCategoryId != null && Number(payload.productCategoryId) > 0
          ? Number(payload.productCategoryId)
          : null,
      model: payload.model?.trim() || null,
      size: payload.size?.trim() || null,
      specification: payload.specification?.trim() || null,
      unitOfMeasurementId:
        payload.unitOfMeasurementId != null ? Number(payload.unitOfMeasurementId) : 1,
      standardRate: Number(payload.standardRate) || 0,
      gstRate: Number(payload.gstRate) || 0,
      productImage: img ? img.trim() : null,
      productImagePath: img ? img.trim() : null,
      hsnCode: payload.hsnCode != null && payload.hsnCode.trim() !== "" ? payload.hsnCode.trim() : null,
      purchaseRate:
        payload.purchaseRate != null && !isNaN(Number(payload.purchaseRate))
          ? Number(payload.purchaseRate)
          : null,
      profitPercentage:
        payload.profitPercentage != null && !isNaN(Number(payload.profitPercentage))
          ? Number(payload.profitPercentage)
          : payload.profit != null && !isNaN(Number(payload.profit))
            ? Number(payload.profit)
            : null,
      stock:
        payload.stock != null && !isNaN(Number(payload.stock))
          ? Math.round(Number(payload.stock))
          : null,
      trackStock: payload.trackStock ?? true,
      minStock:
        payload.minStock != null && !isNaN(Number(payload.minStock))
          ? Math.round(Number(payload.minStock))
          : null,
      isActive: payload.isActive ?? true,
      isDeleted: payload.isDeleted ?? false,
    };
    const response = await apiClient.post<Product>(API_ENDPOINTS.Products, body);
    const raw = (response.data as any)?.data ?? (response.data as any)?.result ?? response.data;
    const createdProduct = mapProductFromApi(raw);
    const uomToSave = payload.unitName || payload.uom;
    const metaToSave: ProductMetaData = {
      uom: uomToSave || undefined,
      purchaseRate: payload.purchaseRate,
      profitPercentage: payload.profitPercentage,
      stock: payload.stock,
    };
    if (createdProduct.productId) {
      if (uomToSave) saveProductUom(createdProduct.productId, uomToSave);
      saveProductMeta(createdProduct.productId, metaToSave);
    }
    if (createdProduct.itemCode) {
      if (uomToSave) saveProductUom(createdProduct.itemCode, uomToSave);
      saveProductMeta(createdProduct.itemCode, metaToSave);
    }
    if (createdProduct.productName) {
      if (uomToSave) saveProductUom(createdProduct.productName, uomToSave);
      saveProductMeta(createdProduct.productName, metaToSave);
    }
    if (uomToSave) {
      createdProduct.unitName = uomToSave;
      createdProduct.uom = uomToSave;
    }
    if (payload.purchaseRate !== undefined && payload.purchaseRate !== null) createdProduct.purchaseRate = payload.purchaseRate;
    if (payload.profitPercentage !== undefined && payload.profitPercentage !== null) createdProduct.profitPercentage = payload.profitPercentage;
    if (payload.stock !== undefined && payload.stock !== null) createdProduct.stock = payload.stock;
    return createdProduct;
  },

  update: async (id: number, payload: Partial<Product>): Promise<Product | void> => {
    const uomToSave = payload.unitName || payload.uom;
    const metaToSave: ProductMetaData = {
      uom: uomToSave || undefined,
      purchaseRate: payload.purchaseRate,
      profitPercentage: payload.profitPercentage,
      stock: payload.stock,
    };
    if (id) {
      if (uomToSave) saveProductUom(id, uomToSave);
      saveProductMeta(id, metaToSave);
    }
    if (payload.itemCode) {
      if (uomToSave) saveProductUom(payload.itemCode, uomToSave);
      saveProductMeta(payload.itemCode, metaToSave);
    }
    if (payload.productName) {
      if (uomToSave) saveProductUom(payload.productName, uomToSave);
      saveProductMeta(payload.productName, metaToSave);
    }
    const img =
      payload.productImage !== undefined
        ? payload.productImage
        : payload.productImagePath !== undefined
          ? payload.productImagePath
          : payload.imageUrl;
    const body: Record<string, any> = {
      productId: id,
      productName: payload.productName?.trim() || "",
      itemCode: payload.itemCode != null ? payload.itemCode.trim() : "",
      brand: payload.brand?.trim() || null,
      productCategoryId:
        payload.productCategoryId !== undefined
          ? payload.productCategoryId != null && Number(payload.productCategoryId) > 0
            ? Number(payload.productCategoryId)
            : null
          : undefined,
      model:
        payload.model !== undefined
          ? payload.model != null && payload.model.trim() !== ""
            ? payload.model.trim()
            : null
          : undefined,
      size:
        payload.size !== undefined
          ? payload.size != null && payload.size.trim() !== ""
            ? payload.size.trim()
            : null
          : undefined,
      specification: payload.specification?.trim() || null,
      unitOfMeasurementId:
        payload.unitOfMeasurementId != null ? Number(payload.unitOfMeasurementId) : 1,
      standardRate: Number(payload.standardRate) || 0,
      gstRate: Number(payload.gstRate) || 0,
      hsnCode:
        payload.hsnCode !== undefined
          ? payload.hsnCode != null && payload.hsnCode.trim() !== ""
            ? payload.hsnCode.trim()
            : null
          : undefined,
      purchaseRate:
        payload.purchaseRate !== undefined
          ? payload.purchaseRate != null && !isNaN(Number(payload.purchaseRate))
            ? Number(payload.purchaseRate)
            : null
          : undefined,
      profitPercentage:
        payload.profitPercentage !== undefined
          ? payload.profitPercentage != null && !isNaN(Number(payload.profitPercentage))
            ? Number(payload.profitPercentage)
            : payload.profit != null && !isNaN(Number(payload.profit))
              ? Number(payload.profit)
              : null
          : undefined,
      stock:
        payload.stock !== undefined
          ? payload.stock != null && !isNaN(Number(payload.stock))
            ? Math.round(Number(payload.stock))
            : null
          : undefined,
      trackStock: payload.trackStock !== undefined ? payload.trackStock : true,
      minStock:
        payload.minStock !== undefined
          ? payload.minStock != null && !isNaN(Number(payload.minStock))
            ? Math.round(Number(payload.minStock))
            : null
          : undefined,
      isActive: payload.isActive ?? true,
      isDeleted: payload.isDeleted ?? false,
    };
    if (img !== undefined) {
      body.productImage = img ? img.trim() : null;
      body.productImagePath = img ? img.trim() : null;
    }
    const response = await apiClient.put(`${API_ENDPOINTS.Products}/${id}`, body);
    const raw = (response.data as any)?.data ?? (response.data as any)?.result ?? response.data;
    const updated = raw ? mapProductFromApi(raw) : undefined;
    if (updated) {
      if (uomToSave) {
        updated.unitName = uomToSave;
        updated.uom = uomToSave;
      }
      if (payload.purchaseRate !== undefined && payload.purchaseRate !== null) updated.purchaseRate = payload.purchaseRate;
      if (payload.profitPercentage !== undefined && payload.profitPercentage !== null) updated.profitPercentage = payload.profitPercentage;
      if (payload.stock !== undefined && payload.stock !== null) updated.stock = payload.stock;
    }
    return updated;
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`${API_ENDPOINTS.Products}/${id}`);
  },
};

// ==========================================
// 11. REUSED MASTERS (CUSTOMERS & PAYMENT TERMS)
// ==========================================
export const masterDataService = {
  getCustomers: async (): Promise<Customer[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.Customer);
      return normalizeArray<Customer>(response.data);
    } catch (error) {
      console.warn("Failed to fetch customers:", error);
      return [];
    }
  },

  getPaymentTerms: async (): Promise<PaymentTerm[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.PaymentTerms);
      return normalizeArray<PaymentTerm>(response.data);
    } catch (error) {
      console.warn("Failed to fetch payment terms:", error);
      return [];
    }
  },

  getEnquiries: async (): Promise<any[]> => {
    try {
      const endpoint =
        API_ENDPOINTS.Enquiry ||
        API_ENDPOINTS.Enquiries ||
        `${API_ENDPOINTS.BaseUrl}/Enquiry`;
      const response = await apiClient.get<any>(endpoint);
      return normalizeArray<any>(response.data);
    } catch (error) {
      console.warn("Failed to fetch enquiries:", error);
      return [];
    }
  },

  getUnitOfMeasures: async (): Promise<{ id: number; name: string; code?: string }[]> => {
    try {
      const uoms = await getAllUnitOfMeasures();
      const active = (uoms || [])
        .filter((u) => u.unitOfMeasureIsActive && !u.unitOfMeasureIsDeleted)
        .map((u) => ({
          id: u.unitOfMeasureId,
          name: u.unitOfMeasureName,
          code: u.unitOfMeasureCode,
        }));
      if (active.length > 0) return active;
    } catch (error) {
      console.warn("Failed to fetch unit of measures from Enquiry Master API:", error);
    }
    return STANDARD_UOMS;
  },
};

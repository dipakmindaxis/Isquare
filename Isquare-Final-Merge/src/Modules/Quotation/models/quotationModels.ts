export interface Quotation {
  quotationId: number;
  quotationNumber?: string | null;
  customerId: number;
  customerName?: string | null;
  enquiryId?: number | null;
  enquiryRef?: string | null;
  quotationDate?: string | null;
  revisionNumber: number;
  status?: string | null; // "Draft" | "Sent" | "Approved" | "Won" | "Lost" | "Revised"
  approvalStatus?: string | null; // "Pending" | "Approved" | "Rejected"
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  freightCharges: number;
  installationCharges: number;
  otherCharges: number;
  grandTotal: number;
  deliveryPeriod?: string | null;
  paymentTermId?: number | null;
  paymentTermsName?: string | null;
  warranty?: string | null;
  validUntil?: string | null;
  termsAndConditions?: string | null;
  subject?: string | null;
  greeting?: string | null;
  introduction?: string | null;
  isActive: boolean;
  isDeleted: boolean;
  items?: QuotationItem[];
  charges?: QuotationCharge[];
  contactPersonId?: number | null;
  contactPerson?: string | null;
  closingMessage?: string | null;
  enquiryType?: string | null;
  enquiryDate?: string | null;
  customerGstin?: string | null;
  salesCoordinatorName?: string | null;
  salesCoordinatorPhone?: string | null;
  quotationOwnerName?: string | null;
  quotationOwnerPhone?: string | null;
  directorId?: number | null;
  directorName?: string | null;
  salesExecutiveId?: number | null;
  salesExecutiveName?: string | null;
  termsMap?: Record<string, string>;
}

export interface QuotationReferencePreview {
  quotationNumber: string;
  directorId: number;
  directorName: string;
  prefix: string;
  nextSequence: number;
  year: number;
}

export interface QuotationItem {
  quotationItemId: number;
  quotationId: number;
  productId?: number | null;
  parentQuotationItemId?: number | null;
  isAccessory: boolean;
  itemCode?: string | null;
  itemName: string;
  brand?: string | null;
  specification?: string | null;
  quantity: number;
  reservedQty?: number;
  dispatchedQty?: number;
  unitOfMeasurementId?: number | null;
  unitName?: string | null;
  rate: number;
  discountPercentage: number;
  discountAmount: number;
  gstRate: number;
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
  displayOrder: number;
  isActive: boolean;
  isDeleted: boolean;
  accessories?: QuotationItem[];
  imageUrl?: string | null;
  customImageUrl?: string | null;
  hasCustomImage?: boolean;
  productImage?: string | null;
  productImageUrl?: string | null;
  productImagePath?: string | null;
  hasCustomSpecification?: boolean;
  hsnCode?: string | null;
  purchaseRate?: number | null;
  profitPercentage?: number | null;
  profit?: number | null;
  stock?: number | null;
  trackStock?: boolean;
  minStock?: number | null;
  isCustom?: boolean;
}

export interface QuotationCharge {
  quotationChargeId: number;
  quotationId: number;
  chargeName: string;
  description?: string | null;
  chargeType: "Fixed" | "Percentage";
  chargeAmount: number;
  taxRate: number;
  taxAmount?: number;
  totalAmount?: number;
  isTaxable: boolean;
  isActive: boolean;
}

export interface CreateQuotationChargeDto {
  quotationId: number;
  chargeName: string;
  description?: string | null;
  chargeType: "Fixed" | "Percentage";
  chargeAmount: number;
  taxRate: number;
  isTaxable: boolean;
}

export interface QuotationApproval {
  quotationApprovalId: number;
  quotationId: number;
  quotationNumber?: string | null;
  approvalStatus?: string | null;
  approvalReason?: string | null;
  requestedBy?: string | null;
  requestedAt?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  approverComments?: string | null;
}

export interface CreateQuotationApprovalDto {
  quotationId: number;
  approvalReason?: string | null;
}

export interface DecideQuotationApprovalDto {
  decision: "Approved" | "Rejected";
  approverComments?: string | null;
}

export interface QuotationRevision {
  quotationRevisionId: number;
  quotationId: number;
  revisionNumber: string | number;
  revisionReason?: string | null;
  revisedBy?: string | null;
  revisionDate?: string | null;
  quotationNumber?: string | null;
  customerId?: number | null;
  customerName?: string | null;
  enquiryId?: number | null;
  quotationDate?: string | null;
  quotationStatus?: string | null;
  subtotal?: number;
  discountAmount?: number;
  taxableAmount?: number;
  taxAmount?: number;
  freightCharges?: number;
  installationCharges?: number;
  otherCharges?: number;
  grandTotal?: number;
  deliveryPeriod?: string | null;
  paymentTermId?: number | null;
  warranty?: string | null;
  validUntil?: string | null;
  termsAndConditions?: string | null;
}

export interface CreateQuotationRevisionDto {
  quotationId: number;
  revisionReason: string;
}

export interface QuotationDefault {
  quotationDefaultId: number;
  defaultDeliveryPeriod: string;
  paymentTermId?: number | null;
  paymentTermName?: string | null;
  standardWarranty: string;
  quotationValidity: string;
  standardTermsAndConditions?: string | null;
  companyName?: string | null;
  gstNumber?: string | null;
  companyAddress?: string | null;
  companyLogoPath?: string | null;
  contactNumber1?: string | null;
  contactNumber2?: string | null;
  email?: string | null;
  panNumber?: string | null;
  isActive: boolean;
  isDeleted: boolean;
}

export interface CompanyProfile {
  companyProfileId: number;
  companyName: string;
  legalName?: string | null;
  gstin?: string | null;
  pan?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pinCode?: string | null;
  country?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  logoPath?: string | null;
  bankName?: string | null;
  accountHolderName?: string | null;
  accountNumber?: string | null;
  ifscCode?: string | null;
  branchName?: string | null;
  accountType?: string | null;
  isDefault: boolean;
  isActive: boolean;
  isDeleted: boolean;
}

export interface SalesOrder {
  salesOrderId: number;
  salesOrderNumber?: string | null;
  quotationId?: number | null;
  quotationNumber?: string | null;
  customerId: number;
  customerName?: string | null;
  orderDate?: string | null;
  expectedDeliveryDate?: string | null;
  orderStatus?: string | null;
  isStockReserved?: boolean;
  subtotal?: number;
  discountAmount?: number;
  taxableAmount?: number;
  taxAmount?: number;
  freightCharges?: number;
  otherCharges?: number;
  grandTotal?: number;
  paymentTerms?: string | null;
  deliveryAddress?: string | null;
  remarks?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  items?: SalesOrderItem[];
}

export interface CreateSalesOrderDto {
  quotationId?: number | null;
  customerId: number;
  expectedDeliveryDate?: string | null;
  paymentTerms?: string | null;
  deliveryAddress?: string | null;
  remarks?: string | null;
}

export interface SalesOrderItem {
  salesOrderItemId: number;
  salesOrderId: number;
  productId?: number | null;
  parentSalesOrderItemId?: number | null;
  isAccessory: boolean;
  itemCode?: string | null;
  itemName: string;
  brand?: string | null;
  specification?: string | null;
  quantity: number;
  reservedQty?: number;
  dispatchedQty?: number;
  unitOfMeasurement?: string | null; // string in SalesOrderItem
  rate: number;
  discountPercentage: number;
  discountAmount?: number;
  gstRate: number;
  taxableAmount?: number;
  taxAmount?: number;
  lineTotal?: number;
  displayOrder: number;
  isActive: boolean;
  isDeleted: boolean;
  accessories?: SalesOrderItem[];
}

export interface CreateSalesOrderItemDto {
  salesOrderId: number;
  productId?: number | null;
  parentSalesOrderItemId?: number | null;
  isAccessory?: boolean;
  itemCode?: string | null;
  itemName: string;
  brand?: string | null;
  specification?: string | null;
  quantity: number;
  reservedQty?: number;
  dispatchedQty?: number;
  unitOfMeasurement?: string | null;
  rate: number;
  discountPercentage?: number;
  gstRate?: number;
  displayOrder?: number;
}

export interface Product {
  productId: number;
  itemCode?: string | null;
  productName: string;
  brand?: string | null;
  productCategoryId?: number | null;
  categoryName?: string | null;
  model?: string | null;
  size?: string | null;
  specification?: string | null;
  unitOfMeasurementId?: number | null;
  unitName?: string | null;
  uom?: string | null;
  standardRate: number;
  gstRate: number;
  isActive: boolean;
  isDeleted: boolean;
  imageUrl?: string | null;
  image?: string | null;
  imagePath?: string | null;
  productImage?: string | null;
  productImageUrl?: string | null;
  productImagePath?: string | null;
  hsnCode?: string | null;
  purchaseRate?: number | null;
  profitPercentage?: number | null;
  profit?: number | null;
  stock?: number | null;
  reservedStock?: number;
  availableStock?: number;
  trackStock?: boolean;
  minStock?: number | null;
  isCustom?: boolean;
}


export interface ProductImportRow {
  rowIndex: number;
  itemCode?: string;
  productName: string;
  categoryName?: string;
  productCategoryId?: number;
  brand?: string;
  model?: string;
  size?: string;
  specification?: string;
  defaultUom?: string;
  unitOfMeasurementId?: number;
  standardRate: number;
  gstRate: number;
  hsnCode?: string;
  purchaseRate?: number | null;
  profitPercentage?: number | null;
  stock?: number | null;
  productImage?: string;
  imageDataUrl?: string;
  isExisting?: boolean;
  existingProductId?: number;
  isValid: boolean;
  validationErrors: string[];
}

export interface ProductImportError {
  rowNumber: number;
  itemCode?: string;
  productName?: string;
  errorMessage: string;
}

export interface ProductImportResult {
  totalRecords: number;
  successCount: number;
  duplicateCount: number;
  failedCount: number;
  errors: ProductImportError[];
  importedProducts: Product[];
  message?: string;
  imagesExtracted?: number;
  missingImages?: string[];
  success?: boolean;
  importedCount?: number;
}

export interface SendQuotationEmailDto {
  customerEmail?: string;
  subject?: string;
  message?: string;
  expiryDays?: number;
  htmlBody?: string;
  pdfBase64?: string;
  pdfFileName?: string;
}

export interface QuotationCustomerDecisionDto {
  decision: "Accepted" | "Rejected";
  customerRemarks?: string;
}

export interface QuotationCustomerResponseDto {
  quotationCustomerResponseId: number;
  quotationId: number;
  customerEmail: string;
  publicResponseId: string;
  revisionNumber: number;
  responseStatus: "Pending" | "Accepted" | "Rejected" | string;
  createdAt: string;
  emailSentAt?: string | null;
  expiresAt: string;
  respondedAt?: string | null;
  customerRemarks?: string | null;
  isRevoked: boolean;
  publicUrl?: string | null;
}

export interface PublicQuotationResponseDto {
  publicResponseId: string;
  quotationId: number;
  quotationNumber: string;
  quotationDate: string;
  validUntil?: string | null;
  revisionNumber: number;
  quotationStatus: string;
  responseStatus: "Pending" | "Accepted" | "Rejected" | string;
  customerEmail: string;
  emailSentAt?: string | null;
  expiresAt: string;
  respondedAt?: string | null;
  customerRemarks?: string | null;
  isExpired: boolean;
  isRevoked: boolean;
  customerId: number;
  customerName: string;
  customerPhone?: string | null;
  customerGstin?: string | null;
  customerAddress?: string | null;
  companyName: string;
  companyLegalName?: string | null;
  companyAddress?: string | null;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyGstin?: string | null;
  companyLogoPath?: string | null;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  freightCharges: number;
  installationCharges: number;
  otherCharges: number;
  grandTotal: number;
  deliveryPeriod?: string | null;
  paymentTermsName?: string | null;
  warranty?: string | null;
  termsAndConditions?: string | null;
  items: QuotationItem[];
  charges: QuotationCharge[];
}

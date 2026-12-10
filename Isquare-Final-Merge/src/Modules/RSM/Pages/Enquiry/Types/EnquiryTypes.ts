export interface EnquiryDto {
  enquiryId: number;
  enquiryNumber: string;
  enquiryDate: string;
  
  enquiryTypeId: number;
  enquiryTypeName?: string;
  enquirySourceId: number;
  enquirySourceName?: string;
  
  customerId: number;
  customerName?: string;
  customerCode?: string;

  contactId?: number;
  contactName?: string;
  departmentName?: string;
  designation?: string;
  contactMobile?: string;
  contactEmail?: string;

  productCategoryId: number;
  productCategoryName?: string;
  requirementSubject: string;
  customerRequirement: string;
  requiredQuantity?: number;
  unitOfMeasureId?: number;
  unitOfMeasureName?: string;
  deliveryTimeline?: string;
  placeOfSupplyId?: number;
  placeOfSupplyName?: string;
  technicalSpecificationNotes?: string;

  expectedOrderValue?: number;
  currencyId?: number;
  currencyCode?: string;
  customerBudget?: number;
  expectedClosingDate?: string;
  probabilityPercentage?: number;
  paymentTermId?: number;
  paymentTermName?: string;
  customerCreditLimit?: number;
  estimatedTaxPercent?: number;

  enquiryStatusId: number;
  enquiryStatusName?: string;
  enquiryStageId: number;
  enquiryStageName?: string;
  enquiryPriorityId: number;
  enquiryPriorityName?: string;

  salesManagerId?: number;
  salesManagerName?: string;
  directorId?: number;
  directorName?: string;
  bdeUserId?: number;
  bdeUserName?: string;
  priorityId?: number;
  priorityName?: string;
  priority?: string;
  departmentId?: number;
  departmentMasterName?: string;
  salesTerritoryId?: number;
  salesTerritoryName?: string;

  nextFollowUpDate?: string;
  activityTypeId?: number;
  activityTypeName?: string;
  nextAction?: string;
  reminder?: string;
  activityDiscussionNotes?: string;

  lostReasonId?: number;
  lostReasonName?: string;
  outcomeInternalRemarks?: string;

  documentReference?: string;
  documentName?: string;
  documentFilePath?: string;
  termsAndConditions?: string;

  isActive: boolean;
  createdDate: string;
}

export type EnquiryCreatePayload = Omit<EnquiryDto, 'enquiryId' | 'enquiryTypeName' | 'enquirySourceName' | 'customerName' | 'customerCode' | 'productCategoryName' | 'unitOfMeasureName' | 'placeOfSupplyName' | 'currencyCode' | 'paymentTermName' | 'enquiryStatusName' | 'enquiryStageName' | 'enquiryPriorityName' | 'priorityName' | 'priority' | 'directorName' | 'departmentMasterName' | 'salesTerritoryName' | 'activityTypeName' | 'lostReasonName' | 'isActive' | 'createdDate'>;

export type EnquiryUpdatePayload = Partial<EnquiryDto> & {
  enquiryId?: number;
  isActive?: boolean;
};

// Generic Master Item for dropdowns
export interface MasterItem {
  id: number;
  name: string;
  code?: string;
}

export interface EnquiryMastersState {
  types: MasterItem[];
  sources: MasterItem[];
  categories: MasterItem[];
  uoms: MasterItem[];
  places: MasterItem[];
  currencies: MasterItem[];
  statuses: MasterItem[];
  stages: MasterItem[];
  priorities: MasterItem[];
  territories: MasterItem[];
  lostReasons: MasterItem[];
  departments: MasterItem[];
  activities: MasterItem[];
  paymentTerms: MasterItem[];
  salesManagers: MasterItem[];
}

export interface EnquiryCustomerInfo {
  customerId?: number;
  companyId?: number;
  customerCode?: string;
  customerName?: string;
  companyName?: string;
  industryId?: number | null;
  industryName?: string;
  customerAreaId?: number | null;
  customerAreaName?: string;
  paymentTermId?: number | null;
  paymentTermsId?: number | null;
  paymentTermName?: string;
  salesManagerId?: number;
  salesManagerName?: string;
  directorId?: number | null;
  directorName?: string;
  bdeUserId?: number | null;
  bdeUserName?: string;
  email?: string;
  mobile?: string;
  gstin?: string;
  pan?: string;
}

export type EnquiryFormState = Partial<Omit<EnquiryDto, "customerId" | "contactId" | "enquiryTypeId" | "enquirySourceId" | "productCategoryId" | "unitOfMeasureId" | "placeOfSupplyId" | "currencyId" | "paymentTermId" | "enquiryStatusId" | "enquiryStageId" | "enquiryPriorityId" | "directorId" | "salesManagerId" | "bdeUserId" | "departmentId" | "salesTerritoryId" | "activityTypeId" | "lostReasonId" | "requiredQuantity" | "expectedOrderValue" | "customerBudget" | "probabilityPercentage" | "customerCreditLimit" | "estimatedTaxPercent">> & {
  customerId?: number | "";
  contactId?: number | "";
  enquiryTypeId?: number | "";
  enquirySourceId?: number | "";
  productCategoryId?: number | "";
  unitOfMeasureId?: number | "";
  placeOfSupplyId?: number | "";
  currencyId?: number | "";
  paymentTermId?: number | "";
  enquiryStatusId?: number | "";
  enquiryStageId?: number | "";
  enquiryPriorityId?: number | "";
  directorId?: number | "";
  salesManagerId?: number | "";
  bdeUserId?: number | "";
  departmentId?: number | "";
  salesTerritoryId?: number | "";
  activityTypeId?: number | "";
  lostReasonId?: number | "";
  requiredQuantity?: number | "";
  expectedOrderValue?: number | "";
  customerBudget?: number | "";
  probabilityPercentage?: number | "";
  customerCreditLimit?: number | "";
  estimatedTaxPercent?: number | "";
};
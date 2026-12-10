import axios from "axios";
import type {
  BdeUserItem,
  Customer,
  CustomerAreaItem,
  DirectorItem,
  EmployeeSelectItem,
  IndustryItem,
  SalesUserManagerItem,
} from "../../Customer/Types/CustomerTypes";
import type { Contact } from "../../Master/Contact/Types/ContactTypes";
import type { PaymentTerm } from "../../Recruitment/PaymentTerm/Services/PaymentTermService";
import type { EnquiryCustomerInfo, EnquiryFormState, MasterItem } from "../Types/EnquiryTypes";

type RawRecord = Record<string, unknown>;

const asRecord = (value: unknown): RawRecord =>
  value && typeof value === "object" ? (value as RawRecord) : {};

const readNumber = (obj: unknown, ...keys: string[]): number => {
  const rec = asRecord(obj);
  for (const key of keys) {
    const val = rec[key];
    if (val !== undefined && val !== null && val !== "") {
      const num = Number(val);
      if (!isNaN(num)) return num;
    }
  }
  return 0;
};

const readString = (obj: unknown, ...keys: string[]): string => {
  const rec = asRecord(obj);
  for (const key of keys) {
    const val = rec[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number") return String(val);
  }
  return "";
};

export function consolidateSalesUsers(
  bdeUsersRes: MasterItem[],
  customerBdeRes: BdeUserItem[],
  employeesRes: EmployeeSelectItem[]
): MasterItem[] {
  const combined: MasterItem[] = [];
  const seenIds = new Set<number>();

  const addUser = (id: number, name: string, code?: string) => {
    if (id > 0 && name && !seenIds.has(id)) {
      seenIds.add(id);
      combined.push({ id, name, code: code || "" });
    }
  };

  (bdeUsersRes || []).forEach((b) => {
    const id = Number(b.id || readNumber(b, "bdeUserId"));
    const name = (b.name || readString(b, "value", "fullName", "userName")).trim();
    addUser(id, name, b.code);
  });

  (customerBdeRes || []).forEach((b) => {
    const id = Number(b.id || readNumber(b, "bdeUserId"));
    const name = (b.value || readString(b, "name", "fullName", "userName")).trim();
    addUser(id, name, b.code);
  });

  (employeesRes || []).forEach((e) => {
    const id = Number(e.id || 0);
    const name = (
      e.fullName ||
      readString(e, "name") ||
      `${e.firstName || ""} ${e.lastName || ""}`
    ).trim();
    const designation = String(e.designation || e.role || "").toLowerCase();
    if (
      designation.includes("bde") ||
      designation.includes("sales") ||
      designation.includes("exec") ||
      combined.length === 0
    ) {
      addUser(id, name, e.employeeCode || readString(e, "code"));
    }
  });

  return combined;
}

export function consolidatePaymentTerms(
  termsRes: PaymentTerm[],
  customerPaymentTermsRes: unknown[]
): { combinedRaw: unknown[]; normalized: MasterItem[] } {
  const combinedRaw = [
    ...(Array.isArray(termsRes) ? termsRes : []),
    ...(Array.isArray(customerPaymentTermsRes) ? customerPaymentTermsRes : []),
  ];

  const ptMap = new Map<number, string>();
  combinedRaw.forEach((pt) => {
    const id = readNumber(pt, "paymentTermId", "PaymentTermId", "id");
    const name = readString(pt, "paymentTermName", "PaymentTermName", "name");
    if (id && name && !ptMap.has(id)) {
      ptMap.set(id, name);
    }
  });

  return {
    combinedRaw,
    normalized: Array.from(ptMap.entries()).map(([id, name]) => ({ id, name })),
  };
}

export function consolidateContactDepartments(
  departments: MasterItem[],
  hrmsDepartmentsRes: unknown[]
): MasterItem[] {
  const deptMap = new Map<string, MasterItem>();
  [...(departments || []), ...(hrmsDepartmentsRes || [])].forEach((d) => {
    const name = readString(d, "name", "departmentName");
    if (name && !deptMap.has(name.toLowerCase())) {
      deptMap.set(name.toLowerCase(), {
        id: readNumber(d, "id", "departmentId"),
        name,
      });
    }
  });
  return Array.from(deptMap.values());
}

export function consolidateContactDesignations(
  hrmsDesignationsRes: unknown[]
): MasterItem[] {
  const desigMap = new Map<string, MasterItem>();
  (hrmsDesignationsRes || []).forEach((d) => {
    const name = readString(d, "name", "designationName");
    if (name && !desigMap.has(name.toLowerCase())) {
      desigMap.set(name.toLowerCase(), {
        id: readNumber(d, "id", "designationId"),
        name,
      });
    }
  });
  return Array.from(desigMap.values());
}

export function enrichCustomerForEnquiry(
  cust: Partial<Customer> | null | undefined,
  lookups: {
    industriesList: IndustryItem[];
    areasList: CustomerAreaItem[];
    paymentTermsList: unknown[];
    normalizedPaymentTerms?: MasterItem[];
    directorsList: DirectorItem[];
    salesManagers: Array<MasterItem | SalesUserManagerItem>;
    bdeUsersList: MasterItem[];
  }
): EnquiryCustomerInfo {
  const base = cust || {};

  const indId = readNumber(base, "industryId", "IndustryId");
  const matchedInd = indId
    ? lookups.industriesList.find(
        (i) => readNumber(i, "industryId", "IndustryId", "id") === indId
      )
    : undefined;
  const industryName =
    readString(base, "industryName", "IndustryName") ||
    readString(matchedInd, "industryName", "IndustryName", "name") ||
    "-";

  const arId = readNumber(base, "customerAreaId", "CustomerAreaId");
  const matchedAr = arId
    ? lookups.areasList.find(
        (a) => readNumber(a, "customerAreaId", "CustomerAreaId", "areaId", "id") === arId
      )
    : undefined;
  const customerAreaName =
    readString(base, "customerAreaName", "CustomerAreaName") ||
    readString(matchedAr, "areaName", "AreaName", "name") ||
    "-";

  const ptId = readNumber(
    base,
    "paymentTermsId",
    "PaymentTermsId",
    "paymentTermId",
    "PaymentTermId"
  );
  const matchedPt = ptId
    ? lookups.paymentTermsList.find(
        (p) => readNumber(p, "paymentTermId", "PaymentTermId", "id") === ptId
      ) || lookups.normalizedPaymentTerms?.find((p) => Number(p.id) === ptId)
    : undefined;
  const paymentTermName =
    readString(base, "paymentTermName", "PaymentTermName") ||
    readString(matchedPt, "paymentTermName", "PaymentTermName", "name") ||
    "-";

  const smId = readNumber(
    base,
    "salesManagerId",
    "SalesManagerId",
    "directorId",
    "DirectorId"
  );
  let smName = readString(
    base,
    "salesManagerName",
    "SalesManagerName",
    "directorName",
    "DirectorName"
  );
  if (!smName && smId) {
    const matchedDir = lookups.directorsList.find(
      (d) => readNumber(d, "directorId", "DirectorId", "id") === smId
    );
    smName = readString(matchedDir, "directorName", "fullName", "name");
  }
  if (!smName && smId) {
    const matchedSm = lookups.salesManagers.find(
      (m) => readNumber(m, "id", "salesManagerId") === smId
    );
    smName = readString(matchedSm, "name", "userName");
  }

  const bdeId = readNumber(base, "bdeUserId", "BDEUserId", "bdeId", "BdeId");
  let bdeName = readString(base, "bdeUserName", "BDEUserName", "bdeName");
  if (!bdeName && bdeId) {
    const matchedBde = lookups.bdeUsersList.find(
      (b) => readNumber(b, "id", "bdeUserId") === bdeId
    );
    bdeName = readString(matchedBde, "name", "value", "userName");
  }

  return {
    ...(base as EnquiryCustomerInfo),
    industryName: industryName !== "-" ? industryName : base.industryName || "-",
    customerAreaName: customerAreaName !== "-" ? customerAreaName : base.customerAreaName || "-",
    paymentTermName: paymentTermName !== "-" ? paymentTermName : base.paymentTermName || "-",
    salesManagerName: smName || "-",
    salesManagerId: smId,
    bdeUserName: bdeName || "-",
    bdeUserId: bdeId,
  };
}

export interface EnquiryContactOption extends Contact {
  isPrimary?: boolean;
  departmentName?: string;
  designationName?: string;
}

export function buildPrimaryContactFromCustomer(
  cust: Partial<Customer> | null | undefined,
  companyId: number,
  fallback?: {
    customerName?: string;
    mobile?: string;
    email?: string;
    department?: string;
    designation?: string;
  }
): EnquiryContactOption {
  const custName =
    cust?.customerName || cust?.companyName || fallback?.customerName || "";
  const custMobile =
    cust?.mobile ||
    cust?.phone ||
    readString(cust, "mobileNumber") ||
    cust?.alternateMobile ||
    fallback?.mobile ||
    "";
  const custEmail =
    cust?.email ||
    cust?.emailAddress ||
    cust?.alternateEmail ||
    fallback?.email ||
    "";
  const custDept =
    readString(cust, "department", "departmentName") || fallback?.department || "";
  const custDesig =
    readString(cust, "designation", "designationName") || fallback?.designation || "";

  return {
    contactId: 0,
    companyId,
    fullName: custName,
    department: custDept,
    designation: custDesig || "Primary Contact",
    mobileNo: custMobile,
    emailAddress: custEmail,
    isActive: true,
    isPrimary: true,
  };
}

export function mapCustomersToOptions(customers: Customer[]): Array<{ value: number; label: string }> {
  return customers.map((c) => {
    const companyDisplay = (c.companyName || c.customerName || "").trim();
    const gst = c.gstin || readString(c, "gstNumber");
    return {
      value: c.customerId,
      label: `${c.customerCode ? `${c.customerCode} — ` : ""}${companyDisplay}${gst ? ` — ${gst}` : ""}`,
    };
  });
}

export function mapContactsToOptions(contacts: EnquiryContactOption[]): Array<{ value: number; label: string }> {
  return contacts.map((c) => {
    const isCustPrimary = c.isPrimary || Number(c.contactId) === 0;
    const tag = isCustPrimary ? "(Primary Contact)" : c.designation ? `(${c.designation})` : "";
    const dept = c.department ? `Dept: ${c.department}` : "";
    const mob = c.mobileNo ? `Mob: ${c.mobileNo}` : "";
    const email = c.emailAddress ? `Email: ${c.emailAddress}` : "";
    const extraParts = [tag, dept, mob, email].filter(Boolean).join(" — ");
    const label = extraParts ? `${c.fullName || "Unnamed"} — ${extraParts}` : c.fullName || "Unnamed";
    return {
      value: c.contactId,
      label,
    };
  });
}

const ENQUIRY_NUMERIC_FIELDS: ReadonlyArray<keyof EnquiryFormState> = [
  "enquiryTypeId",
  "enquirySourceId",
  "customerId",
  "contactId",
  "productCategoryId",
  "unitOfMeasureId",
  "placeOfSupplyId",
  "expectedOrderValue",
  "currencyId",
  "customerBudget",
  "probabilityPercentage",
  "paymentTermId",
  "customerCreditLimit",
  "estimatedTaxPercent",
  "enquiryStatusId",
  "enquiryStageId",
  "enquiryPriorityId",
  "departmentId",
  "salesTerritoryId",
  "activityTypeId",
  "lostReasonId",
  "directorId",
  "salesManagerId",
  "bdeUserId",
];

const ENQUIRY_DATE_FIELDS: ReadonlyArray<keyof EnquiryFormState> = [
  "enquiryDate",
  "expectedClosingDate",
  "nextFollowUpDate",
];

export function sanitizeEnquiryPayload(formData: EnquiryFormState): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...formData };
  ENQUIRY_NUMERIC_FIELDS.forEach((field) => {
    let val = payload[field];
    if (typeof val === "string") {
      val = val.replace(/%/g, "").trim();
    }
    if (
      val === "" ||
      val === null ||
      val === undefined ||
      Number.isNaN(Number(val)) ||
      (field === "contactId" && Number(val) === 0)
    ) {
      payload[field] = null;
    } else {
      payload[field] = Number(val);
    }
  });
  ENQUIRY_DATE_FIELDS.forEach((field) => {
    const val = payload[field];
    if (typeof val === "string" && val.trim() === "") {
      payload[field] = null;
    }
  });
  return payload;
}

export function extractEnquiryApiError(error: unknown, fallbackMessage: string): string {
  if (
    axios.isAxiosError<{
      message?: string;
      Message?: string;
      title?: string;
      errors?: Record<string, string[]>;
    }>(error)
  ) {
    const data = error.response?.data;
    if (data?.message) return data.message;
    if (data?.Message) return data.Message;
    if (data?.errors) {
      const firstError = Object.values(data.errors).flat()[0];
      if (firstError) return firstError;
    }
    if (data?.title) return data.title;
  }
  return fallbackMessage;
}

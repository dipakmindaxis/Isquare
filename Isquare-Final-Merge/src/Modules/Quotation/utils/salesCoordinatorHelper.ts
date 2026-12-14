import apiClient from "../../../API/apiClient";
import { API_ENDPOINTS } from "../../../API/apiConfig";
import type { Quotation, CompanyProfile } from "../models/quotationModels";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";

export interface EmployeeHierarchyRecord {
  id: number;
  fullName: string;
  mobileNumber: string;
  designation: string;
  levelId?: number;
  levelName?: string;
  reportingTo?: number;
  reportingToName?: string;
}

const normalizeName = (name?: string | null): string =>
  (name || "")
    .trim()
    .toLowerCase()
    .replace(/^(mr\.?|mrs\.?|ms\.?|dr\.?)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();

const mapRawEmployee = (e: any): EmployeeHierarchyRecord => {
  const fullName =
    (e.fullName || e.FullName || "").trim() ||
    [e.firstName || e.FirstName, e.lastName || e.LastName]
      .filter((p) => Boolean(p && String(p).trim()))
      .join(" ")
      .trim() ||
    (e.name || e.Name || "").trim();

  const rawMobile = String(
    e.mobileNumber ??
      e.MobileNumber ??
      e.curMobileNo ??
      e.CurMobileNo ??
      e.permMobileNo ??
      e.PermMobileNo ??
      e.curAltMobileNo ??
      e.CurAltMobileNo ??
      e.mobile ??
      e.Mobile ??
      e.mobileNo ??
      e.MobileNo ??
      e.phoneNumber ??
      e.PhoneNumber ??
      e.phone ??
      e.Phone ??
      e.contactNumber ??
      e.ContactNumber ??
      e.contactNo ??
      e.ContactNo ??
      e.personalMobile ??
      e.PersonalMobile ??
      e.officialMobile ??
      e.OfficialMobile ??
      e.workPhone ??
      e.WorkPhone ??
      e.empMobile ??
      e.EmpMobile ??
      e.whatsappNumber ??
      e.WhatsAppNumber ??
      e.whatsappNo ??
      e.WhatsAppNo ??
      ""
  ).trim();
  const mobileNumber = /^0+$/.test(rawMobile) ? "" : rawMobile;

  return {
    id: Number(e.id ?? e.ID ?? e.Id ?? 0),
    fullName,
    mobileNumber,
    designation: String(
      e.designationName ?? e.DesignationName ?? e.designation ?? e.Designation ?? ""
    ).trim(),
    levelId: Number(e.levelID ?? e.levelId ?? e.LevelID ?? e.LevelId ?? 0) || undefined,
    levelName: String(e.levelName ?? e.LevelName ?? "").trim() || undefined,
    reportingTo: Number(e.reportingTo ?? e.ReportingTo ?? 0) || undefined,
    reportingToName:
      String(e.reportingToName ?? e.ReportingToName ?? "").trim() || undefined,
  };
};

let cachedEmployees: EmployeeHierarchyRecord[] | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

export async function fetchEmployeeHierarchy(): Promise<EmployeeHierarchyRecord[]> {
  if (cachedEmployees && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedEmployees;
  }

  const baseUrl = API_ENDPOINTS.CRMEmployee || `${API_ENDPOINTS.BaseUrl}/employee`;
  const primaryCandidates = [
    API_ENDPOINTS.Employees,
    baseUrl,
  ].filter(Boolean) as string[];
  const fallbackCandidates = [
    API_ENDPOINTS.Employees ? `${API_ENDPOINTS.Employees}/active` : "",
    `${baseUrl}/active`,
  ].filter(Boolean) as string[];

  const mergedById = new Map<number, EmployeeHierarchyRecord>();

  const mergeFromUrls = async (urls: string[]) => {
    for (const url of urls) {
      try {
        const res = await apiClient.get(url);
        const raw = Array.isArray(res.data)
          ? res.data
          : res.data?.data || res.data?.result || [];
        if (Array.isArray(raw) && raw.length > 0) {
          const mapped = raw
            .filter((e: any) => !e.isDeleted && !e.IsDeleted)
            .map(mapRawEmployee)
            .filter((e) => e.id > 0 && e.fullName.length > 0);
          for (const emp of mapped) {
            const existing = mergedById.get(emp.id);
            if (!existing) {
              mergedById.set(emp.id, emp);
            } else {
              mergedById.set(emp.id, {
                ...existing,
                fullName: existing.fullName || emp.fullName,
                mobileNumber: existing.mobileNumber || emp.mobileNumber,
                designation: existing.designation || emp.designation,
                levelId: existing.levelId ?? emp.levelId,
                levelName: existing.levelName || emp.levelName,
                reportingTo: existing.reportingTo ?? emp.reportingTo,
                reportingToName: existing.reportingToName || emp.reportingToName,
              });
            }
          }
        }
      } catch {
        // try next endpoint
      }
    }
  };

  await mergeFromUrls(primaryCandidates);
  if (mergedById.size === 0) {
    await mergeFromUrls(fallbackCandidates);
  }

  if (mergedById.size > 0) {
    const result = Array.from(mergedById.values());
    cachedEmployees = result;
    cachedAt = Date.now();
    return result;
  }

  return cachedEmployees || [];
}

export async function fetchEnquiryByIdSafe(enquiryId?: number | null): Promise<any | null> {
  if (!enquiryId || enquiryId <= 0) return null;
  try {
    const res = await apiClient.get(`${API_ENDPOINTS.Enquiry || `${API_ENDPOINTS.BaseUrl}/Enquiry`}/${enquiryId}`);
    return res.data?.data || res.data || null;
  } catch {
    return null;
  }
}

export function resolveSalesCoordinatorDisplay(
  quotation: Quotation,
  customer?: Customer | null,
  employees: EmployeeHierarchyRecord[] = [],
  _companyProfile?: CompanyProfile | null,
  enquiry?: any | null
): string {
  const empById = new Map<number, EmployeeHierarchyRecord>();
  const empByNormName = new Map<string, EmployeeHierarchyRecord>();

  for (const emp of employees) {
    if (emp.id > 0) empById.set(emp.id, emp);
    const norm = normalizeName(emp.fullName);
    if (norm && !empByNormName.has(norm)) empByNormName.set(norm, emp);
  }

  const findEmployee = (id?: number | null, name?: string | null): EmployeeHierarchyRecord | undefined => {
    if (id && id > 0 && empById.has(id)) return empById.get(id);
    const norm = normalizeName(name);
    if (!norm) return undefined;
    if (empByNormName.has(norm)) return empByNormName.get(norm);
    // Fuzzy token fallback (e.g. "Irfan Attar" matching "Irfan M Attar")
    const tokens = norm.split(" ").filter(Boolean);
    if (tokens.length >= 2) {
      return employees.find((emp) => {
        const empNorm = normalizeName(emp.fullName);
        return tokens.every((t) => empNorm.includes(t));
      });
    }
    return undefined;
  };

  const qAny = quotation as any;
  const cAny = (customer || {}) as any;

  // 1. Identify Sales Coordinator (BDE User / Sales Coordinator on Quotation, Enquiry, or Customer)
  const rawCoordId =
    Number(
      enquiry?.bdeUserId ??
        enquiry?.salesCoordinatorId ??
        qAny.bdeUserId ??
        qAny.salesCoordinatorId ??
        cAny.bdeUserId ??
        cAny.salesCoordinatorId ??
        0
    ) || undefined;
  const rawCoordName = (
    enquiry?.bdeUserName ||
    enquiry?.salesCoordinatorName ||
    qAny.bdeUserName ||
    quotation.salesCoordinatorName ||
    cAny.bdeUserName ||
    cAny.salesCoordinatorName ||
    ""
  ).trim();
  const rawCoordPhone = (
    quotation.salesCoordinatorPhone ||
    qAny.salesCoordinatorMobile ||
    qAny.coordinatorPhone ||
    qAny.coordinatorMobile ||
    enquiry?.bdeUserMobile ||
    enquiry?.bdeUserPhone ||
    enquiry?.bdeMobile ||
    enquiry?.salesCoordinatorPhone ||
    enquiry?.salesCoordinatorMobile ||
    qAny.bdeUserMobile ||
    qAny.bdeUserPhone ||
    cAny.bdeUserMobile ||
    cAny.bdeUserPhone ||
    ""
  ).trim();

  const CONSTANT_OWNER_NAME = "Mr. Irfan Attar";
  const CONSTANT_OWNER_PHONE = "+91 9028815632";

  const coordEmp = findEmployee(rawCoordId, rawCoordName);

  const coordName = coordEmp?.fullName || rawCoordName;
  const candidatePhone =
    coordEmp?.mobileNumber ||
    (coordName ? findEmployee(undefined, coordName)?.mobileNumber : "") ||
    rawCoordPhone;
  const coordPhone = /^0+$/.test(candidatePhone) ? "" : candidatePhone;

  const isSameAsOwner =
    Boolean(coordName) && normalizeName(coordName) === normalizeName(CONSTANT_OWNER_NAME);

  const scPart =
    coordName && !isSameAsOwner
      ? `${coordName}${coordPhone ? ` (${coordPhone})` : ""}`
      : "";
  const ownerPart = `${CONSTANT_OWNER_NAME} (${CONSTANT_OWNER_PHONE})`;

  if (scPart) {
    return `${scPart} / ${ownerPart}`;
  }
  return ownerPart;
}

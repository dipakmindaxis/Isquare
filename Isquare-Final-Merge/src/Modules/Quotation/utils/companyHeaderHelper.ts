import type { CompanyProfile, QuotationDefault } from "../models/quotationModels";
import { companyProfileService, quotationDefaultService } from "../services/quotationService";

export interface ResolvedCompanyHeaderInfo {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyGstin: string;
  companyPan: string;
}

const DEFAULT_HEADER_INFO: ResolvedCompanyHeaderInfo = {
  companyName: "ISQUARE SAFETY EQUIPMENTS PRIVATE LIMITED",
  companyAddress:
    "Sr. No. 434/4A, Office B1/13, Goyal Residency B, Kasarwadi, Pune – 411034, Maharashtra, India.",
  companyPhone: "8484879312 / 8484879313",
  companyEmail: "sales@isquaresafety.com",
  companyGstin: "27AAFCI1067H1ZM",
  companyPan: "AAFCI1067H",
};

function buildProfileAddress(profile?: CompanyProfile | null): string {
  if (!profile) return "";
  const raw = (profile.address || "").trim();
  const extraParts = [profile.city, profile.state, profile.pinCode, profile.country]
    .map((p) => (p || "").trim())
    .filter((p) => p && !raw.toLowerCase().includes(p.toLowerCase()));
  return [raw, ...extraParts].filter(Boolean).join(", ");
}

/**
 * Safely fetches the active QuotationDefault record.
 */
export async function fetchQuotationDefaultSafe(): Promise<QuotationDefault | null> {
  try {
    return await quotationDefaultService.getDefault();
  } catch {
    return null;
  }
}

/**
 * Safely fetches the default CompanyProfile record.
 */
export async function fetchCompanyProfileSafe(): Promise<CompanyProfile | null> {
  try {
    return await companyProfileService.getDefaultProfile();
  } catch {
    return null;
  }
}

/**
 * Resolves company header information, prioritizing Quotation Defaults, then Company Profile,
 * and falling back to built-in defaults when fields are empty.
 */
export function resolveCompanyHeaderInfo(
  quotationDefault?: QuotationDefault | null,
  companyProfile?: CompanyProfile | null
): ResolvedCompanyHeaderInfo {
  const companyName =
    (quotationDefault?.companyName || "").trim() ||
    (companyProfile?.companyName || "").trim() ||
    DEFAULT_HEADER_INFO.companyName;

  const companyAddress =
    (quotationDefault?.companyAddress || "").trim() ||
    buildProfileAddress(companyProfile) ||
    DEFAULT_HEADER_INFO.companyAddress;

  const defaultPhones = [
    quotationDefault?.contactNumber1 || "",
    quotationDefault?.contactNumber2 || "",
  ]
    .map((p) => p.trim())
    .filter(Boolean)
    .join(" / ");

  const companyPhone =
    defaultPhones ||
    (companyProfile?.phone || "").trim() ||
    DEFAULT_HEADER_INFO.companyPhone;

  const companyEmail =
    (quotationDefault?.email || "").trim() ||
    (companyProfile?.email || "").trim() ||
    DEFAULT_HEADER_INFO.companyEmail;

  const companyGstin =
    (quotationDefault?.gstNumber || "").trim() ||
    (companyProfile?.gstin || "").trim() ||
    DEFAULT_HEADER_INFO.companyGstin;

  const companyPan =
    (quotationDefault?.panNumber || "").trim() ||
    (companyProfile?.pan || "").trim() ||
    DEFAULT_HEADER_INFO.companyPan;

  return {
    companyName,
    companyAddress,
    companyPhone,
    companyEmail,
    companyGstin,
    companyPan,
  };
}

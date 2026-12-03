import type { Quotation, CompanyProfile, Product } from "../models/quotationModels";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";
import type { Contact } from "../../RSM/Pages/Master/Contact/Types/ContactTypes";
import { getCustomerById } from "../../RSM/Pages/Customer/Services/CustomerService";
import { getContactById, getContactsByCompanyId } from "../../RSM/Pages/Master/Contact/Services/ContactService";
import {
  quotationService,
  quotationItemService,
  quotationChargeService,
  companyProfileService,
  productService,
  generateEnquiryDateQuotationNumber,
} from "../services/quotationService";
import {
  calculateItemTotals,
  hasQuotationDiscount,
  convertNumberToIndianWords,
} from "./quotationCalculations";
import { loadImageAsDataUrl } from "./quotationExportPdf";
import { ISQUARE_SEAL_BASE64 } from "./isquareSealBase64";
import { ISQUARE_LOGO_BASE64 } from "./isquareLogoBase64";
import { findProductFromMaster, getItemImageSource } from "../components/QuotationPreviewModal";
import {
  fetchEmployeeHierarchy,
  fetchEnquiryByIdSafe,
  resolveSalesCoordinatorDisplay,
} from "./salesCoordinatorHelper";
import {
  fetchQuotationDefaultSafe,
  resolveCompanyHeaderInfo,
} from "./companyHeaderHelper";

const escapeHtml = (value?: string | number | null): string => {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

const formatCurrencyINR = (amount: number): string => {
  const num = Number(amount || 0);
  return `&#8377;${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatProposalDate = (dateString?: string | null): string => {
  if (!dateString) {
    return new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return dateString;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const parseSpecificationBullets = (spec?: string | null): string[] => {
  if (!spec || !spec.trim()) return [];
  return spec
    .split(/\r?\n|•/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== "-");
};

export interface BuildQuotationEmailOptions {
  companyProfile?: CompanyProfile | null;
  customer?: Customer | null;
  masterProducts?: Product[];
  customMessage?: string;
}

export async function buildQuotationEmailHtml(
  inputQuotation: Quotation,
  options: BuildQuotationEmailOptions = {}
): Promise<string> {
  // 1. Ensure full quotation with items and charges is loaded
  let quotation = inputQuotation;
  if (!quotation.items || quotation.items.length === 0) {
    try {
      const [full, items, charges] = await Promise.all([
        quotationService.getById(quotation.quotationId).catch(() => null),
        quotationItemService.getByQuotation(quotation.quotationId).catch(() => []),
        quotationChargeService.getByQuotation(quotation.quotationId).catch(() => []),
      ]);
      quotation = {
        ...(full || quotation),
        items:
          items.length > 0
            ? items
            : full?.items && full.items.length > 0
              ? full.items
              : quotation.items || [],
        charges:
          charges.length > 0
            ? charges
            : full?.charges && full.charges.length > 0
              ? full.charges
              : quotation.charges || [],
      };
    } catch {
      // use inputQuotation as fallback
    }
  }

  // 2. Load CompanyProfile, QuotationDefault, Customer, Master Products in parallel
  const [companyProfile, quotationDefault, customer, masterProducts] = await Promise.all([
    options.companyProfile !== undefined
      ? Promise.resolve(options.companyProfile)
      : companyProfileService.getDefaultProfile().catch(() => null),
    fetchQuotationDefaultSafe(),
    options.customer !== undefined
      ? Promise.resolve(options.customer)
      : quotation.customerId
        ? getCustomerById(quotation.customerId).catch(() => null)
        : Promise.resolve(null),
    options.masterProducts && options.masterProducts.length > 0
      ? Promise.resolve(options.masterProducts)
      : productService.getAll().catch(() => [] as Product[]),
  ]);

  // 3. Resolve Contact Record (same logic as QuotationPreviewModal)
  let contactRecord: Contact | null = null;
  const contactId = (quotation as any).contactPersonId || (quotation as any).contactId;
  const compId = quotation.customerId || customer?.companyId || (customer as any)?.customerId;

  if (contactId && Number(contactId) > 0) {
    contactRecord = await getContactById(Number(contactId)).catch(() => null);
  }
  if (!contactRecord && compId && Number(compId) > 0) {
    try {
      const contacts = await getContactsByCompanyId(Number(compId));
      if (contacts.length > 0) {
        const targetName = (quotation as any).contactPerson || "";
        contactRecord = targetName
          ? contacts.find(
              (c) => (c.fullName || "").trim().toLowerCase() === targetName.trim().toLowerCase()
            ) || contacts[0]
          : contacts[0];
      }
    } catch {
      // ignore
    }
  }

  // 4. Resolve Logo & Item/Accessory Images to Data URLs (for reliable CID embedding in email)
  const basePath = (import.meta.env.BASE_URL || "/frontend/").replace(/\/+$/, "");
  const logoCandidates = [
    companyProfile?.logoPath,
    `${basePath}/isquare-logo.png`,
    "/frontend/isquare-logo.png",
    "/isquare-logo.png",
  ].filter(Boolean) as string[];

  let logoDataUrl: string | null = null;
  for (const src of logoCandidates) {
    try {
      const dataUrl = await loadImageAsDataUrl(src);
      if (dataUrl) {
        logoDataUrl = dataUrl;
        break;
      }
    } catch {
      // try next candidate
    }
  }

  const resolvedImages: Record<string, string> = {};
  for (const item of quotation.items || []) {
    const imgSource = getItemImageSource(item, masterProducts);
    if (imgSource && !resolvedImages[imgSource]) {
      try {
        const dataUrl = await loadImageAsDataUrl(imgSource);
        if (dataUrl) resolvedImages[imgSource] = dataUrl;
      } catch {
        // ignore
      }
    }
    for (const acc of item.accessories || []) {
      const accImgSource = getItemImageSource(acc, masterProducts);
      if (accImgSource && !resolvedImages[accImgSource]) {
        try {
          const dataUrl = await loadImageAsDataUrl(accImgSource);
          if (dataUrl) resolvedImages[accImgSource] = dataUrl;
        } catch {
          // ignore
        }
      }
    }
  }

  // 5. Resolve Header, Customer, Terms & Totals (matching QuotationPreviewModal 1:1)
  const quotationNumber =
    quotation.quotationNumber ||
    `QT-2026-${String(quotation.quotationId || 1).padStart(3, "0")}`;

  const displayEnquiryDateRef = (() => {
    const rawDate = quotation.enquiryDate || quotation.quotationDate;
    if (!rawDate) return quotationNumber;
    if (typeof rawDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      return rawDate.slice(0, 10);
    }
    const parsed = new Date(rawDate);
    if (!isNaN(parsed.getTime())) {
      const yyyy = parsed.getFullYear();
      const mm = String(parsed.getMonth() + 1).padStart(2, "0");
      const dd = String(parsed.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    }
    return generateEnquiryDateQuotationNumber(quotation.enquiryDate) || quotationNumber;
  })();

  const resolvedHeader = resolveCompanyHeaderInfo(quotationDefault, companyProfile);
  const companyName = resolvedHeader.companyName;
  const companyAddress = resolvedHeader.companyAddress;
  const companyPhone = resolvedHeader.companyPhone;
  const companyEmail = resolvedHeader.companyEmail;
  const companyGstin = resolvedHeader.companyGstin;

  const customerGstin =
    quotation.customerGstin ||
    customer?.gstin ||
    (customer as any)?.taxNumber ||
    (customer as any)?.gstNumber ||
    (customer as any)?.gstNo ||
    "";

  const subjectText = (quotation.subject || "").trim() || "Offer for PPP";
  const greetingText = (quotation.greeting || "").trim() || "Dear Sir/Madam,";
  const introText =
    (quotation.introduction || "").trim() ||
    "We take pleasure in submitting our competitive offer for your requirement.";
  const enquiryType = quotation.enquiryType || "New Product Requirement";
  const enquiryDate = quotation.enquiryDate || "";
  const enquiryRefLine = `Ref: ${enquiryType} DT: ${enquiryDate ? formatProposalDate(enquiryDate) : formatProposalDate(quotation.quotationDate)}`;
  const closingMsg =
    (quotation.closingMessage || "").trim() ||
    "Thanking you and anticipating your valued order which shall have our best and prompt attention at all times.";

  const customerName =
    customer?.companyName ||
    (customer as any)?.company ||
    quotation.customerName ||
    customer?.customerName ||
    "Valued Client";

  const customerAddress = (() => {
    if ((quotation as any).customerAddress) {
      return String((quotation as any).customerAddress).replace(/Mumbai/gi, "Pune");
    }
    if (customer?.addresses && customer.addresses.length > 0) {
      const primary = customer.addresses.find((a) => a.isPrimary) || customer.addresses[0];
      const parts = [
        primary.address,
        primary.cityName,
        primary.stateName ? `${primary.stateName} - ${primary.pincode || ""}` : primary.pincode,
        "India",
      ].filter(Boolean);
      if (parts.length > 0) return parts.join(", ").replace(/Mumbai/gi, "Pune");
    }
    if ((customer as any)?.address) {
      return String((customer as any).address).replace(/Mumbai/gi, "Pune");
    }
    return "";
  })();

  const contactPerson =
    (quotation as any).contactPerson ||
    contactRecord?.fullName ||
    customer?.contactPerson ||
    (customer as any)?.contactPersonName ||
    (customer as any)?.contactName ||
    "";

  const contactPhone =
    (quotation as any).contactPhone ||
    (quotation as any).contactMobile ||
    contactRecord?.mobileNo ||
    contactRecord?.altMobileNo ||
    customer?.phone ||
    customer?.mobile ||
    "";

  const contactEmail =
    (quotation as any).contactEmail ||
    contactRecord?.emailAddress ||
    contactRecord?.altEmailAddress ||
    customer?.email ||
    customer?.emailAddress ||
    "";

  const showDiscount = hasQuotationDiscount(quotation);

  const termsList: string[] =
    quotation.termsAndConditions && quotation.termsAndConditions.trim()
      ? quotation.termsAndConditions
          .split(/\r?\n/)
          .map((l) => l.replace(/^\d+[\.\)]\s*/, "").replace(/Mumbai/gi, "Pune").trim())
          .filter(Boolean)
      : [
          "Delivery Schedule: 1–2 Weeks",
          "Payment Terms: 100% Against Proforma Invoice",
          "Freight: Extra at Actual",
          "Transit Insurance: In Your Scope",
          "Offer Validity: 30 Days",
          "Taxes: Extra at Actual",
        ];

  const calculatedSubTotal = (() => {
    const itemsSum = (quotation.items || []).reduce((acc, item) => {
      const itemTot = calculateItemTotals(
        item.quantity,
        item.rate,
        item.discountPercentage,
        item.gstRate
      ).lineTotal;
      const accTot = (item.accessories || []).reduce((aAcc, accItem) => {
        return (
          aAcc +
          calculateItemTotals(
            accItem.quantity,
            accItem.rate,
            accItem.discountPercentage,
            accItem.gstRate
          ).lineTotal
        );
      }, 0);
      return acc + itemTot + accTot;
    }, 0);
    return itemsSum > 0 ? itemsSum : quotation.grandTotal || quotation.taxableAmount || 0;
  })();

  // 6. Build Items & Accessories Rows
  const items = quotation.items || [];
  const colCount = showDiscount ? 10 : 9;
  let itemRowsHtml = "";

  if (items.length === 0) {
    itemRowsHtml = `<tr><td colspan="${colCount}" style="padding:24px 12px;text-align:center;color:#94a3b8;font-size:12px;">No products added to this quotation.</td></tr>`;
  } else {
    items.forEach((item, idx) => {
      const calc = calculateItemTotals(
        item.quantity,
        item.rate,
        item.discountPercentage,
        item.gstRate
      );
      const matchedProd = findProductFromMaster(item, masterProducts);
      const itemImg = getItemImageSource(item, masterProducts);
      const resolvedDataUrl = itemImg ? resolvedImages[itemImg] || itemImg : null;

      const hsnCode =
        item.hsnCode ||
        (item as any).hsn ||
        matchedProd?.hsnCode ||
        (matchedProd as any)?.hsn ||
        "—";

      const specBullets = parseSpecificationBullets(
        item.specification || matchedProd?.specification
      );

      const bulletsHtml = specBullets
        .map(
          (b) =>
            `<div style="font-size:12px;color:#334155;margin-top:3px;line-height:1.45;word-break:break-word;"><span style="color:#64748b;font-weight:700;">&#8226;</span>&nbsp;${escapeHtml(b)}</div>`
        )
        .join("");

      const imageHtml = resolvedDataUrl
        ? `<img src="${escapeHtml(resolvedDataUrl)}" alt="${escapeHtml(item.itemName)}" style="max-height:68px;max-width:68px;display:block;margin:0 auto;object-fit:contain;" />`
        : "";

      itemRowsHtml += `
        <tr style="background-color:#ffffff;">
          <td style="padding:10px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;font-size:12px;font-weight:600;color:#334155;vertical-align:middle;">${idx + 1}</td>
          <td style="padding:10px 10px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;vertical-align:top;word-break:break-word;">
            <div style="font-size:14px;font-weight:700;color:#0f172a;line-height:1.3;">${escapeHtml(item.itemName)}${item.brand ? ` (${escapeHtml(item.brand)})` : ""}</div>
            ${bulletsHtml}
          </td>
          <td style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;vertical-align:middle;">${imageHtml}</td>
          <td style="padding:10px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;font-size:12px;color:#334155;vertical-align:middle;">${escapeHtml(hsnCode)}</td>
          <td style="padding:10px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;font-size:12px;font-weight:700;color:#2563eb;vertical-align:middle;">${item.gstRate}%</td>
          <td style="padding:10px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;font-size:12px;font-weight:600;color:#0f172a;vertical-align:middle;">${item.quantity}</td>
          <td style="padding:10px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;font-size:12px;color:#334155;vertical-align:middle;">${escapeHtml(item.unitName || "Nos")}</td>
          <td style="padding:10px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;font-size:12px;color:#1e293b;vertical-align:middle;white-space:nowrap;">${formatCurrencyINR(item.rate)}</td>
          ${
            showDiscount
              ? `<td style="padding:10px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-align:center;font-size:12px;color:#334155;vertical-align:middle;">${item.discountPercentage}%</td>`
              : ""
          }
          <td style="padding:10px 10px;border-bottom:1px solid #FF7900;text-align:right;font-size:12px;font-weight:700;color:#0f172a;vertical-align:middle;white-space:nowrap;">${formatCurrencyINR(calc.lineTotal)}</td>
        </tr>`;

      for (const acc of item.accessories || []) {
        const aCalc = calculateItemTotals(
          acc.quantity,
          acc.rate,
          acc.discountPercentage,
          acc.gstRate
        );
        const accMatched = findProductFromMaster(acc, masterProducts);
        const accImg = getItemImageSource(acc, masterProducts);
        const resolvedAccDataUrl = accImg ? resolvedImages[accImg] || accImg : null;
        const accHsn =
          acc.hsnCode ||
          (acc as any).hsn ||
          accMatched?.hsnCode ||
          (accMatched as any)?.hsn ||
          "—";
        const accImageHtml = resolvedAccDataUrl
          ? `<img src="${escapeHtml(resolvedAccDataUrl)}" alt="${escapeHtml(acc.itemName)}" style="max-height:48px;max-width:48px;display:block;margin:0 auto;object-fit:contain;" />`
          : `<span style="font-size:9px;color:#94a3b8;">—</span>`;

        itemRowsHtml += `
          <tr style="background-color:#f8fafc;">
            <td style="padding:8px 6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;font-size:11px;color:#94a3b8;vertical-align:middle;">&#8627;</td>
            <td style="padding:8px 8px 8px 14px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;vertical-align:middle;word-break:break-word;">
              <div style="font-size:11px;font-weight:600;color:#1e293b;">[Accessory] ${escapeHtml(acc.itemName)}</div>
              ${acc.specification ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">${escapeHtml(acc.specification)}</div>` : ""}
            </td>
            <td style="padding:6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;vertical-align:middle;">${accImageHtml}</td>
            <td style="padding:8px 6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;font-size:10px;color:#475569;vertical-align:middle;">${escapeHtml(accHsn)}</td>
            <td style="padding:8px 6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;font-size:11px;font-weight:700;color:#2563eb;vertical-align:middle;">${acc.gstRate}%</td>
            <td style="padding:8px 6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;font-size:11px;font-weight:600;color:#1e293b;vertical-align:middle;">${acc.quantity}</td>
            <td style="padding:8px 6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;font-size:11px;color:#475569;vertical-align:middle;">${escapeHtml(acc.unitName || "Nos")}</td>
            <td style="padding:8px 6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;font-size:11px;color:#1e293b;vertical-align:middle;white-space:nowrap;">${formatCurrencyINR(acc.rate)}</td>
            ${
              showDiscount
                ? `<td style="padding:8px 6px;border-bottom:1px solid #cbd5e1;border-right:1px solid #cbd5e1;text-align:center;font-size:11px;color:#475569;vertical-align:middle;">${acc.discountPercentage}%</td>`
                : ""
            }
            <td style="padding:8px 10px;border-bottom:1px solid #cbd5e1;text-align:right;font-size:11px;font-weight:700;color:#1e293b;vertical-align:middle;white-space:nowrap;">${formatCurrencyINR(aCalc.lineTotal)}</td>
          </tr>`;
      }
    });
  }

  const subTotalRowHtml =
    items.length > 0
      ? `
      <tr style="background-color:#f8fafc;">
        <td colspan="${colCount - 1}" style="padding:9px 10px;text-align:right;font-size:12px;font-weight:700;color:#1e293b;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;text-transform:uppercase;letter-spacing:0.04em;">SUB TOTAL</td>
        <td style="padding:9px 10px;text-align:right;font-size:13px;font-weight:700;color:#0f172a;border-bottom:1px solid #FF7900;white-space:nowrap;">${formatCurrencyINR(calculatedSubTotal)}</td>
      </tr>`
      : "";

  const amountInWordsHtml =
    items.length > 0
      ? `<div style="padding:8px 16px;background-color:#ffffff;border-bottom:1px solid #FF7900;text-align:right;font-size:12.5px;font-style:italic;color:#334155;">${escapeHtml(convertNumberToIndianWords(calculatedSubTotal))}</div>`
      : "";

  const termsRowsHtml = termsList
    .map((term, tIdx) => {
      const colonIdx = term.indexOf(":");
      const termContent =
        colonIdx > 0
          ? `<span style="font-weight:700;color:#1e293b;">${escapeHtml(term.substring(0, colonIdx + 1))}</span> ${escapeHtml(term.substring(colonIdx + 1).trim())}`
          : escapeHtml(term);
      return `
      <tr>
        <td style="padding:2px 0;font-size:12.5px;color:#334155;vertical-align:baseline;line-height:1.45;word-break:break-word;">
          <span style="font-weight:700;color:#1e293b;">${tIdx + 1}.</span>&nbsp;${termContent}
        </td>
      </tr>`;
    })
    .join("");

  const resolvedLogoSrc = logoDataUrl || ISQUARE_LOGO_BASE64;
  const logoHtml = `<img src="${escapeHtml(resolvedLogoSrc)}" alt="${escapeHtml(companyName)}" style="height:82px;width:auto;max-width:120px;display:block;object-fit:contain;" />`;

  const customNoteHtml =
    options.customMessage &&
    options.customMessage.trim() &&
    !options.customMessage.toLowerCase().includes("using the link below")
      ? `<div style="margin:0 0 14px;padding:10px 14px;background-color:#ffffff;border:1px solid #D6E0EC;border-radius:8px;color:#102A50;font-size:12px;line-height:1.5;">${escapeHtml(options.customMessage.trim()).replace(/\n/g, "<br/>")}</div>`
      : "";

  const [employees, linkedEnquiry] = await Promise.all([
    fetchEmployeeHierarchy(),
    fetchEnquiryByIdSafe(quotation.enquiryId),
  ]);
  const salesCoordinatorText = resolveSalesCoordinatorDisplay(
    quotation,
    customer,
    employees,
    companyProfile,
    linkedEnquiry
  );

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:'Times New Roman',Times,serif;color:#1e293b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:20px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="840" cellpadding="0" cellspacing="0" style="max-width:840px;width:100%;">
          <tr>
            <td>
              ${customNoteHtml}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background-color:#ffffff;border:2px solid #FF7900;border-collapse:collapse;">
                <tr>
                  <td style="padding:0;">
                    <!-- 1. Corporate Letterhead Header -->
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #FF7900;">
                      <tr>
                        <td align="center" style="padding:14px 18px;">
                          <table role="presentation" cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="vertical-align:middle;padding-right:14px;">${logoHtml}</td>
                              <td style="vertical-align:middle;text-align:center;">
                                <div style="font-size:22px;font-weight:700;color:#0f172a;line-height:1.2;">${escapeHtml(companyName)}</div>
                                <div style="font-size:12.5px;color:#475569;margin-top:3px;line-height:1.35;">${escapeHtml(companyAddress)}</div>
                                <div style="font-size:12.5px;color:#475569;margin-top:2px;line-height:1.35;">
                                  Contact: ${escapeHtml(companyPhone)} &nbsp;|&nbsp; Email: ${escapeHtml(companyEmail)}
                                </div>
                                <div style="font-size:12.5px;font-weight:700;color:#334155;margin-top:2px;line-height:1.35;">
                                  GSTIN: ${escapeHtml(companyGstin)}
                                </div>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <!-- 2. Ref & Date Row -->
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #fdba74;">
                      <tr>
                        <td style="padding:8px 16px;font-size:13px;font-weight:700;color:#0f172a;">
                          Ref:&nbsp;${escapeHtml(displayEnquiryDateRef)}
                        </td>
                        <td style="padding:8px 16px;text-align:right;font-size:13px;font-weight:700;color:#0f172a;">
                          Date:&nbsp;${escapeHtml(formatProposalDate(quotation.quotationDate))}
                        </td>
                      </tr>
                    </table>

                    <!-- 3. To Customer Block -->
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #FF7900;">
                      <tr>
                        <td style="padding:10px 16px;font-size:13px;color:#334155;line-height:1.45;word-break:break-word;">
                          <div style="font-weight:600;color:#64748b;">To,</div>
                          <div style="font-size:14.5px;font-weight:700;color:#0f172a;text-transform:uppercase;margin-top:2px;">${escapeHtml(customerName)}</div>
                          ${customerAddress ? `<div style="color:#475569;margin-top:2px;">${escapeHtml(customerAddress)}</div>` : ""}
                          <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:5px;font-size:12.5px;color:#334155;">
                            ${customerGstin ? `<tr><td style="font-weight:700;color:#1e293b;width:82px;padding:1px 0;">GSTIN:</td><td>${escapeHtml(customerGstin)}</td></tr>` : ""}
                            ${contactPerson ? `<tr><td style="font-weight:700;color:#1e293b;width:82px;padding:1px 0;">Kind Attn:</td><td>${escapeHtml(contactPerson)}</td></tr>` : ""}
                            ${contactPhone ? `<tr><td style="font-weight:700;color:#1e293b;width:82px;padding:1px 0;">Mob. No.:</td><td>${escapeHtml(contactPhone)}</td></tr>` : ""}
                            ${contactEmail ? `<tr><td style="font-weight:700;color:#1e293b;width:82px;padding:1px 0;">Email id:</td><td>${escapeHtml(contactEmail)}</td></tr>` : ""}
                          </table>
                        </td>
                      </tr>
                    </table>

                    <!-- 4. Subject, Greeting, Ref & Introduction -->
                    <div style="padding:12px 16px 10px;font-size:13px;color:#1e293b;line-height:1.45;">
                      <div style="font-weight:700;color:#0f172a;font-size:13.5px;">SUB: ${escapeHtml(subjectText)}</div>
                      <div style="font-weight:700;color:#0f172a;font-size:13.5px;margin-top:3px;">${escapeHtml(greetingText)}</div>
                      <div style="font-weight:700;color:#1e293b;margin-top:3px;">${escapeHtml(enquiryRefLine)}</div>
                      <div style="color:#475569;margin-top:3px;">${escapeHtml(introText)}</div>
                    </div>

                    <!-- 5. Product Table Flush to Outer Border (Light Gray Header & Orange Borders) -->
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #FF7900;border-collapse:collapse;">
                      <thead>
                        <tr style="background-color:#f1f5f9;color:#0f172a;">
                          <th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:34px;">SR.<br/>NO.</th>
                          <th style="padding:8px 10px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:left;">DESCRIPTION</th>
                          <th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:68px;">IMAGE</th>
                          <th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:68px;">HSN/SAC<br/>CODE</th>
                          <th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:46px;">TAX<br/>(%)</th>
                          <th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:38px;">QTY</th>
                          <th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:42px;">UOM</th>
                          <th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:82px;">UNIT RATE<br/>(INR)</th>
                          ${
                            showDiscount
                              ? `<th style="padding:8px 6px;border-bottom:1px solid #FF7900;border-right:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:center;width:60px;">DISCOUNT<br/>(%)</th>`
                              : ""
                          }
                          <th style="padding:8px 10px;border-bottom:1px solid #FF7900;font-size:11px;font-weight:700;text-transform:uppercase;text-align:right;width:98px;">TOTAL AMOUNT<br/>(INR)</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${itemRowsHtml}
                        ${subTotalRowHtml}
                      </tbody>
                    </table>
                    ${amountInWordsHtml}

                    <!-- 6. General Terms & Conditions (Plain Numbering) -->
                    <div style="padding:14px 16px 8px;">
                      <div style="font-size:13px;font-weight:700;color:#0f172a;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:6px;">GENERAL TERMS &amp; CONDITIONS</div>
                      <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                        ${termsRowsHtml}
                      </table>
                    </div>

                    <!-- 7. Closing & Stamp -->
                    <div style="padding:8px 16px 12px;font-size:13px;color:#334155;line-height:1.5;">
                      <div>${escapeHtml(closingMsg)}</div>
                      <div style="font-weight:600;color:#1e293b;margin-top:8px;">Yours faithfully,</div>
                      <div style="font-weight:700;color:#0f172a;">For ${escapeHtml(companyName.toUpperCase().includes("ISQUARE") ? "iSquare Safety Equipments PVT.LTD" : companyName)}</div>
                      <div style="margin-top:8px;">
                        <img src="${ISQUARE_SEAL_BASE64}" alt="iSQUARE Company Stamp" style="width:86px;height:86px;display:block;object-fit:contain;" />
                      </div>
                    </div>

                    <!-- 8. Contact Note & Page Counter -->
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #FF7900;">
                      <tr>
                        <td align="center" style="padding:10px 16px 6px;font-size:11.5px;color:#475569;">
                          <div>Note: If you need any clarification or further assistance please feel free to contact</div>
                          <div style="margin-top:2px;color:#334155;">${escapeHtml(salesCoordinatorText)}</div>
                        </td>
                      </tr>
                      <tr>
                        <td align="right" style="padding:0 16px 8px;font-size:10.5px;color:#64748b;">Page 1 of 1</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- 9. Accept / Reject Action Buttons -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">
                <tr>
                  <td align="center">
                    <a href="{{ACCEPT_URL}}" style="display:inline-block;background-color:#059669;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-weight:700;font-size:14px;padding:11px 26px;border-radius:8px;margin:4px 6px;">
                      &#10003;&nbsp; Accept Quotation
                    </a>
                    <a href="{{REJECT_URL}}" style="display:inline-block;background-color:#e11d48;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-weight:700;font-size:14px;padding:11px 26px;border-radius:8px;margin:4px 6px;">
                      &#10005;&nbsp; Reject Quotation
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

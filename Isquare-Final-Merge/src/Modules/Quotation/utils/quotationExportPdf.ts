import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Quotation, CompanyProfile, Product } from "../models/quotationModels";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";
import { calculateItemTotals, hasQuotationDiscount, convertNumberToIndianWords } from "./quotationCalculations";
import { resolveImageUrl, getProductImageCache, productService } from "../services/quotationService";
import { ISQUARE_LOGO_BASE64 } from "./isquareLogoBase64";
import { ISQUARE_SEAL_BASE64 } from "./isquareSealBase64";
import {
  fetchEmployeeHierarchy,
  fetchEnquiryByIdSafe,
  resolveSalesCoordinatorDisplay,
} from "./salesCoordinatorHelper";
import {
  fetchQuotationDefaultSafe,
  fetchCompanyProfileSafe,
  resolveCompanyHeaderInfo,
} from "./companyHeaderHelper";

const PAGE_MARGIN = 8;
const OUTER_BORDER_MARGIN = 4;
const FOOTER_SPACE = 12;

export interface ExportPdfOptions {
  contactPerson?: string;
  contactPhone?: string;
  contactEmail?: string;
  customerAddress?: string;
  masterProducts?: Product[];
  showImage?: boolean;
}

type CustomerPdfDetails = Customer & {
  contactPerson?: string | null;
  contactPersonName?: string | null;
  email?: string | null;
  phone?: string | null;
};

type QuotationItemPdfDetails = NonNullable<Quotation["items"]>[number] & {
  hsn?: string | null;
  image?: string | null;
  productImage?: string | null;
  productImagePath?: string | null;
  customImageUrl?: string | null;
  imageUrl?: string | null;
};

function formatProposalDate(dateString?: string | null): string {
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
}

function parseSpecificationBullets(spec?: string | null): string[] {
  if (!spec || !spec.trim()) return [];
  const lines = spec
    .split(/\r?\n|•/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== "-");
  return lines;
}

function formatPdfNumber(value: number | null | undefined): string {
  return (Number(value) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function createRupeeMark(): string | null {
  const canvas = document.createElement("canvas");
  canvas.height = 96;
  let context = canvas.getContext("2d");
  if (!context) return null;
  context.font = "72px 'Segoe UI', Arial, sans-serif";
  canvas.width = Math.ceil(context.measureText("₹").width) + 8;
  context = canvas.getContext("2d");
  if (!context) return null;
  context.font = "72px 'Segoe UI', Arial, sans-serif";
  context.textBaseline = "alphabetic";
  context.fillStyle = "#334155";
  context.fillText("₹", 2, 76);
  return canvas.toDataURL("image/png");
}

function drawCurrencyMark(
  doc: jsPDF,
  _mark: string | null,
  x: number,
  baselineY: number,
  color: [number, number, number] = [30, 41, 59]
) {
  // Crisp vector Indian Rupee (₹) symbol
  doc.setDrawColor(...color);
  doc.setLineWidth(0.24);
  doc.line(x, baselineY - 2.35, x + 1.65, baselineY - 2.35);
  doc.line(x, baselineY - 1.6, x + 1.65, baselineY - 1.6);
  doc.line(x + 0.85, baselineY - 2.35, x + 1.15, baselineY - 1.95);
  doc.line(x + 1.15, baselineY - 1.95, x + 1.15, baselineY - 1.35);
  doc.line(x + 1.15, baselineY - 1.35, x + 0.15, baselineY - 1.0);
  doc.line(x + 0.15, baselineY - 1.0, x + 1.35, baselineY + 0.05);
}

export function findProductFromMaster(item: any, products: Product[]): Product | null {
  if (!products || products.length === 0) return null;
  const itemPid = item.productId ?? item.ProductId;
  const itemCode = (item.itemCode ?? item.ItemCode ?? "").trim().toLowerCase();
  const itemName = (item.itemName ?? item.ItemName ?? "").trim().toLowerCase();

  if (itemPid != null && Number(itemPid) > 0) {
    const found = products.find((p) => Number(p.productId) === Number(itemPid));
    if (found) return found;
  }
  if (itemCode) {
    const found = products.find(
      (p) => (p.itemCode || "").trim().toLowerCase() === itemCode
    );
    if (found) return found;
  }
  if (itemName) {
    const found = products.find(
      (p) => (p.productName || "").trim().toLowerCase() === itemName
    );
    if (found) return found;
  }
  if (itemName) {
    const found = products.find((p) => {
      const pName = (p.productName || "").trim().toLowerCase();
      if (!pName) return false;
      return itemName.includes(pName) || pName.includes(itemName);
    });
    if (found) return found;
  }
  return null;
}

export function getItemImageSource(item: any, products: Product[]): string | null {
  if (item.customImageUrl && typeof item.customImageUrl === "string" && item.customImageUrl.trim()) {
    const resolved = resolveImageUrl(item.customImageUrl) || item.customImageUrl;
    if (resolved) return resolved;
  }

  const matched = findProductFromMaster(item, products);
  if (matched) {
    const matchRaw =
      matched.imageUrl ||
      matched.productImage ||
      matched.productImagePath ||
      (matched as any).image;
    if (matchRaw && typeof matchRaw === "string" && matchRaw.trim()) {
      const resolved = resolveImageUrl(matchRaw) || matchRaw;
      if (resolved) return resolved;
    }
  }

  const direct =
    item.imageUrl ||
    item.image ||
    item.productImage ||
    item.productImagePath;
  if (direct && typeof direct === "string" && direct.trim()) {
    const resolved = resolveImageUrl(direct) || direct;
    if (resolved) return resolved;
  }

  try {
    const raw = localStorage.getItem("isquare_product_images_cache_v1");
    if (raw) {
      const map = JSON.parse(raw);
      const candidates = [
        item.itemName,
        item.itemCode,
        item.productId != null ? String(item.productId) : null,
        matched?.productName,
        matched?.itemCode,
        matched?.productId != null ? String(matched.productId) : null,
      ].filter(Boolean) as string[];

      for (const key of candidates) {
        if (map[key]) return map[key];
        if (map[key.toLowerCase()]) return map[key.toLowerCase()];
      }

      const itemClean = (item.itemName || "").toLowerCase();
      for (const [k, v] of Object.entries(map)) {
        if (
          itemClean &&
          (itemClean.includes(k.toLowerCase()) || k.toLowerCase().includes(itemClean))
        ) {
          return v as string;
        }
      }
    }
  } catch { }

  return null;
}

/**
 * Robust asynchronous loader that resolves images as Data URLs.
 * 1. Checks if already a Data URL.
 * 2. Checks localStorage image cache.
 * 3. Tries fetch blob -> FileReader (avoids canvas taint).
 * 4. Falls back to Image + Canvas.
 */
export async function loadImageAsDataUrl(source?: string | null): Promise<string | null> {
  if (!source) return null;
  const trimmed = source.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("data:")) {
    return trimmed;
  }

  const cached = getProductImageCache(trimmed);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(trimmed, { mode: "cors" });
    if (response.ok) {
      const blob = await response.blob();
      const readerResult = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
      if (readerResult) return readerResult;
    }
  } catch { }

  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    const timeout = window.setTimeout(() => finish(null), 5000);
    const finish = (dataUrl: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      resolve(dataUrl);
    };

    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth || 100;
        canvas.height = image.naturalHeight || 100;
        const context = canvas.getContext("2d");
        if (!context) {
          finish(null);
          return;
        }
        context.drawImage(image, 0, 0);
        finish(canvas.toDataURL("image/png"));
      } catch {
        finish(null);
      }
    };
    image.onerror = () => finish(null);
    image.src = trimmed;
  });
}

/**
 * Main PDF export function:
 * Generates a clean, professional vector PDF matching the Customer-Facing Quotation Preview.
 * Excludes preview toolbars, buttons, and browser UI elements.
 */
export async function exportQuotationToPdf(
  quotation: Quotation,
  companyProfile?: CompanyProfile | null,
  customer?: Customer | null,
  showDiscount?: boolean,
  options?: ExportPdfOptions
) {
  const effectiveShowDiscount =
    showDiscount !== undefined ? showDiscount : hasQuotationDiscount(quotation);

  await generateProgrammaticPdf(
    quotation,
    companyProfile,
    customer,
    effectiveShowDiscount,
    options,
    false
  );
}

/**
 * Generates the exact same customer-facing Quotation PDF and returns its filename and base64 content
 * so it can be attached to outgoing quotation emails.
 */
export async function generateQuotationPdfBase64(
  quotation: Quotation,
  companyProfile?: CompanyProfile | null,
  customer?: Customer | null,
  showDiscount?: boolean,
  options?: ExportPdfOptions
): Promise<{ fileName: string; base64: string }> {
  const effectiveShowDiscount =
    showDiscount !== undefined ? showDiscount : hasQuotationDiscount(quotation);

  const result = await generateProgrammaticPdf(
    quotation,
    companyProfile,
    customer,
    effectiveShowDiscount,
    options,
    true
  );

  return result!;
}

/**
 * Programmatic jsPDF + autoTable generator that adheres 1:1 to the Customer-Facing Quotation Preview:
 * - Official iSQUARE corporate header & logo
 * - Company contact, address, GSTIN, and PAN
 * - Quotation reference number & proposal date strip
 * - Full customer information block with address & contact details
 * - Dynamic subject bar ("Sub: Offer for PPP") + introductory greeting
 * - Product table with orange header (#FF7900), white bold text, bulleted specs, and embedded product images
 * - Subtotal row matching preview
 * - Numbered commercial terms
 * - Closing message, official company stamp, and centered contact note
 * - Dynamic page numbers on every page
 * - Repeating table headers on subsequent pages
 */
async function generateProgrammaticPdf(
  quotation: Quotation,
  companyProfile?: CompanyProfile | null,
  customer?: Customer | null,
  showDiscount: boolean = true,
  options?: ExportPdfOptions,
  returnBase64: boolean = false
): Promise<{ fileName: string; base64: string } | void> {
  // 1. Resolve Master Products, Company Details, Employee Hierarchy & Linked Enquiry in parallel
  const [masterProducts, quotationDefault, liveCompanyProfile, employees, linkedEnquiry] =
    await Promise.all([
      options?.masterProducts && options.masterProducts.length > 0
        ? Promise.resolve(options.masterProducts)
        : productService.getAll().catch(() => [] as Product[]),
      fetchQuotationDefaultSafe(),
      companyProfile ? Promise.resolve(companyProfile) : fetchCompanyProfileSafe(),
      fetchEmployeeHierarchy(),
      fetchEnquiryByIdSafe(quotation.enquiryId),
    ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const rightX = pageWidth - PAGE_MARGIN;
  const rupeeMark = createRupeeMark();

  const quotationNumber =
    quotation.quotationNumber ||
    `QT-2026-${String(quotation.quotationId || 1).padStart(3, "0")}`;
  const quotationDate = formatProposalDate(quotation.quotationDate);

  // Customer-Facing Reference Display: Director-wise Quotation Reference Number (e.g., IA/01/2026)
  const displayEnquiryDateRef = quotationNumber;

  doc.setProperties({
    title: `${quotationNumber} Customer Quotation`,
    subject: "Customer-Facing Quotation Document",
    author: "iSQUARE Safety Equipments Pvt. Ltd.",
  });

  // 2. Company Details Resolution
  const companyName = companyProfile?.companyName || "iSQUARE Safety Equipments Pvt. Ltd.";
  const companyAddress = companyProfile?.address
    ? [
      companyProfile.address,
      companyProfile.city,
      companyProfile.state ? `${companyProfile.state} - ${companyProfile.pinCode || ""}` : companyProfile.pinCode,
      companyProfile.country || "India",
    ].filter(Boolean).join(", ")
    : "Plot 14, Electronic Zone, MIDC, pune, Maharashtra - 400710, India";
  const companyPhone = companyProfile?.phone || (companyProfile as any)?.mobileNo || "+91 98201 44521";
  const companyEmail = companyProfile?.email || "sales@isquare.com";
  const companyGstin = companyProfile?.gstin || "27AAAAA0000k";
  const companyPan = companyProfile?.pan || "SPDE2343R";
  // 2. Company Details Resolution (Quotation Defaults -> Company Profile -> fallback)
  const headerInfo = resolveCompanyHeaderInfo(quotationDefault, liveCompanyProfile);
  const companyName = headerInfo.companyName;

  // 3. Dynamic Two-Column Corporate Header (Logo on Left, Balanced Company Info on Right)
  const logoX = OUTER_BORDER_MARGIN + 3;
  const maxLogoW = 35;
  const maxLogoH = 26;
  let renderedLogoW = maxLogoW;
  let renderedLogoH = maxLogoH;
  try {
    const imgProps = doc.getImageProperties(ISQUARE_LOGO_BASE64);
    if (imgProps.width > 0 && imgProps.height > 0) {
      const scale = Math.min(maxLogoW / imgProps.width, maxLogoH / imgProps.height);
      renderedLogoW = imgProps.width * scale;
      renderedLogoH = imgProps.height * scale;
    }
  } catch {
    // fallback to maxLogoW / maxLogoH
  }

  const gapBetweenLogoAndText = 2.5;
  const detailsStartX = logoX + renderedLogoW + gapBetweenLogoAndText;
  const detailsEndX = pageWidth - OUTER_BORDER_MARGIN - 11;
  const detailsMaxW = Math.max(80, detailsEndX - detailsStartX);
  const headerDetailsCenterX = detailsStartX + detailsMaxW / 2;

  const upperCompanyName = companyName.toUpperCase();
  // Measure and fit Company Name (auto-scale down to 12.5pt before wrapping if needed)
  // Thin vertical navy divider between logo and company details
  doc.setDrawColor(0, 43, 85); // #002B55
  doc.setLineWidth(0.35);
  doc.line(PAGE_MARGIN + 23.5, 7, PAGE_MARGIN + 23.5, 23.5);

  // Center/Right Section: Company Name & Details
  const centerCenterX = (PAGE_MARGIN + 24 + rightX) / 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 43, 85); // #002B55
  doc.text("Isquare Safety Equipments Private Limited", centerCenterX, 10.5, { align: "center" });
  const headerDetailsCenterX = headerStartX + logoW + gapBetweenLogoAndText + detailsBlockW / 2;
  doc.setFont("times", "bold");
  let nameFontSize = 16;
  doc.setFontSize(nameFontSize);
  while (nameFontSize > 12.5 && doc.getTextWidth(upperCompanyName) > detailsMaxW) {
    nameFontSize -= 0.5;
    doc.setFontSize(nameFontSize);
  }
  const nameLines: string[] = doc.splitTextToSize(upperCompanyName, detailsMaxW);
  const nameLineHeight = nameFontSize * 0.3528 * 1.15;

  // Measure Address (auto-scale down to 8.0pt so single-line addresses stay on one line), Contact + Email, and GSTIN/PAN
  doc.setFont("times", "normal");
  let addrFontSize = 9.2;
  doc.setFontSize(addrFontSize);
  while (addrFontSize > 8.0 && headerInfo.companyAddress && doc.getTextWidth(headerInfo.companyAddress) > detailsMaxW) {
    addrFontSize -= 0.2;
    doc.setFontSize(addrFontSize);
  }
  const addrMaxW = detailsMaxW;
  const addrLines: string[] = headerInfo.companyAddress
    ? doc.splitTextToSize(headerInfo.companyAddress, addrMaxW)
    : [];
  const phoneText = headerInfo.companyPhone ? `Contact: ${headerInfo.companyPhone}` : "";
  const emailText = headerInfo.companyEmail ? `Email: ${headerInfo.companyEmail}` : "";
  const combinedContactEmail = [phoneText, emailText].filter(Boolean).join("   |   ");
  const contactLines: string[] = combinedContactEmail
    ? doc.getTextWidth(combinedContactEmail) <= addrMaxW
      ? [combinedContactEmail]
      : [phoneText, emailText].filter(Boolean)
    : [];
  const taxLineParts = [
    headerInfo.companyGstin ? `GSTIN: ${headerInfo.companyGstin}` : "",
    headerInfo.companyPan ? `PAN: ${headerInfo.companyPan}` : "",
  ].filter(Boolean);
  const taxText = taxLineParts.join("   |   ");
  const taxLines: string[] = taxText ? doc.splitTextToSize(taxText, addrMaxW) : [];

  const detailLineStep = 4.0;
  const nameBlockH = (nameLines.length - 1) * nameLineHeight;
  const totalSubLines = addrLines.length + contactLines.length + taxLines.length;
  const textVisualH =
    4.0 + nameBlockH + (totalSubLines > 0 ? 4.6 + (totalSubLines - 1) * detailLineStep : 0);
  const minHeaderH = renderedLogoH + 5.0;
  const headerBoxH = Math.max(minHeaderH, textVisualH + 8.0);
  const headerDividerY = OUTER_BORDER_MARGIN + headerBoxH;
  const logoTopY = OUTER_BORDER_MARGIN + (headerBoxH - renderedLogoH) / 2;
  let textCursorY = OUTER_BORDER_MARGIN + (headerBoxH - textVisualH) / 2 + 4.0;

  // Draw Company Name
  doc.setFont("times", "bold");
  doc.setFontSize(nameFontSize);
  doc.setTextColor(15, 23, 42);
  nameLines.forEach((line, idx) => {
    doc.text(line, headerDetailsCenterX, textCursorY, { align: "center" });
    if (idx < nameLines.length - 1) {
      textCursorY += nameLineHeight;
    }
  });
  textCursorY += 4.6;

  // Draw Address
  doc.setFont("times", "normal");
  doc.setFontSize(addrFontSize);
  doc.setTextColor(30, 41, 59);
  addrLines.forEach((line) => {
    doc.text(line, headerDetailsCenterX, textCursorY, { align: "center" });
    textCursorY += detailLineStep;
  });

  // Draw Contact & Email
  doc.setFontSize(9.2);
  contactLines.forEach((line) => {
    doc.text(line, headerDetailsCenterX, textCursorY, { align: "center" });
    textCursorY += detailLineStep;
  });

  // Draw GSTIN | PAN
  if (taxLines.length > 0) {
    doc.setFont("times", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    taxLines.forEach((line) => {
      doc.text(line, headerDetailsCenterX, textCursorY, { align: "center" });
      textCursorY += detailLineStep;
    });
  }

  try {
    doc.addImage(ISQUARE_LOGO_BASE64, "JPEG", logoX, logoTopY, renderedLogoW, renderedLogoH);
  } catch {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("ISQUARE SAFETY", logoX, logoTopY + renderedLogoH / 2);
  }

  // Slightly softer orange borders & lines for PDF
  const BORDER_ORANGE: [number, number, number] = [251, 146, 60];
  const SOFT_ORANGE: [number, number, number] = [253, 186, 116];

  // Orange horizontal divider below Header touching outer border edges
  const outerLeftX = OUTER_BORDER_MARGIN;
  const outerRightX = pageWidth - OUTER_BORDER_MARGIN;
  doc.setDrawColor(...BORDER_ORANGE);
  doc.setLineWidth(0.26);
  doc.line(outerLeftX, headerDividerY, outerRightX, headerDividerY);

  // 4. Quotation Reference & Date Row (Bold Ref: & Date: labels)
  const refRowY = headerDividerY + 5.5;
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Ref:", PAGE_MARGIN, refRowY);
  doc.text(displayEnquiryDateRef, PAGE_MARGIN + 10, refRowY);

  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Date:", rightX - 28, refRowY);
  doc.text(quotationDate, rightX, refRowY, { align: "right" });

  const refDividerY = refRowY + 3.5;
  doc.setDrawColor(...SOFT_ORANGE);
  doc.setLineWidth(0.28);
  doc.line(outerLeftX, refDividerY, outerRightX, refDividerY);

  // 5. Customer Information Block
  const infoTop = refDividerY + 2.5;

  // Resolve Customer Name
  const customerName =
    customer?.companyName ||
    (customer as any)?.company ||
    quotation.customerName ||
    customer?.customerName ||
    "Valued Customer";

  // Resolve Customer Address
  let customerAddress = options?.customerAddress || "";
  if (!customerAddress) {
    if ((quotation as any).customerAddress) {
      customerAddress = String((quotation as any).customerAddress).replace(/Mumbai/gi, "Pune");
    } else if (customer?.addresses && customer.addresses.length > 0) {
      const primary = customer.addresses.find((a) => a.isPrimary) || customer.addresses[0];
      const parts = [
        primary.address,
        primary.cityName,
        primary.stateName ? `${primary.stateName} - ${primary.pincode || ""}` : primary.pincode,
        "India",
      ].filter(Boolean);
      if (parts.length > 0) customerAddress = parts.join(", ").replace(/Mumbai/gi, "Pune");
    } else if ((customer as any)?.address) {
      customerAddress = ((customer as any).address as string).replace(/Mumbai/gi, "Pune");
    }
  }

  const customerDetails = customer as CustomerPdfDetails | null | undefined;
  const customerGstin =
    (quotation as any).customerGstin ||
    (customerDetails as any)?.taxNumber ||
    (customerDetails as any)?.gstNumber ||
    (customerDetails as any)?.gstin ||
    (customerDetails as any)?.gstNo ||
    "";
  const contactPerson =
    options?.contactPerson ||
    quotation.contactPerson ||
    customerDetails?.contactPerson ||
    customerDetails?.contactPersonName ||
    "";
  const contactPhone =
    options?.contactPhone ||
    (quotation as any).contactPhone ||
    (quotation as any).contactMobile ||
    customerDetails?.phone ||
    customer?.mobile ||
    "";
  const contactEmail =
    options?.contactEmail ||
    (quotation as any).contactEmail ||
    customerDetails?.email ||
    "";

  doc.setFontSize(7.5);
  const addressLines = customerAddress
    ? doc.splitTextToSize(customerAddress, contentWidth - 8)
    : [];

  let cardHeight = 11 + addressLines.length * 3.5;
  if (customerGstin) cardHeight += 3.5;
  if (contactPerson) cardHeight += 3.5;
  if (contactPhone) cardHeight += 3.5;
  if (contactEmail) cardHeight += 3.5;

  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text("To,", PAGE_MARGIN, infoTop + 2.5);

  doc.setFont("times", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(customerName.toUpperCase(), PAGE_MARGIN, infoTop + 7.5);

  let curY = infoTop + 7.5;
  if (addressLines.length > 0) {
    doc.setFont("times", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    addressLines.forEach((line: string) => {
      curY += 4.2;
      doc.text(line, PAGE_MARGIN, curY);
    });
  }

  if (customerGstin) {
    curY += 4.6;
    doc.setFont("times", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("GSTIN:", PAGE_MARGIN, curY);
    doc.setFont("times", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(customerGstin, PAGE_MARGIN + 20, curY);
  }

  if (contactPerson) {
    curY += 4.2;
    doc.setFont("times", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Kind Attn:", PAGE_MARGIN, curY);
    doc.setFont("times", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(contactPerson, PAGE_MARGIN + 20, curY);
  }

  if (contactPhone) {
    curY += 4.2;
    doc.setFont("times", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Mob. No.:", PAGE_MARGIN, curY);
    doc.setFont("times", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(contactPhone, PAGE_MARGIN + 20, curY);
  }

  if (contactEmail) {
    curY += 4.2;
    doc.setFont("times", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Email id:", PAGE_MARGIN, curY);
    doc.setFont("times", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(contactEmail, PAGE_MARGIN + 20, curY);
  }

  const dividerAfterCustY = curY + 4;
  doc.setDrawColor(...BORDER_ORANGE);
  doc.setLineWidth(0.3);
  doc.line(outerLeftX, dividerAfterCustY, outerRightX, dividerAfterCustY);

  // 6. Subject, Greeting & Introduction (Clean text format)
  const subY = dividerAfterCustY + 6;
  const subjectText = (quotation.subject || "").trim();
  const greetingText = (quotation.greeting || "").trim() || "Dear Sir/Madam,";
  const introText =
    (quotation.introduction || "").trim() ||
    "We take pleasure in submitting our competitive offer for your requirement.";
  const enquiryType = quotation.enquiryType || "New Product Requirement";
  const enquiryDate = quotation.enquiryDate || "";
  const enquiryInfoText = `Ref: ${enquiryType} DT: ${enquiryDate ? formatProposalDate(enquiryDate) : quotationDate}`;

  // SUBJECT: Offer for PPP
  doc.setFont("times", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`SUBJECT: ${subjectText}`, PAGE_MARGIN, subY);

  // Greeting
  doc.setFont("times", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(greetingText, PAGE_MARGIN, subY + 5);

  // Linked Enquiry Info
  doc.setFont("times", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(enquiryInfoText, PAGE_MARGIN, subY + 9.8);

  // Introduction
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(introText, PAGE_MARGIN, subY + 14.4);

  // 7. Product Table with Orange Header (#FF7900) & Professional Theme
  const tableStartY = subY + 18;
  const showImage = options?.showImage !== false;

  const headers = [
    "SR. NO.",
    "DESCRIPTION",
    ...(showImage ? ["IMAGE"] : []),
    "HSN/SAC CODE",
    "TAX (%)",
    "QTY",
    "UOM",
    "UNIT RATE (INR)",
    ...(showDiscount ? ["DISCOUNT (%)"] : []),
    "TOTAL AMOUNT (INR)",
  ];

  const rows: any[][] = [];
  const imageSources: Array<string | null> = [];

  (quotation.items || []).forEach((item, index) => {
    const itemDetails = item as QuotationItemPdfDetails;
    const totals = calculateItemTotals(
      item.quantity,
      item.rate,
      item.discountPercentage,
      item.gstRate
    );

    const matchedProd = findProductFromMaster(item, masterProducts);
    const itemImage = getItemImageSource(item, masterProducts);
    const hsnCode =
      itemDetails.hsnCode ||
      itemDetails.hsn ||
      matchedProd?.hsnCode ||
      "-";

    const specBullets = parseSpecificationBullets(
      item.specification || matchedProd?.specification
    );
    let descText = `${item.itemName}${item.brand ? ` (${item.brand})` : ""}`;
    if (specBullets.length > 0) {
      descText += "\n" + specBullets.map((b) => `•  ${b}`).join("\n");
    }

    rows.push([
      String(index + 1),
      descText,
      ...(showImage ? [""] : []), // Clean empty string - image drawn in didDrawCell
      hsnCode,
      `${item.gstRate}%`,
      String(item.quantity),
      item.unitName || "Nos",
      formatPdfNumber(item.rate),
      ...(showDiscount ? [`${item.discountPercentage}%`] : []),
      formatPdfNumber(totals.lineTotal),
    ]);
    imageSources.push(itemImage || null);

    // Linked accessories
    (item.accessories || []).forEach((accessory) => {
      const accessoryDetails = accessory as QuotationItemPdfDetails;
      const accessoryTotals = calculateItemTotals(
        accessory.quantity,
        accessory.rate,
        accessory.discountPercentage,
        accessory.gstRate
      );
      const accMatched = findProductFromMaster(accessory, masterProducts);
      const accessoryImage = getItemImageSource(accessory, masterProducts);
      const accHsn =
        accessoryDetails.hsnCode ||
        accessoryDetails.hsn ||
        accMatched?.hsnCode ||
        "-";

      let accDescText = `↳ [Accessory] ${accessory.itemName}`;
      const accBullets = parseSpecificationBullets(
        accessory.specification || accMatched?.specification
      );
      if (accBullets.length > 0) {
        accDescText += "\n" + accBullets.map((b) => `•  ${b}`).join("\n");
      }

      rows.push([
        "↳",
        accDescText,
        ...(showImage ? [""] : []),
        accHsn,
        `${accessory.gstRate}%`,
        String(accessory.quantity),
        accessory.unitName || "Nos",
        formatPdfNumber(accessory.rate),
        ...(showDiscount ? [`${accessory.discountPercentage}%`] : []),
        formatPdfNumber(accessoryTotals.lineTotal),
      ]);
      imageSources.push(accessoryImage || null);
    });
  });

  const embeddedImages = await Promise.all(imageSources.map(loadImageAsDataUrl));

  // Single-row calculated final amount matching Customer-Facing format
  const calculatedSubTotal = (quotation.items || []).reduce((acc, item) => {
    const itemTot = calculateItemTotals(
      item.quantity,
      item.rate,
      item.discountPercentage,
      item.gstRate
    ).lineTotal;
    const accTot = (item.accessories || []).reduce((aAcc, acc) => {
      return aAcc + calculateItemTotals(
        acc.quantity,
        acc.rate,
        acc.discountPercentage,
        acc.gstRate
      ).lineTotal;
    }, 0);
    return acc + itemTot + accTot;
  }, 0) || quotation.grandTotal || 0;

  if (rows.length > 0) {
    rows.push([
      {
        content: "SUB TOTAL",
        colSpan: 7 + (showImage ? 1 : 0) + (showDiscount ? 1 : 0),
        styles: {
          halign: "right",
          fontStyle: "bold",
          textColor: [15, 23, 42],
          fillColor: [248, 250, 252],
          fontSize: 9,
        },
      },
      {
        content: formatPdfNumber(calculatedSubTotal),
        styles: {
          halign: "right",
          fontStyle: "bold",
          textColor: [15, 23, 42],
          fillColor: [248, 250, 252],
          fontSize: 9.5,
        },
      },
    ]);

    // Amount in Words immediately below SUB TOTAL (aligned right, italic & not bold)
    rows.push([
      {
        content: convertNumberToIndianWords(calculatedSubTotal),
        colSpan: headers.length,
        styles: {
          halign: "right",
          fontStyle: "italic",
          textColor: [15, 23, 42],
          fillColor: [255, 255, 255],
          fontSize: 9.5,
        },
      },
    ]);
  }

  // Column widths definition flush to outer border (wider Description column; QTY/UOM never wrap)
  const tableWidth = outerRightX - outerLeftX;
  const fixedWidths = showImage
    ? showDiscount
      ? [11, 17, 18, 12, 10, 11, 20, 15, 23]
      : [11, 18, 19, 13, 11, 12, 22, 25]
    : showDiscount
      ? [11, 18, 12, 10, 11, 20, 15, 23]
      : [11, 19, 13, 11, 12, 22, 25];
  const productColumnWidth = tableWidth - fixedWidths.reduce((sum, width) => sum + width, 0);
  const columnWidths = [fixedWidths[0], productColumnWidth, ...fixedWidths.slice(1)];
  const hsnColIndex = showImage ? 3 : 2;
  const gstColIndex = hsnColIndex + 1;
  const qtyColIndex = hsnColIndex + 2;
  const uomColIndex = hsnColIndex + 3;
  const rateColumnIndex = hsnColIndex + 4;
  const discountColumnIndex = rateColumnIndex + 1;
  const totalColumnIndex = headers.length - 1;

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: outerLeftX, right: outerLeftX, bottom: FOOTER_SPACE + 6 },
    head: [headers],
    body: rows.length
      ? rows
      : [["1", "No products added to this quotation.", ...(showImage ? [""] : []), "", "", "", "", "", ...(showDiscount ? [""] : []), ""]],
    theme: "grid",
    showHead: "everyPage",
    headStyles: {
      fillColor: [241, 245, 249], // Clean Light Gray #F1F5F9
      textColor: [15, 23, 42],
      font: "times",
      fontSize: 8.25,
      fontStyle: "bold",
      cellPadding: 2.4,
      lineColor: BORDER_ORANGE,
      lineWidth: 0.24,
      halign: "center",
      valign: "middle",
    },
    styles: {
      font: "times",
      fontSize: 9.5,
      cellPadding: 2.5,
      overflow: "linebreak",
      valign: "middle",
      textColor: [15, 23, 42],
      lineColor: BORDER_ORANGE,
      lineWidth: 0.24,
    },
    alternateRowStyles: { fillColor: [255, 255, 255] },
    columnStyles: {
      0: { cellWidth: columnWidths[0], halign: "center" },
      1: {
        cellWidth: columnWidths[1],
        valign: "top",
        fontStyle: "normal",
        fontSize: 9.5,
        cellPadding: { top: 2.6, right: 4.5, bottom: 8, left: 5.2 },
        textColor: [15, 23, 42],
      },
      ...(showImage ? { 2: { cellWidth: columnWidths[2], halign: "center" as const } } : {}),
      [hsnColIndex]: { cellWidth: columnWidths[hsnColIndex], halign: "center" as const },
      [gstColIndex]: { cellWidth: columnWidths[gstColIndex], halign: "center" as const, fontStyle: "bold" as const, textColor: [37, 99, 235] as [number, number, number] },
      [qtyColIndex]: { cellWidth: columnWidths[qtyColIndex], halign: "center" as const },
      [uomColIndex]: { cellWidth: columnWidths[uomColIndex], halign: "center" as const },
      [rateColumnIndex]: { cellWidth: columnWidths[rateColumnIndex], halign: "right" as const },
      ...(showDiscount
        ? {
          [discountColumnIndex]: { cellWidth: columnWidths[discountColumnIndex], halign: "center" as const },
          [totalColumnIndex]: { cellWidth: columnWidths[totalColumnIndex], halign: "right" as const, fontStyle: "bold" as const },
        }
        : {
          [totalColumnIndex]: { cellWidth: columnWidths[totalColumnIndex], halign: "right" as const, fontStyle: "bold" as const },
        }),
    },
    didParseCell: (data) => {
      if (
        data.section === "body" &&
        data.column.index === 1 &&
        typeof data.cell.raw === "string"
      ) {
        const rawLines = data.cell.raw.split(/\r?\n/);
        const segments: Array<{ kind: "title" | "bullet" | "cont"; text: string }> = [];
        let bulletCount = 0;

        rawLines.forEach((rawLine) => {
          const trimmed = rawLine.trim();
          if (!trimmed) return;
          if (trimmed.startsWith("•")) {
            bulletCount += 1;
            const bulletText = trimmed.replace(/^•\s*/, "");
            doc.setFont("times", "normal");
            doc.setFontSize(9.5);
            const wrapped = doc.splitTextToSize(bulletText, Math.max(10, columnWidths[1] - 8.5));
            wrapped.forEach((wLine: string, wIdx: number) => {
              segments.push({ kind: wIdx === 0 ? "bullet" : "cont", text: wLine });
            });
          } else {
            doc.setFont("times", "bold");
            doc.setFontSize(11);
            const wrapped = doc.splitTextToSize(trimmed, Math.max(10, columnWidths[1] - 5.5));
            wrapped.forEach((wLine: string) => {
              segments.push({ kind: "title", text: wLine });
            });
          }
        });

        if (segments.length > 0) {
          (data.cell as any).__descSegments = segments;
          const requiredHeight = 4.8 + segments.length * 4.0 + bulletCount * 1.3 + 3.5;
          data.cell.styles.minCellHeight = Math.max(
            data.cell.styles.minCellHeight || 0,
            requiredHeight
          );
        }
      }
    },
    willDrawCell: (data) => {
      if (
        data.section === "body" &&
        data.column.index === 1 &&
        Array.isArray((data.cell as any).__descSegments)
      ) {
        data.cell.text = [];
      }
    },
    didDrawCell: (data) => {
      // Custom draw for Description cell: pre-wrapped Times New Roman bold title + hanging-indented bullets
      if (
        data.section === "body" &&
        data.column.index === 1 &&
        Array.isArray((data.cell as any).__descSegments)
      ) {
        const segments: Array<{ kind: "title" | "bullet" | "cont"; text: string }> = (
          data.cell as any
        ).__descSegments;
        const padX = data.cell.x + 2;
        let lineY = data.cell.y + 4.8;
        const lineStep = 4.0;

        segments.forEach((seg) => {
          if (seg.kind === "bullet") {
            lineY += 1.3;
            doc.setFont("times", "bold");
            doc.setFontSize(9.5);
            doc.setTextColor(15, 23, 42);
            doc.text("•", padX, lineY);
            doc.setFont("times", "normal");
            doc.setFontSize(9.5);
            doc.setTextColor(30, 41, 59);
            doc.text(seg.text, padX + 2.8, lineY);
          } else if (seg.kind === "cont") {
            doc.setFont("times", "normal");
            doc.setFontSize(9.5);
            doc.setTextColor(30, 41, 59);
            doc.text(seg.text, padX + 2.8, lineY);
          } else {
            doc.setFont("times", "bold");
            doc.setFontSize(11);
            doc.setTextColor(15, 23, 42);
            doc.text(seg.text, padX, lineY);
          }
          lineY += lineStep;
        });
        return;
      }
      // Draw image in cell
      if (showImage && data.section === "body" && data.column.index === 2) {
        const imageData = embeddedImages[data.row.index];
        if (imageData) {
          data.cell.text = [];
          const size = Math.min(14, data.cell.width - 2, data.cell.height - 2);
          doc.addImage(
            imageData,
            "PNG",
            data.cell.x + (data.cell.width - size) / 2,
            data.cell.y + (data.cell.height - size) / 2,
            size,
            size
          );
        } else {
          data.cell.text = [];
        }
        return;
      }
      // Draw rupee mark in Rate and Total columns
      if (
        data.section !== "body" ||
        (data.column.index !== rateColumnIndex && data.column.index !== totalColumnIndex) ||
        !rupeeMark
      ) {
        return;
      }
      const text = String(data.cell.text[0] || "");
      if (!text.trim()) return;
      const rightEdge = data.cell.x + data.cell.width - 2;
      const textWidth = doc.getTextWidth(text);
      drawCurrencyMark(doc, rupeeMark, rightEdge - textWidth - 2.5, data.cell.y + data.cell.height / 2 + 1);
    },
  });

  const finalTableY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
  let y = (finalTableY || tableStartY) + 6;

  // 8. Bottom Section: General Terms & Conditions
  let termsList: string[] = [];
  if (quotation.termsAndConditions && quotation.termsAndConditions.trim()) {
    const customLines = quotation.termsAndConditions
      .split(/\r?\n/)
      .map((l) => l.replace(/^\d+[\.\)]\s*/, "").replace(/Mumbai/gi, "Pune").trim())
      .filter(Boolean);
    termsList = customLines;
  } else {
    termsList = [
      "Delivery Schedule: 1–2 Weeks",
      "Payment Terms: 100% Against Proforma Invoice",
      "Freight: Extra at Actual",
      "Transit Insurance: In Your Scope",
      "Offer Validity: 30 Days",
      "Taxes: Extra at Actual",
    ];
  }

  // Check page height before General Terms & Conditions
  if (y + 36 > pageHeight - 15) {
    doc.addPage();
    y = PAGE_MARGIN + 5;
  }

  // General Terms Header (Plain text, no icon box or circles)
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("GENERAL TERMS & CONDITIONS", PAGE_MARGIN, y + 3.8);

  let termY = y + 9;
  termsList.forEach((term, idx) => {
    doc.setFont("times", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${idx + 1}.`, PAGE_MARGIN, termY);

    const colonIdx = term.indexOf(":");
    if (colonIdx > 0) {
      const labelPart = term.substring(0, colonIdx + 1);
      const valPart = term.substring(colonIdx + 1);

      doc.setFont("times", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(labelPart, PAGE_MARGIN + 5.2, termY);

      const labelWidth = doc.getTextWidth(labelPart);
      doc.setFont("times", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      doc.text(valPart, PAGE_MARGIN + 5.2 + labelWidth + 1, termY);
    } else {
      doc.setFont("times", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      doc.text(term, PAGE_MARGIN + 5.2, termY);
    }
    termY += 4.6;
  });

  // 9. Closing Section & Official Stamp (keep Closing + Stamp together)
  let closingY = termY + 3.5;
  if (closingY + 30 > pageHeight - 18) {
    doc.addPage();
    closingY = PAGE_MARGIN + 5;
  }

  const closingMsg =
    quotation.closingMessage ||
    "Thanking you and anticipating your valued order which shall have our best and prompt attention at all times.";

  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);

  const closingLines = doc.splitTextToSize(closingMsg, contentWidth);
  closingLines.forEach((cline: string) => {
    doc.text(cline, PAGE_MARGIN, closingY);
    closingY += 4.0;
  });

  closingY += 1;
  doc.setFont("times", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Yours Faithfully,", PAGE_MARGIN, closingY);
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${companyName.toUpperCase().includes("ISQUARE") ? "ISquare Safety Equipments PVT.LTD" : companyName}`, PAGE_MARGIN, closingY + 4.5);

  // Circular Blue Company Stamp
  try {
    doc.addImage(ISQUARE_SEAL_BASE64, "PNG", PAGE_MARGIN, closingY + 5.5, 19, 19);
  } catch (err) {
    console.warn("Could not embed stamp in signatory area:", err);
  }

  // 10. Resolve Contact Note for Every Page Footer
  const salesCoordinatorText = resolveSalesCoordinatorDisplay(
    quotation,
    customer,
    employees,
    companyProfile,
    linkedEnquiry
  );

  // 11. Pinned Bottom Contact Note, Divider, Softened Orange Page Outer Border & Page Numbering on Every Page
  const totalPages = doc.getNumberOfPages();
  const pinnedFooterDividerY = pageHeight - 16.5;
  const pinnedNoteY = pageHeight - 12.2;
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    if (page === totalPages) {
      doc.setDrawColor(...BORDER_ORANGE);
      doc.setLineWidth(0.3);
      doc.line(outerLeftX, pinnedFooterDividerY, outerRightX, pinnedFooterDividerY);

      doc.setFont("times", "normal");
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text(
        "Note: If you need any clarification or further assistance please feel free to contact",
        pageWidth / 2,
        pinnedNoteY,
        { align: "center" }
      );
      doc.text(salesCoordinatorText, pageWidth / 2, pinnedNoteY + 4.0, { align: "center" });
    }

    doc.setDrawColor(...BORDER_ORANGE);
    doc.setLineWidth(0.4);
    doc.rect(outerLeftX, OUTER_BORDER_MARGIN, outerRightX - outerLeftX, pageHeight - OUTER_BORDER_MARGIN * 2);
    doc.setFont("times", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Page ${page} of ${totalPages}`, rightX, pageHeight - 6.0, {
      align: "right",
    });
  }

  if (returnBase64) {
    const dataUri = doc.output("datauristring");
    const commaIdx = dataUri.indexOf(",");
    const base64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
    return { fileName: `${quotationNumber}.pdf`, base64 };
  }

  doc.save(`${quotationNumber}_CustomerQuotation.pdf`);
}

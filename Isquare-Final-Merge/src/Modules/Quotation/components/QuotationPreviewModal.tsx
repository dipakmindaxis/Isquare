import React, { useState, useEffect, useMemo } from "react";
import {
  Printer,
  FileText,
  Package,
  CheckCircle,
  RefreshCw,
  ShoppingCart,
  FileSpreadsheet,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import type { Quotation, CompanyProfile, Product, QuotationDefault } from "../models/quotationModels";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";
import type { Contact } from "../../RSM/Pages/Master/Contact/Types/ContactTypes";
import { getContactById, getContactsByCompanyId } from "../../RSM/Pages/Master/Contact/Services/ContactService";
import { formatINR, calculateItemTotals, hasQuotationDiscount, convertNumberToIndianWords } from "../utils/quotationCalculations";
import { exportQuotationToPdf, loadImageAsDataUrl } from "../utils/quotationExportPdf";
import { exportQuotationToCustomerExcel } from "../utils/quotationExportExcel";
import { ISQUARE_SEAL_BASE64 } from "../utils/isquareSealBase64";
import { ISQUARE_LOGO_BASE64 } from "../utils/isquareLogoBase64";
import {
  isCustomerFormatQuotation,
  getCustomerQuotationFile,
  downloadOriginalCustomerQuotation,
} from "../utils/customerQuotationStorage";
import { resolveImageUrl, productService, generateEnquiryDateQuotationNumber } from "../services/quotationService";
import {
  fetchEmployeeHierarchy,
  fetchEnquiryByIdSafe,
  resolveSalesCoordinatorDisplay,
  type EmployeeHierarchyRecord,
} from "../utils/salesCoordinatorHelper";
import {
  fetchQuotationDefaultSafe,
  fetchCompanyProfileSafe,
  resolveCompanyHeaderInfo,
} from "../utils/companyHeaderHelper";

interface QuotationPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  quotation: Quotation;
  companyProfile?: CompanyProfile | null;
  customer?: Customer | null;
  onRequestApproval?: () => void;
  onCreateRevision?: () => void;
  onConvertToOrder?: () => void;
  isConvertingToOrder?: boolean;
  onUpdateFields?: (fields: { subject?: string; greeting?: string; introduction?: string; closingMessage?: string }) => void;
}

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

export function findProductFromMaster(item: any, products: Product[]): Product | null {
  if (!products || products.length === 0) return null;
  const itemPid = item.productId ?? item.ProductId;
  const itemCode = (item.itemCode ?? item.ItemCode ?? "").trim().toLowerCase();
  const itemName = (item.itemName ?? item.ItemName ?? "").trim().toLowerCase();

  // 1. By Product ID
  if (itemPid != null && Number(itemPid) > 0) {
    const found = products.find((p) => Number(p.productId) === Number(itemPid));
    if (found) return found;
  }

  // 2. By Item Code
  if (itemCode) {
    const found = products.find(
      (p) => (p.itemCode || "").trim().toLowerCase() === itemCode
    );
    if (found) return found;
  }

  // 3. By Exact Item Name
  if (itemName) {
    const found = products.find(
      (p) => (p.productName || "").trim().toLowerCase() === itemName
    );
    if (found) return found;
  }

  // 4. By Substring Match (e.g. itemName contains productName or vice versa)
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
  // 1. Direct on line item
  const direct =
    item.customImageUrl ||
    item.imageUrl ||
    item.image ||
    item.productImage ||
    item.productImagePath;
  if (direct && typeof direct === "string" && direct.trim()) {
    const resolved = resolveImageUrl(direct) || direct;
    if (resolved) return resolved;
  }

  // 2. Match with Product Master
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

  // 3. Local storage image cache fallback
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

export const QuotationPreviewModal: React.FC<QuotationPreviewModalProps> = ({
  isOpen,
  onClose,
  quotation,
  companyProfile,
  customer,
  onRequestApproval,
  onCreateRevision,
  onConvertToOrder,
  isConvertingToOrder = false,
  onUpdateFields,
}) => {
  const hasDiscount = useMemo(() => hasQuotationDiscount(quotation), [quotation]);
  const [showDiscount, setShowDiscount] = useState<boolean>(hasDiscount);
  const [showImage, setShowImage] = useState<boolean>(true);
  const [masterProducts, setMasterProducts] = useState<Product[]>([]);
  const [resolvedImages, setResolvedImages] = useState<Record<string, string>>({});
  const [contactRecord, setContactRecord] = useState<Contact | null>(null);

  const [editableSubject, setEditableSubject] = useState<string>(
    quotation.subject !== undefined && quotation.subject !== null
      ? quotation.subject
      : "Offer for PPP"
  );
  const [editableGreeting, setEditableGreeting] = useState<string>(
    quotation.greeting !== undefined && quotation.greeting !== null
      ? quotation.greeting
      : "Dear Sir/Madam,"
  );
  const [editableIntroduction, setEditableIntroduction] = useState<string>(
    quotation.introduction !== undefined && quotation.introduction !== null
      ? quotation.introduction
      : "We take pleasure in submitting our competitive offer for your requirement."
  );
  const [editableClosingMessage, setEditableClosingMessage] = useState<string>(
    quotation.closingMessage ||
    "Thanking you and anticipating your valued order which shall have our best and prompt attention at all times."
  );
  const [employees, setEmployees] = useState<EmployeeHierarchyRecord[]>([]);
  const [linkedEnquiry, setLinkedEnquiry] = useState<any | null>(null);
  const [quotationDefault, setQuotationDefault] = useState<QuotationDefault | null>(null);
  const [liveCompanyProfile, setLiveCompanyProfile] = useState<CompanyProfile | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    Promise.all([
      fetchEmployeeHierarchy(),
      fetchEnquiryByIdSafe(quotation.enquiryId),
      fetchQuotationDefaultSafe(),
      fetchCompanyProfileSafe(),
    ]).then(([empList, enq, qDef, cProf]) => {
      if (!mounted) return;
      setEmployees(empList);
      setLinkedEnquiry(enq);
      setQuotationDefault(qDef);
      setLiveCompanyProfile(cProf);
    });
    return () => {
      mounted = false;
    };
  }, [isOpen, quotation.enquiryId]);

  useEffect(() => {
    if (quotation.subject !== undefined && quotation.subject !== null) {
      setEditableSubject(quotation.subject);
    }
    if (quotation.greeting !== undefined && quotation.greeting !== null) {
      setEditableGreeting(quotation.greeting);
    }
    if (quotation.introduction !== undefined && quotation.introduction !== null) {
      setEditableIntroduction(quotation.introduction);
    }
    if (quotation.closingMessage !== undefined && quotation.closingMessage !== null) {
      setEditableClosingMessage(quotation.closingMessage);
    }
  }, [quotation.subject, quotation.greeting, quotation.introduction, quotation.closingMessage, isOpen]);

  useEffect(() => {
    setShowDiscount(hasDiscount);
    setShowImage(true);
  }, [hasDiscount, isOpen]);

  // Resolve Contact Record using ContactService to ensure real contact data
  useEffect(() => {
    let isMounted = true;
    if (!isOpen) return;

    const resolveContact = async () => {
      const contactId = (quotation as any).contactPersonId || (quotation as any).contactId;
      const compId = quotation.customerId || customer?.companyId || (customer as any)?.customerId;

      if (contactId && Number(contactId) > 0) {
        try {
          const c = await getContactById(Number(contactId));
          if (isMounted && c) {
            setContactRecord(c);
            return;
          }
        } catch {
          // ignore
        }
      }

      if (compId && Number(compId) > 0) {
        try {
          const contacts = await getContactsByCompanyId(Number(compId));
          if (isMounted && contacts.length > 0) {
            const targetName = (quotation as any).contactPerson || "";
            const matched = targetName
              ? contacts.find(
                (c) => (c.fullName || "").trim().toLowerCase() === targetName.trim().toLowerCase()
              ) || contacts[0]
              : contacts[0];
            setContactRecord(matched || null);
            return;
          }
        } catch {
          // ignore
        }
      }

      if (isMounted) {
        setContactRecord(null);
      }
    };

    resolveContact();
    return () => {
      isMounted = false;
    };
  }, [
    isOpen,
    (quotation as any).contactPersonId,
    (quotation as any).contactId,
    quotation.customerId,
    customer?.companyId,
    (customer as any)?.customerId,
    (quotation as any).contactPerson,
  ]);

  // Pre-load Product Master and convert all images into base64 Data URLs
  useEffect(() => {
    let isMounted = true;
    if (!isOpen) return;

    const loadMasterAndImages = async () => {
      let prods = masterProducts;
      if (prods.length === 0) {
        try {
          prods = await productService.getAll();
          if (isMounted) {
            setMasterProducts(prods);
          }
        } catch (err) {
          console.warn("Failed to load products for quotation preview:", err);
          prods = [];
        }
      }

      const uniqueSources = new Set<string>();
      for (const item of quotation.items || []) {
        const imgSource = getItemImageSource(item, prods);
        if (imgSource) uniqueSources.add(imgSource);
        for (const acc of item.accessories || []) {
          const accImgSource = getItemImageSource(acc, prods);
          if (accImgSource) uniqueSources.add(accImgSource);
        }
      }

      const map: Record<string, string> = {};
      await Promise.all(
        Array.from(uniqueSources).map(async (src) => {
          try {
            const dataUrl = await loadImageAsDataUrl(src);
            if (dataUrl) {
              map[src] = dataUrl;
            }
          } catch {
            // keep raw source
          }
        })
      );

      if (isMounted) {
        setResolvedImages((prev) => ({ ...prev, ...map }));
      }
    };

    loadMasterAndImages();
    return () => {
      isMounted = false;
    };
  }, [isOpen, quotation.items]);

  if (!isOpen) return null;

  const isUploadedCustomerFormat = isCustomerFormatQuotation(
    quotation.quotationId,
    quotation
  );
  const uploadedFileRecord = getCustomerQuotationFile(quotation.quotationId);

  // Quotation Number (Enquiry-date-based reference)
  const quotationNumber =
    quotation.quotationNumber ||
    generateEnquiryDateQuotationNumber(quotation.enquiryDate, [], quotation.revisionNumber);

  // Customer-Facing Reference Display: Director-wise Quotation Reference Number (e.g., IA/01/2026)
  const displayEnquiryDateRef = quotationNumber;

  // Company details resolution for Customer-Facing Preview Header (Quotation Defaults -> Company Profile -> fallback)
  const resolvedHeader = resolveCompanyHeaderInfo(
    quotationDefault,
    liveCompanyProfile || companyProfile
  );
  const companyDisplayName = resolvedHeader.companyName;
  const companyDisplayAddress = resolvedHeader.companyAddress;
  const companyDisplayPhone = resolvedHeader.companyPhone;
  const companyDisplayEmail = resolvedHeader.companyEmail;
  const companyDisplayGstin = resolvedHeader.companyGstin;
  const companyDisplayPan = resolvedHeader.companyPan;
  const companyLogo = ISQUARE_LOGO_BASE64;
  const companyName = resolvedHeader.companyName;

  const customerGstin =
    quotation.customerGstin ||
    customer?.gstin ||
    (customer as any)?.taxNumber ||
    (customer as any)?.gstNumber ||
    (customer as any)?.gstNo ||
    "";

  const enquiryType = quotation.enquiryType || "New Product Requirement";
  const enquiryDate = quotation.enquiryDate || "";

  // Dynamic Sales Coordinator and Reporting Director footer contact
  const salesCoordinatorText = resolveSalesCoordinatorDisplay(
    quotation,
    customer,
    employees,
    companyProfile,
    linkedEnquiry
  );

  // Customer Name & Address resolution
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
      return ((customer as any).address as string).replace(/Mumbai/gi, "Pune");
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

  const handlePrint = async () => {
    const printableElement = document.getElementById("printableDocument");
    if (!printableElement) {
      window.print();
      return;
    }

    try {
      // 1. Wait for images inside printable document to fully load
      const images = Array.from(printableElement.querySelectorAll("img"));
      await Promise.all(
        images.map((img) => {
          if (img.complete && img.naturalHeight !== 0) return Promise.resolve(true);
          return new Promise((resolve) => {
            img.onload = () => resolve(true);
            img.onerror = () => resolve(true);
            setTimeout(() => resolve(true), 2500);
          });
        })
      );

      // 1b. Synchronize live inputs, textareas, and row break-inside hints
      const textareaValues: string[] = [];
      printableElement.querySelectorAll("textarea").forEach((txt) => {
        textareaValues.push(txt.value);
      });
      printableElement.querySelectorAll("input").forEach((inp) => {
        inp.setAttribute("value", inp.value);
      });
      printableElement.querySelectorAll("tbody tr").forEach((row) => {
        const htmlRow = row as HTMLElement;
        if (htmlRow.offsetHeight > 0 && htmlRow.offsetHeight <= 220) {
          htmlRow.setAttribute("data-keep-together", "true");
        } else {
          htmlRow.removeAttribute("data-keep-together");
        }
      });

      // 2. Remove any previous print iframe
      const oldFrame = document.getElementById("quotationPrintFrame");
      if (oldFrame) {
        oldFrame.remove();
      }

      // 3. Create isolated iframe for clean native printing without UI/layout interference
      const printFrame = document.createElement("iframe");
      printFrame.id = "quotationPrintFrame";
      printFrame.style.position = "fixed";
      printFrame.style.right = "0";
      printFrame.style.bottom = "0";
      printFrame.style.width = "0";
      printFrame.style.height = "0";
      printFrame.style.border = "0";
      printFrame.style.zIndex = "-9999";
      document.body.appendChild(printFrame);

      const frameDoc = printFrame.contentWindow?.document || printFrame.contentDocument;
      if (!frameDoc || !printFrame.contentWindow) {
        window.print();
        return;
      }

      // 4. Collect stylesheets from parent document (inline CSS rules first so live production builds never print unstyled)
      let inlinedCss = "";
      let fallbackLinksHtml = "";
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          const rules = Array.from(sheet.cssRules || []);
          inlinedCss += rules.map((r) => r.cssText).join("\n") + "\n";
        } catch {
          if (sheet.href) {
            fallbackLinksHtml += `<link rel="stylesheet" href="${sheet.href}" />`;
          }
        }
      });
      const stylesHtml = `${fallbackLinksHtml}<style>${inlinedCss}</style>`;

      // 5. Dedicated A4 print styling for exact colors, borders, and multi-page pagination
      const printSpecificCss = `
        <style>
          @page {
            size: A4 portrait;
            margin: 4mm;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
            box-sizing: border-box;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            font-family: 'Times New Roman', Times, serif !important;
            font-size: 11.5px;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
          }
          #printableDocument {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            margin: 0 !important;
            padding: 6px 12px !important;
            background: #ffffff !important;
            border: 2px solid #FF7900 !important;
            box-decoration-break: clone !important;
            -webkit-box-decoration-break: clone !important;
            box-shadow: none !important;
            overflow: visible !important;
            font-family: 'Times New Roman', Times, serif !important;
          }
          #printableDocument > :not([hidden]) ~ :not([hidden]) {
            margin-top: 4px !important;
          }
          #printableDocument .-mx-4,
          #printableDocument .sm\\:-mx-5 {
            margin-left: -12px !important;
            margin-right: -12px !important;
          }
          #printableDocument .py-2 {
            padding-top: 3px !important;
            padding-bottom: 3px !important;
          }
          #printableDocument .pb-3 {
            padding-bottom: 5px !important;
          }
          #printableDocument .my-2 {
            margin-top: 3px !important;
            margin-bottom: 3px !important;
          }
          #printableDocument .pt-2 {
            padding-top: 2px !important;
          }
          #printableDocument .pt-3 {
            padding-top: 4px !important;
          }
          #printableDocument .pb-1 {
            padding-bottom: 1px !important;
          }
          #printableDocument .mb-2 {
            margin-bottom: 3px !important;
          }
          #printableDocument .mt-auto {
            margin-top: 4px !important;
          }
          #printableDocument .space-y-1\\.5 > :not([hidden]) ~ :not([hidden]) {
            margin-top: 2px !important;
          }
          #printableDocument .w-20 {
            width: 80px !important;
            min-width: 80px !important;
            white-space: nowrap !important;
          }
          #printableDocument input,
          #printableDocument textarea {
            border: none !important;
            outline: none !important;
            box-shadow: none !important;
            background: transparent !important;
            resize: none !important;
            overflow: hidden !important;
            padding: 0 !important;
            appearance: none !important;
            -webkit-appearance: none !important;
          }
          #printableDocument textarea {
            min-height: 0 !important;
            line-height: 1.25 !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          #printableDocument .overflow-x-auto {
            display: block !important;
            overflow: visible !important;
            border-bottom: none !important;
          }
          #printableDocument .min-w-\\[280px\\] {
            min-width: 0 !important;
          }
          table {
            width: 100% !important;
            max-width: 100% !important;
            border-collapse: collapse !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
          }
          table th, table td {
            padding-top: 3.5px !important;
            padding-bottom: 3.5px !important;
          }
          table tbody tr:last-child td {
            border-bottom: 1px solid #FF7900 !important;
          }
          thead {
            display: table-header-group !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          tbody {
            page-break-inside: auto !important;
            break-inside: auto !important;
          }
          tr {
            page-break-inside: auto !important;
            break-inside: auto !important;
          }
          tr[data-keep-together="true"] {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          #printableDocument .print-text-block {
            white-space: pre-wrap !important;
            word-break: break-word !important;
            overflow: visible !important;
            height: auto !important;
            min-height: 0 !important;
            line-height: 1.3 !important;
          }
          #printableDocument .mt-auto {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          img {
            max-width: 100% !important;
            height: auto;
          }
          .header-flex {
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
          }
          .header-logo {
            height: 100px !important;
            width: auto !important;
            max-height: 100px !important;
          }
          #printableDocument .h-20.w-20 {
            height: 56px !important;
            width: 56px !important;
          }
          #printableDocument .w-24.h-24 {
            width: 54px !important;
            height: 54px !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          img[alt*="Stamp"], img[alt*="Seal"] {
            max-height: 54px !important;
            width: auto !important;
          }
        </style>
      `;

      frameDoc.open();
      frameDoc.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${quotationNumber}_CustomerQuotation</title>
    ${stylesHtml}
    ${printSpecificCss}
  </head>
  <body class="bg-white text-slate-800 p-0 m-0">
    <div id="printableDocument" class="space-y-4 text-xs text-slate-800 bg-white">
      ${printableElement.innerHTML}
    </div>
  </body>
</html>`);
      frameDoc.close();

      // 5b. Convert cloned textareas into natural flow blocks so multi-line text never clips across pages
      const clonedTextareas = Array.from(frameDoc.querySelectorAll("textarea"));
      clonedTextareas.forEach((ta, idx) => {
        const div = frameDoc.createElement("div");
        div.className = `${ta.className} print-text-block`;
        div.textContent = textareaValues[idx] ?? ta.value ?? ta.textContent ?? "";
        ta.parentNode?.replaceChild(div, ta);
      });

      // 6. Wait for all stylesheets, fonts, and images inside iframe to be ready
      const frameLinks = Array.from(frameDoc.querySelectorAll("link[rel='stylesheet']"));
      const frameImages = Array.from(frameDoc.querySelectorAll("img"));
      await Promise.all([
        ...frameLinks.map((lnk) => {
          const linkEl = lnk as HTMLLinkElement;
          if (linkEl.sheet) return Promise.resolve(true);
          return new Promise((resolve) => {
            linkEl.onload = () => resolve(true);
            linkEl.onerror = () => resolve(true);
            setTimeout(() => resolve(true), 2500);
          });
        }),
        ...frameImages.map((img) => {
          if (img.complete && img.naturalHeight !== 0) return Promise.resolve(true);
          return new Promise((resolve) => {
            img.onload = () => resolve(true);
            img.onerror = () => resolve(true);
            setTimeout(() => resolve(true), 2500);
          });
        }),
        frameDoc.fonts?.ready ? frameDoc.fonts.ready.catch(() => true) : Promise.resolve(true),
      ]);

      // 7. Trigger native browser Print dialog
      setTimeout(() => {
        try {
          printFrame.contentWindow?.focus();
          printFrame.contentWindow?.print();
        } catch (e) {
          console.warn("Iframe print error, falling back to window.print():", e);
          window.print();
        }
      }, 300);
    } catch (err) {
      console.warn("Print preparation failed, falling back to window.print():", err);
      window.print();
    }
  };

  const handleExportPDF = async () => {
    try {
      const pdfQuote: Quotation = {
        ...quotation,
        quotationNumber: quotationNumber,
        subject: editableSubject,
        greeting: editableGreeting,
        introduction: editableIntroduction,
        closingMessage: editableClosingMessage,
        customerGstin: customerGstin,
        enquiryType: enquiryType,
        enquiryDate: enquiryDate,
      };
      await exportQuotationToPdf(pdfQuote, companyProfile, customer, showDiscount, {
        contactPerson,
        contactPhone,
        contactEmail,
        customerAddress,
        masterProducts,
        showImage,
      });
      toast.success("PDF exported successfully");
    } catch (e) {
      console.error("PDF export failed:", e);
      toast.error("Failed to generate PDF");
    }
  };

  const handleExportExcel = async () => {
    try {
      if (isUploadedCustomerFormat) {
        const ok = downloadOriginalCustomerQuotation(quotation.quotationId);
        if (ok) {
          toast.success("Downloaded original customer quotation file");
          return;
        }
      }
      const excelQuote: Quotation & {
        customerAddress?: string;
        contactPhone?: string;
        contactEmail?: string;
      } = {
        ...quotation,
        quotationNumber: quotationNumber,
        subject: editableSubject,
        greeting: editableGreeting,
        introduction: editableIntroduction,
        closingMessage: editableClosingMessage,
        customerGstin: customerGstin,
        customerAddress: customerAddress,
        contactPerson: contactPerson || quotation.contactPerson,
        contactPhone: contactPhone,
        contactEmail: contactEmail,
        enquiryType: enquiryType,
        enquiryDate: enquiryDate,
      };
      await exportQuotationToCustomerExcel(
        excelQuote,
        showDiscount,
        companyProfile,
        customer,
        masterProducts,
        showImage
      );
      toast.success("Excel exported successfully");
    } catch (e) {
      console.error("Excel export failed:", e);
      toast.error("Failed to generate Excel file");
    }
  };

  // General Terms list matching Reference Screenshot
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

  // Single-row calculated final amount matching Excel format (e.g. ₹699.74 for sample)
  const calculatedSubTotal = (() => {
    const itemsSum = (quotation.items || []).reduce((acc, item) => {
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
    }, 0);
    return itemsSum > 0 ? itemsSum : (quotation.grandTotal || quotation.taxableAmount || 0);
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto print:p-0 print:bg-white print:static print:inset-auto print:overflow-visible">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-gray-200 my-4 sm:my-8 flex flex-col max-h-[96vh] overflow-hidden print:shadow-none print:border-none print:my-0 print:max-h-none print:overflow-visible print:w-full print:max-w-none">
        {/* Top Action Bar (hidden on print) */}
        <div className="p-3 sm:px-6 border-b border-gray-800 flex flex-wrap items-center justify-between gap-3 bg-[#00234a] text-white shrink-0 print:hidden">
          <div className="flex items-center gap-2.5">
            <FileText size={18} className="text-[#FF7900] shrink-0" />
            <h3 className="font-bold text-sm tracking-tight text-white">
              Customer-Facing Quotation Format
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Show/Hide Discount Column Toggle */}
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-200 hover:text-white select-none bg-white/10 px-3 py-1.5 rounded-xl border border-white/20 transition">
              <input
                type="checkbox"
                checked={showDiscount}
                onChange={(e) => setShowDiscount(e.target.checked)}
                className="w-4 h-4 rounded text-[#FF7900] focus:ring-0 focus:ring-offset-0 cursor-pointer"
              />
              <span>Show Discount Column</span>
            </label>

            {/* Show/Hide Image Column Toggle */}
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-200 hover:text-white select-none bg-white/10 px-3 py-1.5 rounded-xl border border-white/20 transition">
              <input
                type="checkbox"
                checked={showImage}
                onChange={(e) => setShowImage(e.target.checked)}
                className="w-4 h-4 rounded text-[#FF7900] focus:ring-0 focus:ring-offset-0 cursor-pointer"
              />
              <span>Show Image Column</span>
            </label>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition cursor-pointer"
              title="Export quotation to Excel (.xlsx)"
            >
              <FileSpreadsheet size={14} />
              <span>Export to Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-xs transition cursor-pointer"
              title="Export quotation to PDF (.pdf)"
            >
              <Download size={14} />
              <span>Export to PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FF7900] hover:bg-[#e06800] text-white shadow-xs transition cursor-pointer"
              title="Print quotation document"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
            >
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* Customer-Facing Quotation Sheet Body (matches Reference Screenshot) */}
        <div
          id="printableDocument"
          className="px-4 sm:px-5 py-4 m-0 border-2 border-[#FF7900] rounded-none overflow-y-auto [&::-webkit-scrollbar]:hidden flex flex-col space-y-3.5 flex-1 text-[13px] text-slate-800 bg-white relative print:m-0 print:px-4 print:py-4 print:overflow-visible print:max-h-none"
          style={{
            minHeight: "100%",
            scrollbarWidth: "none",
            msOverflowStyle: "none",
            fontFamily: "'Times New Roman', Times, serif",
          }}
        >
          {/* Customer file notice banner (if uploaded format) */}
          {isUploadedCustomerFormat && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-amber-900 print:hidden">
              <div className="flex items-center gap-2">
                <FileSpreadsheet size={18} className="text-amber-600 shrink-0" />
                <div>
                  <p className="text-xs font-semibold">
                    Customer-Formatted Quotation Document
                  </p>
                  <p className="text-[11px] text-amber-700">
                    File: {uploadedFileRecord?.fileName || "Original Customer Quotation.xlsx"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const ok = downloadOriginalCustomerQuotation(quotation.quotationId);
                  if (ok) toast.success("Downloaded original file");
                  else toast.error("Original file could not be retrieved");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
              >
                <Download size={13} />
                <span>Download Original</span>
              </button>
            </div>
          )}

          {/* 1. Corporate Letterhead Header Centered with Logo Close to Company Name (No Vertical Line) */}
          <div className="-mx-4 sm:-mx-5 px-4 sm:px-5 pb-3 border-b border-[#FF7900]">
            <div className="header-flex flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-2.5">
              {/* Left Section: Official ISQUARE SAFETY® logo */}
              <div className="shrink-0 flex items-center justify-center">
                <img
                  src={companyLogo}
                  alt="ISQUARE SAFETY® Logo"
                  className="header-logo h-28 w-auto object-contain max-h-32 shrink-0"
                  style={{ height: "108px", width: "auto" }}
                />
              </div>

              {/* Company Name & details centered */}
              <div className="text-center space-y-0.5 flex-1">
                <h2 className="text-xl sm:text-2xl md:text-[23px] font-bold tracking-tight text-slate-900 uppercase">
                  {companyDisplayName}
                </h2>
                <p className="text-xs sm:text-[12.5px] print:text-[10.5px] font-medium text-slate-600 leading-snug">
                  {companyDisplayAddress}
                </p>
                <p className="text-xs sm:text-[13px] text-slate-600 font-medium leading-snug">
                  <span>Contact: {companyDisplayPhone}</span>
                  <span className="mx-2 text-slate-300">|</span>
                  <span>Email: {companyDisplayEmail}</span>
                </p>
                <p className="text-xs sm:text-[13px] text-slate-700 font-semibold leading-snug">
                  {companyDisplayGstin && <span>GSTIN: {companyDisplayGstin}</span>}
                  {companyDisplayGstin && companyDisplayPan && <span className="mx-2">|</span>}
                  {companyDisplayPan && <span>PAN: {companyDisplayPan}</span>}
                </p>
              </div>
            </div>
          </div>

          {/* Quotation Reference & Date Row */}
          <div className="-mx-4 sm:-mx-5 px-4 sm:px-5 py-2 border-b border-orange-300 flex flex-wrap justify-between items-center text-[13px]">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900">Ref:</span>
              <span className="font-bold text-slate-900 tracking-wide text-sm">{displayEnquiryDateRef}</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-900 font-bold">
              <span className="font-bold text-slate-900">Date:</span>
              <span className="font-bold text-slate-900">{formatProposalDate(quotation.quotationDate)}</span>
            </div>
          </div>

          {/* 2. Customer Information Block */}
          <div className="-mx-4 sm:-mx-5 px-4 sm:px-5 py-2 border-b border-[#FF7900] text-[13px] text-slate-700 space-y-1">
            <div className="font-semibold text-slate-500">To,</div>
            <h4 className="font-bold text-[15px] text-slate-900 uppercase tracking-tight">
              {customerName}
            </h4>
            {customerAddress && (
              <p className="text-xs sm:text-[13px] text-slate-600 leading-snug">
                {customerAddress}
              </p>
            )}
            <div className="pt-1 space-y-0.5 text-xs sm:text-[13px] text-slate-700">
              {customerGstin && (
                <div>
                  <span className="font-semibold text-slate-800 inline-block w-20 whitespace-nowrap">GSTIN:</span>
                  <span className="text-slate-700">{customerGstin}</span>
                </div>
              )}
              {contactPerson && (
                <div>
                  <span className="font-semibold text-slate-800 inline-block w-20 whitespace-nowrap">Kind Attn:</span>
                  <span className="font-medium text-slate-700">{contactPerson}</span>
                </div>
              )}
              {contactPhone && (
                <div>
                  <span className="font-semibold text-slate-800 inline-block w-20 whitespace-nowrap">Mob. No.:</span>
                  <span className="text-slate-700">{contactPhone}</span>
                </div>
              )}
              {contactEmail && (
                <div>
                  <span className="font-semibold text-slate-800 inline-block w-20 whitespace-nowrap">Email id:</span>
                  <span className="text-slate-700">{contactEmail}</span>
                </div>
              )}
            </div>
          </div>

          {/* 3. Subject, Greeting, Ref & Introduction (Clean text format without pill/box) */}
          <div className="my-2 space-y-1 text-[13px] text-slate-800">
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-slate-900 text-[13px] sm:text-sm shrink-0">
                SUBJECT:
              </span>
              <input
                type="text"
                value={editableSubject}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditableSubject(val);
                  onUpdateFields?.({ subject: val });
                }}
                placeholder="Offer for PPP"
                className="flex-1 bg-transparent font-bold text-slate-900 text-[13px] sm:text-sm outline-none border-none p-0"
                title="Subject"
              />
            </div>

            {/* 2. Greeting: Bold text */}
            <div>
              <input
                type="text"
                value={editableGreeting}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditableGreeting(val);
                  onUpdateFields?.({ greeting: val });
                }}
                placeholder="Dear Sir/Madam,"
                className="w-full bg-transparent font-bold text-slate-900 text-[13px] sm:text-sm outline-none border-none p-0"
                title="Greeting"
              />
            </div>

            {/* Linked Enquiry Information */}
            {(enquiryType || enquiryDate) && (
              <p className="text-[13px] font-bold text-slate-800 pt-0.5">
                Ref: {enquiryType || "New Product Requirement"} DT: {enquiryDate ? formatProposalDate(enquiryDate) : formatProposalDate(quotation.quotationDate)}
              </p>
            )}

            {/* 3. Introduction */}
            <div>
              <textarea
                rows={2}
                value={editableIntroduction}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditableIntroduction(val);
                  onUpdateFields?.({ introduction: val });
                }}
                placeholder="We take pleasure in submitting our competitive offer for your requirement."
                className="w-full bg-transparent text-slate-600 text-xs sm:text-[13px] leading-relaxed outline-none resize-none border-none p-0"
                title="Introduction"
              />
            </div>
          </div>

          {/* 4. Product Table Flush to Outer Boundary with Light Gray Header & Orange Borders */}
          <div className="shrink-0 -mx-4 sm:-mx-5 border-y border-[#FF7900] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-900 text-[11px] font-bold uppercase tracking-wider border-b border-[#FF7900]">
                  <th className="p-2 w-8 text-center border-r border-[#FF7900]">SR. NO.</th>
                  <th className="px-2.5 py-2 text-left border-r border-[#FF7900] min-w-[280px]">DESCRIPTION</th>
                  {showImage && (
                    <th className="p-1.5 w-16 text-center border-r border-[#FF7900]">IMAGE</th>
                  )}
                  <th className="p-1.5 w-16 text-center border-r border-[#FF7900]">HSN/SAC CODE</th>
                  <th className="p-1.5 w-12 text-center border-r border-[#FF7900]">TAX (%)</th>
                  <th className="p-1.5 w-10 text-center border-r border-[#FF7900]">QTY</th>
                  <th className="p-1.5 w-10 text-center border-r border-[#FF7900]">UOM</th>
                  <th className="p-1.5 w-20 text-center border-r border-[#FF7900]">UNIT RATE (INR)</th>
                  {showDiscount && (
                    <th className="p-1.5 w-14 text-center border-r border-[#FF7900]">DISCOUNT (%)</th>
                  )}
                  <th className="p-2 w-24 text-right pr-3">TOTAL AMOUNT (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FF7900] bg-white text-[13px]">
                {(quotation.items || []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={8 + (showImage ? 1 : 0) + (showDiscount ? 1 : 0)}
                      className="p-8 text-center text-slate-400"
                    >
                      No products added to this quotation.
                    </td>
                  </tr>
                ) : (
                  quotation.items!.map((item, idx) => {
                    const calc = calculateItemTotals(
                      item.quantity,
                      item.rate,
                      item.discountPercentage,
                      item.gstRate
                    );

                    // Robust image resolution checking direct item, master products, and cache
                    const matchedProd = findProductFromMaster(item, masterProducts);
                    const itemImg = getItemImageSource(item, masterProducts);
                    const resolvedDataUrl = itemImg ? resolvedImages[itemImg] : null;

                    const hsnCode =
                      item.hsnCode ||
                      (item as any).hsn ||
                      matchedProd?.hsnCode ||
                      (matchedProd as any)?.hsn ||
                      "—";

                    const specBullets = parseSpecificationBullets(
                      item.specification || matchedProd?.specification
                    );

                    return (
                      <React.Fragment key={idx}>
                        <tr className="hover:bg-slate-50/50 transition border-b border-[#FF7900]">
                          {/* 1. # */}
                          <td className="p-2.5 align-middle text-center font-semibold text-slate-700 border-r border-[#FF7900]">
                            {idx + 1}
                          </td>

                          {/* 2. Product Name & Specification */}
                          <td className="px-2.5 py-2.5 align-top border-r border-[#FF7900]">
                            <div className="font-bold text-slate-900 text-[15px] leading-snug">
                              {item.itemName}
                              {item.brand ? ` (${item.brand})` : ""}
                            </div>
                            {specBullets.length > 0 && (
                              <ul className="mt-1.5 space-y-1.5 text-[13px] text-slate-700 leading-relaxed">
                                {specBullets.map((bullet, bIdx) => (
                                  <li key={bIdx} className="flex items-start gap-1.5">
                                    <span className="text-slate-500 font-bold text-[13px] shrink-0 leading-relaxed">
                                      •
                                    </span>
                                    <span>{bullet}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>

                          {/* 3. Image */}
                          {showImage && (
                            <td className="p-2 align-middle text-center border-r border-[#FF7900]">
                              <div className="h-20 w-20 flex items-center justify-center mx-auto overflow-hidden">
                                {itemImg ? (
                                  <img
                                    src={resolvedDataUrl || itemImg}
                                    alt={item.itemName}
                                    className="max-h-20 max-w-[80px] object-contain drop-shadow-xs"
                                    crossOrigin="anonymous"
                                    loading="eager"
                                  />
                                ) : null}
                              </div>
                            </td>
                          )}

                          {/* 4. HSN Code */}
                          <td className="p-2.5 align-middle text-center text-[11px] text-slate-700 border-r border-[#FF7900]">
                            {hsnCode}
                          </td>

                          {/* 5. GST (%) */}
                          <td className="p-2.5 align-middle text-center font-semibold text-blue-600 border-r border-[#FF7900]">
                            {item.gstRate}%
                          </td>

                          {/* 6. Qty */}
                          <td className="p-2.5 align-middle text-center font-semibold text-slate-800 border-r border-[#FF7900]">
                            {item.quantity}
                          </td>

                          {/* 7. UOM */}
                          <td className="p-2.5 align-middle text-center font-medium text-slate-600 border-r border-[#FF7900]">
                            {item.unitName || "Nos"}
                          </td>

                          {/* 8. Rate (INR) */}
                          <td className="p-2.5 align-middle text-center font-medium text-slate-800 border-r border-[#FF7900]">
                            {formatINR(item.rate)}
                          </td>

                          {/* Discount (%) */}
                          {showDiscount && (
                            <td className="p-2.5 align-middle text-center text-slate-700 border-r border-[#FF7900]">
                              {item.discountPercentage}%
                            </td>
                          )}

                          {/* Total (INR) */}
                          <td className="p-2.5 align-middle text-right pr-3 font-bold text-slate-900">
                            {formatINR(calc.lineTotal)}
                          </td>
                        </tr>

                        {/* Accessories linked to parent item */}
                        {item.accessories &&
                          item.accessories.map((acc, aIdx) => {
                            const aCalc = calculateItemTotals(
                              acc.quantity,
                              acc.rate,
                              acc.discountPercentage,
                              acc.gstRate
                            );
                            const accMatched = findProductFromMaster(acc, masterProducts);
                            const accImg = getItemImageSource(acc, masterProducts);
                            const resolvedAccDataUrl = accImg ? resolvedImages[accImg] : null;

                            const accHsn =
                              acc.hsnCode ||
                              (acc as any).hsn ||
                              accMatched?.hsnCode ||
                              (accMatched as any)?.hsn ||
                              "—";

                            return (
                              <tr
                                key={`acc-${aIdx}`}
                                className="bg-slate-50/50 text-[11px] border-b border-slate-300"
                              >
                                <td className="p-2 align-middle text-center text-slate-400 border-r border-slate-300">
                                  ↳
                                </td>
                                <td className="p-2 pl-4 align-middle border-r border-slate-300">
                                  <span className="font-semibold text-slate-800">
                                    [Accessory] {acc.itemName}
                                  </span>
                                  {acc.specification && (
                                    <div className="text-slate-500 text-[10px] mt-0.5">
                                      {acc.specification}
                                    </div>
                                  )}
                                </td>
                                {showImage && (
                                  <td className="p-2 align-middle text-center border-r border-slate-300">
                                    <div className="h-14 w-14 flex items-center justify-center mx-auto overflow-hidden">
                                      {accImg ? (
                                        <img
                                          src={resolvedAccDataUrl || accImg}
                                          alt={acc.itemName}
                                          className="max-h-14 max-w-[56px] object-contain"
                                          crossOrigin="anonymous"
                                        />
                                      ) : (
                                        <Package size={14} className="text-slate-300" />
                                      )}
                                    </div>
                                  </td>
                                )}
                                <td className="p-2 align-middle text-center text-[10px] text-slate-600 border-r border-slate-300">
                                  {accHsn}
                                </td>
                                <td className="p-2 align-middle text-center font-bold text-blue-600 border-r border-slate-300">
                                  {acc.gstRate}%
                                </td>
                                <td className="p-2 align-middle text-center font-semibold text-slate-800 border-r border-slate-300">
                                  {acc.quantity}
                                </td>
                                <td className="p-2 align-middle text-center font-medium text-slate-600 border-r border-slate-300">
                                  {acc.unitName || "Nos"}
                                </td>
                                <td className="p-2 align-middle text-center font-medium text-slate-800 border-r border-slate-300">
                                  {formatINR(acc.rate)}
                                </td>
                                {showDiscount && (
                                  <td className="p-2 align-middle text-center text-slate-600 border-r border-slate-300">
                                    {acc.discountPercentage}%
                                  </td>
                                )}
                                <td className="p-2 align-middle text-right pr-3 font-bold text-slate-800">
                                  {formatINR(aCalc.lineTotal)}
                                </td>
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })
                )}

                {/* Sub Total row inside product table */}
                {(quotation.items || []).length > 0 && (
                  <tr className="bg-slate-50 font-bold border-t border-[#FF7900]">
                    <td
                      colSpan={7 + (showImage ? 1 : 0) + (showDiscount ? 1 : 0)}
                      className="p-2.5 text-right font-bold text-slate-800 border-r border-[#FF7900] uppercase tracking-wider text-xs"
                    >
                      SUB TOTAL
                    </td>
                    <td className="p-2.5 text-right pr-3 font-bold text-sm text-slate-900">
                      {formatINR(calculatedSubTotal)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Amount in Words immediately below SUB TOTAL */}
          <div className="shrink-0 -mx-4 sm:-mx-5 !mt-0 border-b border-[#FF7900] px-4 py-2 text-[13px] flex justify-end items-center text-right">
            <span className="italic font-normal text-slate-700">
              {convertNumberToIndianWords(calculatedSubTotal)}
            </span>
          </div>

          {/* 4. Bottom Section: Commercial Terms */}
          <div className="shrink-0 pt-2">
            <div className="mb-2">
              <span className="text-[13px] font-bold tracking-wider uppercase text-slate-900">
                GENERAL TERMS &amp; CONDITIONS
              </span>
            </div>
            <div className="space-y-1.5 text-[13px] text-slate-700">
              {termsList.map((term, tIdx) => {
                const colonIdx = term.indexOf(":");
                const hasColon = colonIdx > 0;
                const label = hasColon ? term.substring(0, colonIdx + 1) : "";
                const val = hasColon ? term.substring(colonIdx + 1).trim() : term;
                return (
                  <div key={tIdx} className="flex items-baseline gap-1.5">
                    <span className="font-bold text-slate-800 text-xs sm:text-[13px] shrink-0">
                      {tIdx + 1}.
                    </span>
                    <div className="text-xs sm:text-[13px] leading-snug">
                      {hasColon ? (
                        <>
                          <span className="font-bold text-slate-800">{label} </span>
                          <span className="font-normal text-slate-700">{val}</span>
                        </>
                      ) : (
                        <span>{term}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. Closing Section */}
          <div className="pt-2 text-[13px] text-slate-700 space-y-1 flex-1 flex flex-col">
            <textarea
              rows={2}
              value={editableClosingMessage}
              onChange={(e) => {
                const val = e.target.value;
                setEditableClosingMessage(val);
                onUpdateFields?.({ closingMessage: val });
              }}
              placeholder="Thanking you and anticipating your valued order which shall have our best and prompt attention at all times."
              className="w-full bg-transparent text-slate-700 font-medium text-xs sm:text-[13px] leading-relaxed outline-none resize-none border-none p-0"
              title="Closing Message"
            />
            <div className="font-semibold text-slate-800 pt-1">Yours Faithfully,</div>
            <div className="font-bold text-slate-900">
              For {companyName.toUpperCase().includes("ISQUARE") ? "ISquare Safety Equipments PVT.LTD" : companyName}
            </div>

            {/* Circular Blue Company Stamp */}
            <div className="pt-2 pb-1">
              <div className="w-24 h-24 shrink-0 flex items-center justify-start">
                <img
                  src={ISQUARE_SEAL_BASE64}
                  alt="iSQUARE Company Stamp"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Centered Contact Note & Page Counter Pinned at Bottom */}
            <div
              className="-mx-4 sm:-mx-5 px-4 sm:px-5 pt-3 pb-1 mt-auto border-t border-[#FF7900] relative flex flex-col items-center justify-center gap-1"
              style={{ fontFamily: "'Times New Roman', Times, serif" }}
            >
              <div className="space-y-0.5 text-center" style={{ fontFamily: "'Times New Roman', Times, serif" }}>
                <p className="text-[11px] text-slate-500" style={{ fontFamily: "'Times New Roman', Times, serif" }}>
                  Note: If you need any clarification or further assistance please feel free to contact
                </p>
                <p className="text-[11px] text-slate-600" style={{ fontFamily: "'Times New Roman', Times, serif" }}>
                  {salesCoordinatorText}
                </p>
              </div>
              <div className="sm:absolute sm:right-5 sm:bottom-1 text-[10px] text-slate-500 font-medium" style={{ fontFamily: "'Times New Roman', Times, serif" }}>
                Page 1 of 1
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Workflow Actions (hidden on print) */}
        {(onCreateRevision || onRequestApproval || onConvertToOrder) && (
          <div className="p-3 sm:p-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Quotation ID: #{quotation.quotationId}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {onCreateRevision && (
                <button
                  type="button"
                  onClick={onCreateRevision}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition"
                >
                  <RefreshCw size={13} />
                  <span>Create Revision (+R)</span>
                </button>
              )}

              {onRequestApproval && (
                <button
                  type="button"
                  onClick={onRequestApproval}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition"
                >
                  <CheckCircle size={13} />
                  <span>Approval Workflow</span>
                </button>
              )}

              {onConvertToOrder && (
                <button
                  type="button"
                  onClick={onConvertToOrder}
                  disabled={isConvertingToOrder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60"
                >
                  <ShoppingCart size={13} />
                  <span>
                    {isConvertingToOrder
                      ? "Converting..."
                      : "Convert to Sales Order"}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Print Media Styles for High-Fidelity A4 Printing */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 4mm;
          }
          html, body {
            background: white !important;
            height: auto !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          #root,
          #root > div,
          .h-screen,
          [class*="h-screen"],
          [class*="overflow-hidden"],
          [class*="overflow-y-auto"],
          main,
          .fixed,
          [class*="max-w-4xl"] {
            height: auto !important;
            max-height: none !important;
            min-height: auto !important;
            overflow: visible !important;
            position: static !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
          }
          aside,
          nav,
          header,
          .print\\:hidden,
          [class*="Sidebar"],
          [class*="Navbar"] {
            display: none !important;
          }
          #printableDocument {
            display: block !important;
            position: static !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            background: white !important;
            color: #0f172a !important;
            border: none !important;
            box-shadow: none !important;
            overflow: visible !important;
          }
          table {
            page-break-inside: auto;
          }
          thead {
            display: table-header-group;
          }
          tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
        }
      `}</style>
    </div>
  );
};

export default QuotationPreviewModal;

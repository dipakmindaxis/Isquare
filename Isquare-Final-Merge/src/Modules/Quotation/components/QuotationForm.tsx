import React, { useState, useEffect, useMemo } from "react";
import {
  FileText,
  ClipboardList,
} from "lucide-react";
import { toast } from "sonner";
import type {
  Quotation,
  QuotationItem,
  QuotationCharge,
  Product,
  CompanyProfile,
} from "../models/quotationModels";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";
import type { PaymentTerm } from "../../RSM/Pages/Recruitment/PaymentTerm/Services/PaymentTermService";
import QuotationInformation from "./QuotationInformation";
import QuotationItemsTable from "./QuotationItemsTable";
import QuotationPricing from "./QuotationPricing";
import QuotationTerms from "./QuotationTerms";
import QuotationSummary from "./QuotationSummary";
import QuotationPreviewModal from "./QuotationPreviewModal";
import { AddProductModal } from "./AddProductModal";
import {
  getProductStock,
} from "./QuotationItemRow";
import {
  calculateQuotationTotals,
  calculateProfitPercentage,
  STANDARD_UOMS,
} from "../utils/quotationCalculations";
import {
  quotationDefaultService,
  companyProfileService,
  resolveImageUrl,
  getProductUom,
  resolveUomId,
  quotationService,
} from "../services/quotationService";

interface QuotationFormProps {
  initialQuotation?: Partial<Quotation> | null;
  customers: Customer[];
  availableProducts: Product[];
  paymentTerms: PaymentTerm[];
  availableUoms?: { id: number; name: string; code?: string }[];
  onSave: (quotationData: Quotation) => Promise<void>;
  onCancel: () => void;
  onRequestApproval?: (quotationId: number, reason: string) => Promise<void>;
  onRefreshCustomers?: () => Promise<void>;
  isEditMode?: boolean;
}

export const QuotationForm: React.FC<QuotationFormProps> = ({
  initialQuotation,
  customers,
  availableProducts,
  paymentTerms,
  availableUoms,
  onSave,
  onCancel,
  onRequestApproval,
  onRefreshCustomers,
  isEditMode = false,
}) => {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null);

  // Add Product Modal & Catalog State
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
  const [targetRowIndex, setTargetRowIndex] = useState<number | null>(null);
  const [extraProducts, setExtraProducts] = useState<Product[]>([]);

  // Merge newly created products with availableProducts seamlessly
  const combinedProducts = useMemo(() => {
    if (!extraProducts.length) return availableProducts;
    const existingIds = new Set(
      availableProducts.map((p: any) => Number(p.productId ?? p.ProductId ?? p.id))
    );
    const newlyAdded = extraProducts.filter(
      (p: any) => !existingIds.has(Number(p.productId ?? p.ProductId ?? p.id))
    );
    return [...newlyAdded, ...availableProducts];
  }, [availableProducts, extraProducts]);

  // Form State
  const [quotationNumber, setQuotationNumber] = useState<string>(
    initialQuotation?.quotationNumber || ""
  );

  const [enquiryDate, setEnquiryDate] = useState<string | null>(
    initialQuotation?.enquiryDate || null
  );
  const [enquiryType, setEnquiryType] = useState<string | null>(
    initialQuotation?.enquiryType || null
  );
  const [salesCoordinatorName, setSalesCoordinatorName] = useState<string | null>(
    initialQuotation?.salesCoordinatorName || null
  );
  const [salesCoordinatorPhone, setSalesCoordinatorPhone] = useState<string | null>(
    initialQuotation?.salesCoordinatorPhone || null
  );
  const [customerGstin, setCustomerGstin] = useState<string | null>(
    initialQuotation?.customerGstin || null
  );
  const [closingMessage, setClosingMessage] = useState<string>(
    initialQuotation?.closingMessage ||
    "Thanking you and anticipating your valued order which shall have our best and prompt attention at all times."
  );
  const [revisionNumber, setRevisionNumber] = useState<number>(
    initialQuotation?.revisionNumber ?? 0
  );

  const [customerId, setCustomerId] = useState<number>(() => {
    if (initialQuotation?.customerId) return initialQuotation.customerId;
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const qCompId = searchParams.get("companyId");
      if (qCompId && Number(qCompId) > 0) return Number(qCompId);
    } catch {
      // ignore
    }
    return 0;
  });

  // Resolve customer GSTIN automatically when customerId changes
  useEffect(() => {
    if (customerId && customers && customers.length > 0) {
      const found = customers.find(c => Number(c.customerId || (c as any).companyId) === Number(customerId));
      if (found) {
        const gstin = found.gstin || (found as any).taxNumber || null;
        if (gstin) setCustomerGstin(gstin);
      }
    }
  }, [customerId, customers]);

  const [contactId, setContactId] = useState<number | null>(
    initialQuotation?.contactPersonId || null
  );
  const [contactPerson, setContactPerson] = useState<string>(
    initialQuotation?.contactPerson || ""
  );
  const [contactPhone, setContactPhone] = useState<string | null>(
    (initialQuotation as any)?.contactPhone || null
  );
  const [contactEmail, setContactEmail] = useState<string | null>(
    (initialQuotation as any)?.contactEmail || null
  );
  const [enquiryId, setEnquiryId] = useState<number | null>(
    initialQuotation?.enquiryId ?? null
  );
  const [enquiryRef, setEnquiryRef] = useState<string>(
    initialQuotation?.enquiryRef || ""
  );

  // Preview Director-wise quotation reference number without consuming a sequence number
  useEffect(() => {
    if (
      isEditMode ||
      (initialQuotation?.quotationNumber &&
        initialQuotation.quotationNumber !== "QT-2026-DRAFT" &&
        !initialQuotation.quotationNumber.includes("DRAFT"))
    ) {
      if (initialQuotation?.quotationNumber) {
        setQuotationNumber(initialQuotation.quotationNumber);
      }
      return;
    }

    if (!customerId && (!enquiryId || enquiryId <= 0)) {
      setQuotationNumber("Auto-generated on save");
      return;
    }

    let cancelled = false;
    quotationService
      .previewReference(customerId, enquiryId)
      .then((preview) => {
        if (cancelled) return;
        if (preview?.quotationNumber) {
          setQuotationNumber(preview.quotationNumber);
        } else {
          setQuotationNumber("Auto-generated on save");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQuotationNumber("Auto-generated on save");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isEditMode, customerId, enquiryId, initialQuotation?.quotationNumber]);

  useEffect(() => {
    if (initialQuotation) {
      if (initialQuotation.customerId) setCustomerId(initialQuotation.customerId);
      if (initialQuotation.contactPersonId !== undefined) setContactId(initialQuotation.contactPersonId);
      if (initialQuotation.contactPerson) setContactPerson(initialQuotation.contactPerson);
      if ((initialQuotation as any)?.contactPhone !== undefined) setContactPhone((initialQuotation as any).contactPhone);
      if ((initialQuotation as any)?.contactEmail !== undefined) setContactEmail((initialQuotation as any).contactEmail);
      if (initialQuotation.enquiryId !== undefined) setEnquiryId(initialQuotation.enquiryId);
      if (initialQuotation.enquiryRef !== undefined) setEnquiryRef(initialQuotation.enquiryRef || "");
      if (initialQuotation.enquiryDate !== undefined) setEnquiryDate(initialQuotation.enquiryDate);
      if (initialQuotation.enquiryType !== undefined) setEnquiryType(initialQuotation.enquiryType);
      if (initialQuotation.customerGstin !== undefined) setCustomerGstin(initialQuotation.customerGstin);
      if (initialQuotation.salesCoordinatorName !== undefined) setSalesCoordinatorName(initialQuotation.salesCoordinatorName);
      if (initialQuotation.salesCoordinatorPhone !== undefined) setSalesCoordinatorPhone(initialQuotation.salesCoordinatorPhone);
      if (initialQuotation.closingMessage !== undefined && initialQuotation.closingMessage !== null) setClosingMessage(initialQuotation.closingMessage);
      if (initialQuotation.subject !== undefined && initialQuotation.subject !== null) setSubject(initialQuotation.subject);
      if (initialQuotation.greeting !== undefined && initialQuotation.greeting !== null) setGreeting(initialQuotation.greeting);
      if (initialQuotation.introduction !== undefined && initialQuotation.introduction !== null) setIntroduction(initialQuotation.introduction);
      if (initialQuotation.items && initialQuotation.items.length > 0) setItems(initialQuotation.items);
      if (initialQuotation.charges && initialQuotation.charges.length > 0) setCharges(initialQuotation.charges);
      if (initialQuotation.freightCharges !== undefined && initialQuotation.freightCharges !== null) {
        setFreightCharges(initialQuotation.freightCharges);
      }
      if (initialQuotation.installationCharges !== undefined && initialQuotation.installationCharges !== null) {
        setInstallationCharges(initialQuotation.installationCharges);
      }
      if (initialQuotation.otherCharges !== undefined && initialQuotation.otherCharges !== null) {
        setOtherCharges(initialQuotation.otherCharges);
      }
      if ((initialQuotation as any)?.freightType) {
        setFreightType((initialQuotation as any).freightType);
      } else if (initialQuotation.quotationId) {
        setFreightType((initialQuotation.freightCharges ?? 0) > 0 ? "Custom value" : "Inclusive");
      }
      if ((initialQuotation as any)?.installationType) {
        setInstallationType((initialQuotation as any).installationType);
      } else if (initialQuotation.quotationId) {
        setInstallationType((initialQuotation.installationCharges ?? 0) > 0 ? "Custom value" : "At your scope");
      }
    }
  }, [initialQuotation]);
  const [quotationDate, setQuotationDate] = useState<string>(
    initialQuotation?.quotationDate || new Date().toISOString()
  );
  const [status, setStatus] = useState<string>(
    initialQuotation?.status || "Draft"
  );
  const [approvalStatus] = useState<string | null>(
    initialQuotation?.approvalStatus || null
  );

  // Helper to create a fresh unselected product row
  const createEmptyItem = (index: number = 1): QuotationItem => ({
    quotationItemId: 0,
    quotationId: initialQuotation?.quotationId || 0,
    productId: null,
    parentQuotationItemId: null,
    isAccessory: false,
    isCustom: false,
    itemCode: "",
    itemName: "",
    brand: "",
    specification: "",
    quantity: 1,
    unitOfMeasurementId: 1,
    unitName: "Nos",
    rate: 0,
    discountPercentage: 0,
    discountAmount: 0,
    gstRate: 0,
    taxableAmount: 0,
    taxAmount: 0,
    lineTotal: 0,
    displayOrder: index,
    isActive: true,
    isDeleted: false,
    accessories: [],
    hsnCode: "",
    purchaseRate: null,
    profitPercentage: null,
    profit: null,
    stock: null,
  });

  // Line items state - starts with 1 unselected dropdown row for new quotation, or uses initialQuotation.items in edit mode
  const [items, setItems] = useState<QuotationItem[]>(() => {
    if (initialQuotation?.items && initialQuotation.items.length > 0) {
      return initialQuotation.items;
    }
    return [createEmptyItem(1)];
  });

  // Synchronize line items with latest master specifications when products loads/updates
  useEffect(() => {
    if (!combinedProducts || combinedProducts.length === 0) return;

    setItems((prevItems) => {
      let hasChanges = false;
      const updated = prevItems.map((item) => {
        let prod: Product | undefined;
        if (item.productId != null && Number(item.productId) > 0) {
          prod = combinedProducts.find((p) => Number(p.productId) === Number(item.productId));
        } else if (!item.hasCustomSpecification) {
          // If unlinked (like initial template row), match by itemCode or itemName
          prod = combinedProducts.find(
            (p) =>
              (item.itemCode &&
                p.itemCode &&
                (p.itemCode.toLowerCase() === item.itemCode.toLowerCase() ||
                  p.itemCode.replace(/[-_0]/g, "").toLowerCase() ===
                  item.itemCode.replace(/[-_0]/g, "").toLowerCase())) ||
              (item.itemName &&
                p.productName &&
                p.productName.toLowerCase() === item.itemName.toLowerCase())
          );
        }

        if (prod) {
          const latestSpec = prod.specification || "";
          const updates: Partial<QuotationItem> = {};

          if (!item.productId) {
            updates.productId = prod.productId;
            updates.itemCode = prod.itemCode || item.itemCode;
            hasChanges = true;
          }

          // If specification hasn't been manually customized in this quotation session,
          // keep it synchronized with the latest master specification
          if (!item.hasCustomSpecification && item.specification !== latestSpec) {
            updates.specification = latestSpec;
            hasChanges = true;
          }

          // Also keep master product image synchronized if no custom quotation override
          if (!item.customImageUrl) {
            const rawImg =
              (prod as any).productImageUrl ||
              (prod as any).ProductImageUrl ||
              prod.imageUrl ||
              prod.productImage ||
              prod.productImagePath ||
              null;
            if (rawImg && item.productImage !== rawImg) {
              updates.productImage = rawImg;
              (updates as any).productImageUrl = rawImg;
              updates.productImagePath = rawImg;
              updates.imageUrl = resolveImageUrl(rawImg) || rawImg;
              hasChanges = true;
            }
          }

          // Synchronize UOM from master only if not yet set on item
          const masterUom =
            prod.unitName?.trim() ||
            (prod as any).uom?.trim() ||
            getProductUom(prod.productId, prod) ||
            STANDARD_UOMS.find((u) => u.id === prod.unitOfMeasurementId)?.name ||
            "Nos";
          if (!item.unitName) {
            updates.unitName = masterUom;
            hasChanges = true;
          }

          const prodPR =
            prod.purchaseRate != null && !isNaN(Number(prod.purchaseRate))
              ? Number(prod.purchaseRate)
              : null;
          if (item.purchaseRate === undefined || (item.purchaseRate === null && prodPR !== null)) {
            updates.purchaseRate = prodPR;
            hasChanges = true;
          }

          const prodStock =
            prod.stock != null && !isNaN(Number(prod.stock))
              ? Math.round(Number(prod.stock))
              : null;
          if (item.stock === undefined || (item.stock === null && prodStock !== null)) {
            updates.stock = prodStock;
            hasChanges = true;
          }

          const effPR = updates.purchaseRate !== undefined ? updates.purchaseRate : item.purchaseRate;
          const currentQty = Math.max(0, Number(item.quantity) || 1);
          const taxableAmt = item.taxableAmount ?? (Number(item.rate || 0) * currentQty);
          const dynamicProfit = calculateProfitPercentage(taxableAmt, currentQty, effPR);
          const masterProfit =
            prod.profitPercentage != null && !isNaN(Number(prod.profitPercentage))
              ? Number(prod.profitPercentage)
              : dynamicProfit;

          if (item.profitPercentage === undefined || (item.profitPercentage === null && masterProfit !== null)) {
            updates.profitPercentage = masterProfit;
            updates.profit = masterProfit;
            hasChanges = true;
          }

          if (Object.keys(updates).length > 0) {
            return { ...item, ...updates };
          }
        }
        return item;
      });

      return hasChanges ? updated : prevItems;
    });
  }, [combinedProducts]);

  // Real-time synchronization event listener for Product Master updates
  useEffect(() => {
    const handleProductUpdated = (e: any) => {
      const { productId, specification, unitName, uom, purchaseRate, profitPercentage, stock } = e.detail || {};
      if (!productId) return;

      setItems((prevItems) => {
        let changed = false;
        const updated = prevItems.map((item) => {
          if (item.productId === productId) {
            const updates: Partial<QuotationItem> = {};
            if (!item.hasCustomSpecification && specification !== undefined && item.specification !== specification) {
              updates.specification = specification;
            }
            const newUom = unitName || uom;
            if (newUom && item.unitName !== newUom) {
              updates.unitName = newUom;
            }
            if (purchaseRate !== undefined && (item.purchaseRate === null || item.purchaseRate === undefined)) {
              updates.purchaseRate = purchaseRate;
            }
            if (profitPercentage !== undefined && (item.profitPercentage === null || item.profitPercentage === undefined)) {
              updates.profitPercentage = profitPercentage;
              updates.profit = profitPercentage;
            }
            if (stock !== undefined && (item.stock === null || item.stock === undefined)) {
              updates.stock = stock;
            }
            if (Object.keys(updates).length > 0) {
              changed = true;
              return { ...item, ...updates };
            }
          }
          return item;
        });
        return changed ? updated : prevItems;
      });
    };

    window.addEventListener("isquare_product_updated", handleProductUpdated);
    return () => {
      window.removeEventListener("isquare_product_updated", handleProductUpdated);
    };
  }, []);

  // Pricing & charges state - initially blank/0 for new quotations
  const [freightCharges, setFreightCharges] = useState<number>(() => {
    if (initialQuotation?.freightCharges != null) return initialQuotation.freightCharges;
    return 0;
  });
  const [installationCharges, setInstallationCharges] = useState<number>(() => {
    if (initialQuotation?.installationCharges != null) return initialQuotation.installationCharges;
    return 0;
  });
  const [otherCharges, setOtherCharges] = useState<number>(
    initialQuotation?.otherCharges ?? 0
  );
  const [charges, setCharges] = useState<QuotationCharge[]>(
    initialQuotation?.charges ?? []
  );
  const [freightType, setFreightType] = useState<string>(() => {
    if ((initialQuotation as any)?.freightType) return (initialQuotation as any).freightType;
    if (initialQuotation?.quotationId) {
      if ((initialQuotation.freightCharges ?? 0) > 0) return "Custom value";
      if (initialQuotation.freightCharges === 0) return "Inclusive";
    }
    return "";
  });
  const [installationType, setInstallationType] = useState<string>(() => {
    if ((initialQuotation as any)?.installationType) return (initialQuotation as any).installationType;
    if (initialQuotation?.quotationId) {
      if ((initialQuotation.installationCharges ?? 0) > 0) return "Custom value";
      if (initialQuotation.installationCharges === 0) return "At your scope";
    }
    return "";
  });
  const [otherChargesDescription, setOtherChargesDescription] = useState<string>(
    (initialQuotation as any)?.otherChargesDescription ||
    "Standard Packaging & Handling"
  );

  // Commercial terms state
  const [deliveryPeriod, setDeliveryPeriod] = useState<string>(
    initialQuotation?.deliveryPeriod || "1–2 Weeks"
  );
  const [paymentTermId, setPaymentTermId] = useState<number | undefined>(
    initialQuotation?.paymentTermId ?? paymentTerms[0]?.paymentTermId
  );
  const [warranty, setWarranty] = useState<string>(
    initialQuotation?.warranty &&
      initialQuotation.warranty.trim().toLowerCase() !== "1 year standard"
      ? initialQuotation.warranty
      : ""
  );
  const [validity, setValidity] = useState<string>("30 Days");
  const [validUntil, setValidUntil] = useState<string>(
    initialQuotation?.validUntil ||
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  );
  const [termsAndConditions, setTermsAndConditions] = useState<string>(
    initialQuotation?.termsAndConditions ||
    [
      "1. Delivery Schedule: 1–2 Weeks",
      "2. Payment Terms: 100% Against Proforma Invoice",
      "3. Freight: Extra at Actual",
      "4. Transit Insurance: In Your Scope",
      "5. Offer Validity: 30 Days",
      "6. Taxes: Extra at Actual",
    ].join("\n")
  );
  const [subject, setSubject] = useState<string>(
    initialQuotation?.subject || "Offer for PPP"
  );
  const [greeting, setGreeting] = useState<string>(
    initialQuotation?.greeting || "Dear Sir/Madam,"
  );
  const [introduction, setIntroduction] = useState<string>(
    initialQuotation?.introduction ||
    "We take pleasure in submitting our competitive offer for your requirement."
  );

  // Fetch company profile & default terms on load
  useEffect(() => {
    companyProfileService.getDefaultProfile().then(setCompanyProfile).catch(() => { });
  }, []);

  const handleLoadDefaults = async () => {
    try {
      const def = await quotationDefaultService.getDefault();
      if (def) {
        if (def.defaultDeliveryPeriod) setDeliveryPeriod(def.defaultDeliveryPeriod);
        if (def.paymentTermId) setPaymentTermId(def.paymentTermId);
        if (
          def.standardWarranty &&
          def.standardWarranty.trim().toLowerCase() !== "1 year standard"
        ) {
          setWarranty(def.standardWarranty);
        }
        if (def.quotationValidity) setValidity(def.quotationValidity);
        if (def.standardTermsAndConditions) setTermsAndConditions(def.standardTermsAndConditions);
        toast.success("Loaded company quotation defaults");
      } else {
        toast.info("No saved defaults found. Using system defaults.");
      }
    } catch (e) {
      toast.error("Failed to load quotation defaults");
    }
  };

  // Live Totals Calculation
  const totals = useMemo(
    () =>
      calculateQuotationTotals(
        items,
        freightCharges,
        installationCharges,
        otherCharges,
        charges
      ),
    [items, freightCharges, installationCharges, otherCharges, charges]
  );

  // Check if any product has discount > 15%
  const hasHighDiscount = useMemo(() => {
    return items.some(
      (item) =>
        item.discountPercentage > 15 ||
        (item.accessories || []).some((a) => a.discountPercentage > 15)
    );
  }, [items]);

  // Product Row handlers
  const handleAddItem = () => {
    setItems([...items, createEmptyItem(items.length + 1)]);
  };

  const handleUpdateItem = (index: number, updated: QuotationItem) => {
    const next = [...items];
    next[index] = updated;
    setItems(next);
  };

  const handleRemoveItem = (index: number) => {
    const remaining = items.filter((_, i) => i !== index);
    if (remaining.length === 0) {
      setItems([createEmptyItem(1)]);
    } else {
      setItems(remaining);
    }
  };

  const handleProductCreated = (newProd: Product) => {
    setExtraProducts((prev) => [newProd, ...prev]);

    const rowIdx = targetRowIndex;
    if (rowIdx !== null && rowIdx >= 0 && rowIdx < items.length) {
      const sRate =
        newProd.standardRate != null && !isNaN(Number(newProd.standardRate))
          ? Number(newProd.standardRate)
          : 0;

      const currentQty = Math.max(1, Number(items[rowIdx].quantity) || 1);
      const currentDisc = Math.min(
        100,
        Math.max(0, Number(items[rowIdx].discountPercentage) || 0)
      );
      const currentGst = newProd.gstRate ?? 18;

      const grossBase = Number((sRate * currentQty).toFixed(2));
      const grossGst = Number((grossBase * (currentGst / 100)).toFixed(2));
      const grossTotal = Number((grossBase + grossGst).toFixed(2));

      const discountAmount = Number((grossBase * (currentDisc / 100)).toFixed(2));
      const taxableAmount = Number((grossBase - discountAmount).toFixed(2));
      const gstAmount = Number((taxableAmount * (currentGst / 100)).toFixed(2));
      const lineTotal = Number((taxableAmount + gstAmount).toFixed(2));

      const discountOnTotal = Number((grossTotal * (currentDisc / 100)).toFixed(2));
      const discountedTotal = Number((grossTotal - discountOnTotal).toFixed(2));
      const dynamicPurchaseRate =
        currentQty > 0
          ? Number((discountedTotal / currentQty).toFixed(2))
          : discountedTotal;
      const profitPct = calculateProfitPercentage(grossTotal, currentQty, dynamicPurchaseRate);

      const stockQty = getProductStock(newProd);

      const productUom =
        newProd.unitName?.trim() ||
        (newProd as any).uom?.trim() ||
        getProductUom(newProd.productId, newProd) ||
        STANDARD_UOMS.find((u) => u.id === newProd.unitOfMeasurementId)?.name ||
        "Nos";

      const rawImg =
        (newProd as any).productImageUrl ||
        (newProd as any).ProductImageUrl ||
        newProd.productImage ||
        newProd.productImagePath ||
        newProd.imageUrl ||
        null;

      const resolvedImg = resolveImageUrl(rawImg) || undefined;

      const updatedRow: QuotationItem = {
        ...items[rowIdx],
        productId: newProd.productId,
        isCustom: false,
        itemCode: newProd.itemCode || "",
        itemName: newProd.productName,
        brand: newProd.brand || "",
        specification: newProd.specification || "",
        hasCustomSpecification: false,
        hsnCode: newProd.hsnCode || null,
        purchaseRate: dynamicPurchaseRate,
        basePurchaseRate: dynamicPurchaseRate,
        profitPercentage: profitPct,
        profit: profitPct,
        stock: stockQty,
        quantity: currentQty,
        rate: sRate,
        discountPercentage: currentDisc,
        discountAmount,
        taxableAmount,
        taxAmount: gstAmount,
        lineTotal,
        gstRate: currentGst,
        unitOfMeasurementId: newProd.unitOfMeasurementId || resolveUomId(productUom),
        unitName: productUom,
        productImage: rawImg,
        productImageUrl: rawImg,
        productImagePath: rawImg,
        customImageUrl: undefined,
        hasCustomImage: false,
        imageUrl: resolvedImg,
      } as any;

      setItems((prev) => {
        const next = [...prev];
        next[rowIdx] = updatedRow;
        return next;
      });
    }

    setIsAddProductModalOpen(false);
    setTargetRowIndex(null);
  };

  const selectedCustomer = customers.find(
    (c) =>
      Number(c.customerId) === Number(customerId) ||
      Number(c.companyId) === Number(customerId)
  );

  const targetCompanyName =
    selectedCustomer?.companyName ||
    (selectedCustomer as any)?.company ||
    selectedCustomer?.customerName ||
    (selectedCustomer as any)?.clientName ||
    initialQuotation?.customerName ||
    "";
  const selectedPaymentTerm = paymentTerms.find((p) => p.paymentTermId === paymentTermId);

  // Form submission handler
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!customerId) {
      toast.error("Please select a customer for this quotation");
      return;
    }

    const validItems = items.filter(
      (itm) =>
        Boolean(
          (itm.productId && Number(itm.productId) > 0) ||
          itm.isCustom ||
          (itm.itemName && itm.itemName.trim() !== "")
        )
    );

    if (validItems.length === 0) {
      toast.error("Please select at least one product for the quotation");
      return;
    }

    for (const itm of validItems) {
      if (!itm.itemName || itm.itemName.trim() === "") {
        toast.error("Item name cannot be empty for all selected products");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const fullQuotationData: Quotation = {
        quotationId: initialQuotation?.quotationId || 0,
        quotationNumber: quotationNumber || undefined,
        customerId: customerId,
        customerName:
          targetCompanyName ||
          `Customer #${customerId}`,
        enquiryId: enquiryId || null,
        enquiryRef: enquiryRef || null,
        quotationDate: quotationDate,
        revisionNumber: revisionNumber,
        status: status,
        approvalStatus: approvalStatus,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxableAmount: totals.taxableAmount,
        taxAmount: totals.taxAmount,
        freightCharges: freightCharges,
        installationCharges: installationCharges,
        otherCharges: otherCharges,
        grandTotal: totals.grandTotal,
        deliveryPeriod: deliveryPeriod,
        paymentTermId: paymentTermId || null,
        paymentTermsName: selectedPaymentTerm?.paymentTermName,
        warranty: warranty,
        validUntil: validUntil,
        termsAndConditions: termsAndConditions,
        subject: subject,
        greeting: greeting,
        introduction: introduction,
        isActive: true,
        isDeleted: false,
        items: validItems,
        charges: charges,
        contactPersonId: contactId && contactId > 0 ? contactId : null,
        contactPerson: contactPerson || null,
        contactPhone: contactPhone || null,
        contactEmail: contactEmail || null,
        customerGstin: customerGstin || null,
        enquiryDate: enquiryDate || null,
        enquiryType: enquiryType || null,
        closingMessage: closingMessage || null,
        salesCoordinatorName: salesCoordinatorName || null,
        salesCoordinatorPhone: salesCoordinatorPhone || null,
      } as any;

      await onSave(fullQuotationData);
    } catch (err: any) {
      console.error("Save error:", err);
      toast.error(err.response?.data?.message || err.message || "Failed to save quotation");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentPreviewQuotation: Quotation = {
    quotationId: initialQuotation?.quotationId || 101,
    quotationNumber: quotationNumber || "DRAFT",
    customerId: customerId,
    customerName: targetCompanyName,
    enquiryId: enquiryId || null,
    enquiryRef: enquiryRef,
    quotationDate: quotationDate,
    revisionNumber: revisionNumber,
    status: status,
    approvalStatus: approvalStatus,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    taxableAmount: totals.taxableAmount,
    taxAmount: totals.taxAmount,
    freightCharges: freightCharges,
    installationCharges: installationCharges,
    otherCharges: otherCharges,
    grandTotal: totals.grandTotal,
    deliveryPeriod: deliveryPeriod,
    paymentTermId: paymentTermId || null,
    paymentTermsName: selectedPaymentTerm?.paymentTermName,
    warranty: warranty,
    validUntil: validUntil,
    termsAndConditions: termsAndConditions,
    subject: subject,
    greeting: greeting,
    introduction: introduction,
    customerGstin: customerGstin || null,
    enquiryDate: enquiryDate || null,
    enquiryType: enquiryType || null,
    closingMessage: closingMessage || null,
    salesCoordinatorName: salesCoordinatorName || null,
    salesCoordinatorPhone: salesCoordinatorPhone || null,
    isActive: true,
    isDeleted: false,
    items: items,
    charges: charges,
    contactPersonId: contactId && contactId > 0 ? contactId : null,
    contactPerson: contactPerson || null,
    contactPhone: contactPhone || null,
    contactEmail: contactEmail || null,
  } as any;

  return (
    <div className="bg-white rounded-2xl border border-gray-200/90 shadow-sm overflow-hidden">
      {/* Top Banner Header matching Customer Master */}
      <div className="p-5 border-b border-gray-200 bg-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 bg-orange-50 border border-[#FF7900]/30 text-[#FF7900] rounded-xl flex items-center justify-center shrink-0 shadow-xs">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">
              {isEditMode
                ? `Edit Quotation — ${quotationNumber || `QT-${initialQuotation?.quotationId}`}`
                : "Create Professional Quotation"}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isSubmitting}
            className="rounded-xl bg-[#00234a] hover:bg-[#FF7900] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-[0_10px_18px_rgba(0,35,74,0.18)] transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? "Saving..." : isEditMode ? "Update Quotation" : "Save Quotation"}
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6 space-y-5">
            <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-3">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest bg-orange-50 text-[#FF7900] border border-[#FF7900]/20">
                Section 1
              </span>
              <FileText size={16} className="text-[#FF7900]" />
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
                Quotation Info
              </h3>
            </div>
            <QuotationInformation
              quotationNumber={quotationNumber}
              customerId={customerId}
              contactId={contactId}
              contactPerson={contactPerson}
              enquiryId={enquiryId}
              enquiryRef={enquiryRef}
              quotationDate={quotationDate}
              revisionNumber={revisionNumber}
              status={status}
              customers={customers}
              onChange={(f) => {
                if (f.customerId !== undefined) setCustomerId(f.customerId);
                if (f.contactId !== undefined) setContactId(f.contactId);
                if (f.contactPerson !== undefined) setContactPerson(f.contactPerson || "");
                if (f.contactPhone !== undefined) setContactPhone(f.contactPhone || null);
                if (f.contactEmail !== undefined) setContactEmail(f.contactEmail || null);
                if (f.enquiryId !== undefined) setEnquiryId(f.enquiryId);
                if (f.enquiryRef !== undefined) setEnquiryRef(f.enquiryRef);
                if (f.enquiryDate !== undefined) setEnquiryDate(f.enquiryDate);
                if (f.enquiryType !== undefined) setEnquiryType(f.enquiryType);
                if (f.salesCoordinatorName !== undefined) setSalesCoordinatorName(f.salesCoordinatorName);
                if (f.salesCoordinatorPhone !== undefined) setSalesCoordinatorPhone(f.salesCoordinatorPhone);
                if (f.quotationDate !== undefined) setQuotationDate(f.quotationDate);
                if (f.status !== undefined) setStatus(f.status);
                if (f.revisionNumber !== undefined) setRevisionNumber(f.revisionNumber);
              }}
              onRefreshCustomers={onRefreshCustomers}
            />
          </section>

          <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6 space-y-5">
            <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-3">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest bg-orange-50 text-[#FF7900] border border-[#FF7900]/20">
                Section 2
              </span>
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
                Product Details
              </h3>
            </div>
            <QuotationItemsTable
              items={items}
              availableProducts={combinedProducts}
              availableUoms={availableUoms}
              onAddItem={handleAddItem}
              onUpdateItem={handleUpdateItem}
              onRemoveItem={handleRemoveItem}
              onEnterCustomItem={(index) => {
                setTargetRowIndex(index);
                setIsAddProductModalOpen(true);
              }}
            />
          </section>

          <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6 space-y-5">
            <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-3">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest bg-orange-50 text-[#FF7900] border border-[#FF7900]/20">
                Section 3
              </span>
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
                Pricing &amp; Charges
              </h3>
            </div>
            <QuotationPricing
              freightCharges={freightCharges}
              installationCharges={installationCharges}
              otherCharges={otherCharges}
              charges={charges}
              freightType={freightType}
              installationType={installationType}
              otherChargesDescription={otherChargesDescription}
              onChange={(f) => {
                if (f.freightCharges !== undefined) setFreightCharges(f.freightCharges);
                if (f.installationCharges !== undefined) setInstallationCharges(f.installationCharges);
                if (f.otherCharges !== undefined) setOtherCharges(f.otherCharges);
                if (f.charges !== undefined) setCharges(f.charges);
                if (f.freightType !== undefined) setFreightType(f.freightType);
                if (f.installationType !== undefined) setInstallationType(f.installationType);
                if (f.otherChargesDescription !== undefined) setOtherChargesDescription(f.otherChargesDescription);
              }}
            />
          </section>

          <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6 space-y-5">
            <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-3">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest bg-orange-50 text-[#FF7900] border border-[#FF7900]/20">
                Section 4
              </span>
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
                Proposal Letter &amp; Terms
              </h3>
            </div>
            <QuotationTerms
              subject={subject}
              greeting={greeting}
              introduction={introduction}
              deliveryPeriod={deliveryPeriod}
              paymentTermId={paymentTermId}
              paymentTermsList={paymentTerms}
              warranty={warranty}
              validity={validity}
              validUntil={validUntil}
              termsAndConditions={termsAndConditions}
              closingMessage={closingMessage}
              onLoadDefaults={handleLoadDefaults}
              onChange={(f) => {
                if (f.subject !== undefined) setSubject(f.subject);
                if (f.greeting !== undefined) setGreeting(f.greeting);
                if (f.introduction !== undefined) setIntroduction(f.introduction);
                if (f.deliveryPeriod !== undefined) setDeliveryPeriod(f.deliveryPeriod);
                if (f.paymentTermId !== undefined) setPaymentTermId(f.paymentTermId);
                if (f.warranty !== undefined) setWarranty(f.warranty);
                if (f.validity !== undefined) setValidity(f.validity);
                if (f.validUntil !== undefined) setValidUntil(f.validUntil);
                if (f.termsAndConditions !== undefined) setTermsAndConditions(f.termsAndConditions);
                if (f.closingMessage !== undefined) setClosingMessage(f.closingMessage);
              }}
            />
          </section>

          <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-2 border-b border-gray-200 pb-3">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest bg-orange-50 text-[#FF7900] border border-[#FF7900]/20">
                Section 5
              </span>
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
                Proposal Summary
              </h3>
            </div>
            <QuotationSummary
              totals={totals}
              customerName={targetCompanyName}
              enquiryRef={enquiryRef}
              hasHighDiscount={hasHighDiscount}
              isSubmitting={isSubmitting}
              onSave={() => handleSubmit()}
              onCancel={onCancel}
              onPreview={() => setIsPreviewOpen(true)}
              saveButtonText={isEditMode ? "Update Quotation" : "Save Quotation"}
              onRequestApproval={
                onRequestApproval
                  ? () =>
                    onRequestApproval(
                      initialQuotation?.quotationId || 0,
                      "High commercial discount exceeding 15% requires manager approval."
                    )
                  : undefined
              }
            />
          </section>
        </form>
      </div>

      {/* Proposal Document Preview Modal */}
      <QuotationPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        quotation={currentPreviewQuotation}
        companyProfile={companyProfile}
        customer={selectedCustomer}
        onUpdateFields={(f) => {
          if (f.subject !== undefined) setSubject(f.subject);
          if (f.greeting !== undefined) setGreeting(f.greeting);
          if (f.introduction !== undefined) setIntroduction(f.introduction);
        }}
      />

      {/* Add New Product Master Modal (opened via + Enter Custom Item) */}
      <AddProductModal
        isOpen={isAddProductModalOpen}
        onClose={() => {
          setIsAddProductModalOpen(false);
          setTargetRowIndex(null);
        }}
        onSuccess={handleProductCreated}
        existingProductsCount={combinedProducts.length}
      />
    </div>
  );
};

export default QuotationForm;

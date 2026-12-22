import React, { useState, useMemo, useRef, useEffect } from "react";
import Select, { type StylesConfig } from "react-select";
import { Trash2, Camera } from "lucide-react";
import { toast } from "sonner";
import type { QuotationItem, Product } from "../models/quotationModels";
import QuotationAccessoryRow from "./QuotationAccessoryRow";
import { SearchableSelect } from "../../../Components/Common/SearchableSelect";
import { usePermissions } from "../../../hooks/usePermissions";
import {
  calculateItemTotals,
  calculateProfitPercentage,
  formatINR,
  STANDARD_UOMS,
} from "../utils/quotationCalculations";
import {
  productService,
  resolveImageUrl,
  getProductUom,
  resolveUomId,
} from "../services/quotationService";

interface QuotationItemRowProps {
  item: QuotationItem;
  itemIndex: number;
  availableProducts: Product[];
  availableUoms?: { id: number; name: string; code?: string }[];
  onUpdate: (updated: QuotationItem) => void;
  onRemove: () => void;
  disabled?: boolean;
  onEnterCustomItem?: () => void;
}

export interface ProductOption {
  value: string;
  label: string;
  isCustom?: boolean;
  product?: any;
}

export function parseSafeNumeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return isNaN(value) ? null : value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]/g, "").trim();
    if (cleaned === "" || cleaned === "-" || cleaned === "." || cleaned === "-.") return null;
    const num = Number(cleaned);
    return isNaN(num) ? null : num;
  }
  return null;
}

export function getProductPurchaseRate(src: any): number | null {
  if (!src) return null;
  const val =
    src.purchaseRate ??
    src.PurchaseRate ??
    src.purchaserate ??
    src.PURCHASERATE ??
    src.purchase_rate ??
    src.Purchase_Rate ??
    src.purchasePrice ??
    src.PurchasePrice ??
    src.costPrice ??
    src.CostPrice ??
    src.cost ??
    src.Cost ??
    src.buyingPrice ??
    src.BuyingPrice;
  const parsed = parseSafeNumeric(val);
  if (parsed != null && Number.isFinite(parsed) && parsed >= 0) {
    return parsed;
  }
  return null;
}

export function getProductProfit(src: any): number | null {
  if (!src) return null;
  const val =
    src.profitPercentage ??
    src.ProfitPercentage ??
    src.profit_percentage ??
    src.Profit_Percentage ??
    src.profitpercentage ??
    src.PROFITPERCENTAGE ??
    src.profitPercent ??
    src.ProfitPercent ??
    src.profit ??
    src.Profit ??
    src.profitMargin ??
    src.ProfitMargin ??
    src.margin ??
    src.Margin;
  const num = parseSafeNumeric(val);
  return num != null && Number.isFinite(num) ? Number(num.toFixed(2)) : null;
}

export function getProductStock(src: any): number | null {
  if (!src) return null;
  const val =
    src.availableStock ??
    src.AvailableStock ??
    src.stock ??
    src.Stock ??
    src.STOCK ??
    src.stockQty ??
    src.StockQty ??
    src.stockQuantity ??
    src.StockQuantity;
  const num = parseSafeNumeric(val);
  return num != null && Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

export function findProductInAvailable(
  products: Product[],
  prodId?: any,
  code?: string | null,
  name?: string | null
): Product | undefined {
  if (!products || products.length === 0) return undefined;

  if (prodId != null) {
    const numId = Number(prodId);
    if (!isNaN(numId) && numId > 0) {
      const match = products.find((p: any) => {
        const pId = Number(p.productId ?? p.ProductId ?? p.id ?? p.Id);
        return !isNaN(pId) && pId === numId;
      });
      if (match) return match;
    }
  }

  const cleanCode = code ? String(code).trim().toLowerCase() : "";
  if (cleanCode) {
    const matchByCode = products.find((p: any) => {
      const pCode = String(p.itemCode ?? p.ItemCode ?? p.code ?? p.Code ?? "")
        .trim()
        .toLowerCase();
      return (
        pCode &&
        (pCode === cleanCode ||
          pCode.replace(/[-_0]/g, "") === cleanCode.replace(/[-_0]/g, ""))
      );
    });
    if (matchByCode) return matchByCode;
  }

  const cleanName = name ? String(name).trim().toLowerCase() : "";
  if (cleanName && cleanName !== "custom equipment") {
    const matchByName = products.find((p: any) => {
      const pName = String(p.productName ?? p.ProductName ?? p.name ?? p.Name ?? "")
        .trim()
        .toLowerCase();
      return (
        pName &&
        (pName === cleanName ||
          pName.includes(cleanName) ||
          cleanName.includes(pName))
      );
    });
    if (matchByName) return matchByName;
  }

  return undefined;
}

export const QuotationItemRow: React.FC<QuotationItemRowProps> = ({
  item,
  availableProducts,
  availableUoms,
  onUpdate,
  onRemove,
  disabled = false,
  onEnterCustomItem,
}) => {
  const { hasPermission } = usePermissions();
  const canViewPurchasePrice = hasPermission("InventoryPurchasePrice", "CanView");
  const uomList = useMemo(() => {
    if (availableUoms && availableUoms.length > 0) return availableUoms;
    return STANDARD_UOMS;
  }, [availableUoms]);

  const [imageError, setImageError] = useState(false);
  const [refreshedProduct, setRefreshedProduct] = useState<Product | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const productSelectionRequest = useRef(0);

  // Discount input local string state to prevent leading zero issues (e.g. "05" -> "5") and allow backspacing to clear
  const [discountStr, setDiscountStr] = useState<string>(() => {
    return item.discountPercentage != null ? String(item.discountPercentage) : "0";
  });

  // Keep discountStr in sync if item.discountPercentage changes externally
  useEffect(() => {
    const itemDisc = item.discountPercentage != null ? Number(item.discountPercentage) : 0;
    const currentParsed = discountStr === "" ? 0 : parseFloat(discountStr);
    if (!isNaN(currentParsed) && currentParsed !== itemDisc) {
      setDiscountStr(String(itemDisc));
    }
  }, [item.discountPercentage]);

  // Match selected product from availableProducts robustly
  const selectedProduct = useMemo(() => {
    return findProductInAvailable(
      availableProducts,
      item.productId ?? (item as any).ProductId,
      item.itemCode ?? (item as any).ItemCode,
      item.itemName ?? (item as any).productName
    );
  }, [availableProducts, item.productId, item.itemCode, item.itemName]);

  const targetProduct = useMemo(() => {
    const itemId = item.productId ?? (item as any).ProductId;
    if (
      refreshedProduct &&
      Number(refreshedProduct.productId ?? (refreshedProduct as any).ProductId) === Number(itemId)
    ) {
      return refreshedProduct;
    }
    if (selectedProduct) return selectedProduct;
    const match = findProductInAvailable(
      availableProducts,
      itemId,
      item.itemCode ?? (item as any).ItemCode,
      item.itemName ?? (item as any).productName
    );
    if (match) return match;
    if (refreshedProduct) return refreshedProduct;
    return undefined;
  }, [refreshedProduct, selectedProduct, availableProducts, item.productId, item.itemCode, item.itemName]);

  const defaultProductImage = useMemo(() => {
    const prod = targetProduct || selectedProduct;
    const raw =
      (prod as any)?.productImageUrl ||
      (prod as any)?.ProductImageUrl ||
      prod?.imageUrl ||
      prod?.productImage ||
      prod?.productImagePath ||
      (prod as any)?.image ||
      (prod as any)?.imagePath ||
      null;
    return resolveImageUrl(raw) || raw;
  }, [targetProduct, selectedProduct]);

  // Quotation-line-specific image override is stored in customImageUrl / hasCustomImage
  const hasCustomOverride = Boolean(
    item.hasCustomImage || (item.customImageUrl && item.customImageUrl !== defaultProductImage)
  );

  const productImageUrl = useMemo(() => {
    if (hasCustomOverride && item.customImageUrl) {
      return resolveImageUrl(item.customImageUrl) || item.customImageUrl;
    }
    const raw =
      defaultProductImage ||
      (item as any)?.productImageUrl ||
      (item as any)?.ProductImageUrl ||
      item.imageUrl ||
      item.productImage ||
      item.productImagePath ||
      (item as any)?.image ||
      null;
    return resolveImageUrl(raw) || raw;
  }, [
    hasCustomOverride,
    item.customImageUrl,
    defaultProductImage,
    (item as any)?.productImageUrl,
    (item as any)?.ProductImageUrl,
    item.imageUrl,
    item.productImage,
    item.productImagePath,
    (item as any)?.image,
  ]);

  useEffect(() => {
    setImageError(false);
  }, [productImageUrl]);

  const isProductSelected = Boolean(
    (item.productId && Number(item.productId) > 0) ||
    item.isCustom ||
    (item.itemName && item.itemName.trim() !== "") ||
    (item.itemCode && item.itemCode.trim() !== "")
  );

  const isCustomItem = Boolean(item.isCustom || (!item.productId && isProductSelected));

  const placeholderText = useMemo(() => {
    if (isCustomItem) return "Custom";
    const name = item.itemName || selectedProduct?.productName || "";
    if (!name) return "Product";

    if (/iphone/i.test(name)) return "iPhone";
    if (/controller/i.test(name)) return "Controller";
    if (/spindle/i.test(name)) return "Spindle";
    if (/sensor/i.test(name)) return "Sensor";
    if (/motor/i.test(name)) return "Motor";
    if (/cable/i.test(name)) return "Cable";

    const words = name.trim().split(/\s+/);
    if (words.length > 0 && words[0].length <= 10) {
      return words[0];
    }
    return item.brand || "Product";
  }, [item.itemName, item.brand, selectedProduct, isCustomItem]);

  const calc = calculateItemTotals(
    item.quantity,
    item.rate,
    item.discountPercentage,
    item.gstRate
  );

  // Compute total for this parent and its accessories (if any exist)
  let accessoriesTotal = 0;
  (item.accessories || []).forEach((acc) => {
    const accCalc = calculateItemTotals(
      acc.quantity,
      acc.rate,
      acc.discountPercentage,
      acc.gstRate
    );
    accessoriesTotal += accCalc.lineTotal;
  });

  const combinedTotal = calc.lineTotal + accessoriesTotal;

  // Read-only calculated values for Section 2
  const currentQty = Math.max(0, Number(item.quantity) || 0);
  const currentRate = Math.max(0, Number(item.rate) || 0);
  const currentDisc = Math.min(100, Math.max(0, Number(item.discountPercentage) || 0));
  const currentGst = Math.max(0, Number(item.gstRate) || 0);

  const grossBase = Number((currentRate * currentQty).toFixed(2));
  const grossGst = Number((grossBase * (currentGst / 100)).toFixed(2));
  const grossTotal = Number((grossBase + grossGst).toFixed(2));
  const discountOnTotal = Number((grossTotal * (currentDisc / 100)).toFixed(2));
  const discountedTotal = Number((grossTotal - discountOnTotal).toFixed(2));
  const computedPurchaseRate =
    currentQty > 0 ? Number((discountedTotal / currentQty).toFixed(2)) : discountedTotal;
  const computedProfit = calculateProfitPercentage(grossTotal, currentQty, computedPurchaseRate);

  const displayRate =
    item.rate != null && Number.isFinite(Number(item.rate))
      ? Number(item.rate).toFixed(2)
      : "0.00";

  const displayTax =
    item.gstRate != null && Number.isFinite(Number(item.gstRate))
      ? String(item.gstRate)
      : "0";

  const displayPurchaseRate =
    item.purchaseRate != null && Number.isFinite(Number(item.purchaseRate))
      ? Number(item.purchaseRate).toFixed(2)
      : computedPurchaseRate > 0
      ? computedPurchaseRate.toFixed(2)
      : "0.00";

  const displayProfit =
    item.profitPercentage != null && Number.isFinite(Number(item.profitPercentage))
      ? Number(item.profitPercentage) === 0
        ? "0"
        : Number(item.profitPercentage).toFixed(2)
      : computedProfit != null
      ? computedProfit === 0
        ? "0"
        : computedProfit.toFixed(2)
      : "0";

  // 4. HSN Code lookup
  const hsnCodeValue =
    (item as any).hsnCode ||
    (item as any).hsn ||
    (selectedProduct as any)?.hsnCode ||
    (selectedProduct as any)?.hsn ||
    "—";

  // 6. UOM resolution
  const displayUom = useMemo(() => {
    if (item.unitName && item.unitName.trim() !== "") {
      return item.unitName.trim();
    }
    const prod = targetProduct || selectedProduct;
    const masterUom =
      prod?.unitName?.trim() ||
      (prod as any)?.uom?.trim() ||
      (prod ? getProductUom(prod.productId, prod) : null);
    if (masterUom) return masterUom;

    const itemCached = getProductUom(item.productId, item);
    if (itemCached) return itemCached;

    const uomMatch = uomList.find((u) => u.id === item.unitOfMeasurementId);
    if (uomMatch) return uomMatch.name;

    return "Nos";
  }, [
    item.unitName,
    item.unitOfMeasurementId,
    item.productId,
    item.itemCode,
    item.itemName,
    targetProduct,
    selectedProduct,
    uomList,
  ]);

  // Synchronize item fields with selected/target master product
  useEffect(() => {
    const prod = targetProduct || selectedProduct;
    if (!prod) return;

    let needsUpdate = false;
    const updates: Partial<QuotationItem> = {};

    const prodUom =
      prod.unitName?.trim() ||
      (prod as any).uom?.trim() ||
      getProductUom(prod.productId, prod) ||
      uomList.find((u) => u.id === prod.unitOfMeasurementId)?.name ||
      "Nos";
    if (!item.unitName) {
      updates.unitName = prodUom;
      updates.unitOfMeasurementId = prod.unitOfMeasurementId || resolveUomId(prodUom);
      needsUpdate = true;
    }

    const pRate = getProductPurchaseRate(prod);
    if (item.purchaseRate === undefined && pRate != null) {
      updates.purchaseRate = pRate;
      needsUpdate = true;
    }

    const pStock = getProductStock(prod);
    if (item.stock === undefined && pStock != null) {
      updates.stock = pStock;
      needsUpdate = true;
    }

    const masterProfit = getProductProfit(prod);
    if (item.profitPercentage === undefined && masterProfit != null) {
      updates.profitPercentage = masterProfit;
      updates.profit = masterProfit;
      needsUpdate = true;
    }

    if (needsUpdate) {
      onUpdate({
        ...item,
        ...updates,
      });
    }
  }, [targetProduct, selectedProduct]);

  // Handlers for editable fields in Section 2

  // Unified calculation and field change handler for product row inputs
  const handleFieldChange = (
    field: "quantity" | "rate" | "discountPercentage" | "gstRate",
    rawValue: string | number
  ) => {
    let parsed: number;
    if (typeof rawValue === "number") {
      parsed = isNaN(rawValue) ? 0 : rawValue;
    } else {
      const cleaned = String(rawValue).replace(/[^0-9.-]/g, "").trim();
      parsed = cleaned === "" || cleaned === "-" || cleaned === "." ? 0 : parseFloat(cleaned);
      if (isNaN(parsed)) parsed = 0;
    }

    const currentQty =
      field === "quantity" ? Math.max(0, parsed) : Math.max(0, Number(item.quantity) || 0);
    const currentRate =
      field === "rate" ? Math.max(0, parsed) : Math.max(0, Number(item.rate) || 0);
    const currentDisc =
      field === "discountPercentage"
        ? Math.min(100, Math.max(0, parsed))
        : Math.min(100, Math.max(0, Number(item.discountPercentage) || 0));
    const currentGst =
      field === "gstRate" ? Math.max(0, parsed) : Math.max(0, Number(item.gstRate) || 0);

    // 1. Gross Total before discount (e.g., Total 206.50 for Rate=175, Qty=1, GST=18%)
    const grossBase = Number((currentRate * currentQty).toFixed(2));
    const grossGst = Number((grossBase * (currentGst / 100)).toFixed(2));
    const grossTotal = Number((grossBase + grossGst).toFixed(2));

    // 2. Base Amount & Taxable Amount after discount:
    // taxableAmount = baseAmount - (baseAmount * discountPercent / 100)
    const discountAmount = Number((grossBase * (currentDisc / 100)).toFixed(2));
    const taxableAmount = Number((grossBase - discountAmount).toFixed(2));

    // 3. GST Amount: gstAmount = taxableAmount * gstPercent / 100
    const gstAmount = Number((taxableAmount * (currentGst / 100)).toFixed(2));

    // 4. Total Including GST: total = taxableAmount + gstAmount
    const lineTotal = Number((taxableAmount + gstAmount).toFixed(2));

    // 5. Dynamic Purchase Rate and Profit % based on user-entered discount:
    // Purchase Rate reflects the final calculated Total including GST (e.g. 206.50 at 0%, 185.85 at 10%, 196.17 at 5%)
    const discountOnTotal = Number((grossTotal * (currentDisc / 100)).toFixed(2));
    const discountedTotal = Number((grossTotal - discountOnTotal).toFixed(2));
    const dynamicPurchaseRate =
      currentQty > 0
        ? Number((discountedTotal / currentQty).toFixed(2))
        : discountedTotal;
    const dynamicProfit = calculateProfitPercentage(grossTotal, currentQty, dynamicPurchaseRate);

    // 6. Stock preservation (clean null if not available)
    const currentStock =
      item.stock != null && !isNaN(Number(item.stock))
        ? Math.round(Number(item.stock))
        : (getProductStock(targetProduct) ??
          getProductStock(refreshedProduct) ??
          getProductStock(selectedProduct) ??
          null);

    onUpdate({
      ...item,
      [field]:
        field === "quantity"
          ? currentQty
          : field === "rate"
          ? currentRate
          : field === "discountPercentage"
          ? currentDisc
          : currentGst,
      quantity: currentQty,
      rate: currentRate,
      discountPercentage: currentDisc,
      discountAmount,
      gstRate: currentGst,
      taxableAmount,
      taxAmount: gstAmount,
      lineTotal,
      purchaseRate: dynamicPurchaseRate,
      basePurchaseRate: dynamicPurchaseRate,
      profitPercentage: dynamicProfit,
      profit: dynamicProfit,
      stock: currentStock,
    } as any);
  };

  const handleDiscountChange = (raw: string) => {
    // Allow user to clear the field completely
    if (raw === "") {
      setDiscountStr("");
      handleFieldChange("discountPercentage", 0);
      return;
    }

    // Filter out non-numeric characters except single decimal point
    let cleaned = raw.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) {
      cleaned = parts[0] + "." + parts.slice(1).join("");
    }

    // Remove leading zero when followed by another digit (e.g., "05" -> "5", "010" -> "10", "015" -> "15")
    if (/^0[0-9]+/.test(cleaned)) {
      cleaned = cleaned.replace(/^0+/, "");
      if (cleaned === "") cleaned = "0";
    }

    // Cap at 100 max
    const parsed = parseFloat(cleaned);
    if (!isNaN(parsed) && parsed > 100) {
      cleaned = "100";
    }

    setDiscountStr(cleaned);
    const validNum = isNaN(parsed) ? 0 : Math.min(100, Math.max(0, parsed));
    handleFieldChange("discountPercentage", validNum);
  };

  const handleDiscountBlur = () => {
    if (discountStr === "" || isNaN(parseFloat(discountStr))) {
      setDiscountStr("0");
      handleFieldChange("discountPercentage", 0);
    } else {
      const parsed = Math.min(100, Math.max(0, parseFloat(discountStr)));
      setDiscountStr(String(parsed));
    }
  };

  const handleProductSelect = async (selectedId: string) => {
    const requestId = ++productSelectionRequest.current;
    if (!selectedId) {
      setRefreshedProduct(null);
      onUpdate({
        ...item,
        productId: null,
        isCustom: false,
        itemCode: "",
        itemName: "",
        brand: "",
        specification: "",
        hsnCode: "",
        purchaseRate: null,
        profitPercentage: null,
        profit: null,
        stock: null,
        rate: 0,
        discountPercentage: 0,
        discountAmount: 0,
        gstRate: 0,
        taxableAmount: 0,
        taxAmount: 0,
        lineTotal: 0,
        unitName: "Nos",
        unitOfMeasurementId: 1,
        customImageUrl: undefined,
        hasCustomImage: false,
        imageUrl: undefined,
        productImage: null,
        productImageUrl: null,
        productImagePath: null,
      });
      return;
    }

    if (selectedId === "__custom__") {
      if (onEnterCustomItem) {
        onEnterCustomItem();
        return;
      }
      setRefreshedProduct(null);
      onUpdate({
        ...item,
        productId: null,
        isCustom: true,
        itemCode: "",
        itemName: "",
        brand: "",
        specification: "",
        quantity: 1,
        rate: 0,
        discountPercentage: 0,
        discountAmount: 0,
        gstRate: 0,
        taxableAmount: 0,
        taxAmount: 0,
        lineTotal: 0,
        unitName: "Nos",
        unitOfMeasurementId: 1,
        hsnCode: "",
        purchaseRate: null,
        profitPercentage: null,
        profit: null,
        stock: null,
        customImageUrl: undefined,
        hasCustomImage: false,
        imageUrl: undefined,
        productImage: null,
        productImageUrl: null,
        productImagePath: null,
      });
      return;
    }
    const prod = findProductInAvailable(availableProducts, selectedId);
    if (prod) {
      const sRate =
        prod.standardRate != null && !isNaN(Number(prod.standardRate))
          ? Number(prod.standardRate)
          : 0;

      const currentDisc = Math.min(100, Math.max(0, Number(item.discountPercentage) || 0));
      const currentQty = Math.max(0, Number(item.quantity) || 1);
      const currentGst = prod.gstRate ?? 18;

      const grossBase = Number((sRate * currentQty).toFixed(2));
      const grossGst = Number((grossBase * (currentGst / 100)).toFixed(2));
      const grossTotal = Number((grossBase + grossGst).toFixed(2));

      const discountAmount = Number((grossBase * (currentDisc / 100)).toFixed(2));
      const taxableAmount = Number((grossBase - discountAmount).toFixed(2));
      const gstAmount = Number((taxableAmount * (currentGst / 100)).toFixed(2));
      const lineTotal = Number((taxableAmount + gstAmount).toFixed(2));

      const discountOnTotal = Number((grossTotal * (currentDisc / 100)).toFixed(2));
      const discountedTotal = Number((grossTotal - discountOnTotal).toFixed(2));
      const dynamicPurchaseRate = currentQty > 0
        ? Number((discountedTotal / currentQty).toFixed(2))
        : discountedTotal;
      const profitPct = calculateProfitPercentage(grossTotal, currentQty, dynamicPurchaseRate);

      setDiscountStr(String(currentDisc));

      const stockQty = getProductStock(prod);
      const hasRetainedOverride = Boolean(hasCustomOverride && item.customImageUrl);

      let resolvedUomName = "Nos";
      let resolvedUomId = 1;

      const masterUomName =
        prod.unitName?.trim() ||
        (prod as any).uom?.trim() ||
        getProductUom(prod.productId, prod);

      if (masterUomName) {
        const match = uomList.find(
          (u) =>
            u.name.toLowerCase() === masterUomName.toLowerCase() ||
            (u.code && u.code.toLowerCase() === masterUomName.toLowerCase())
        );
        if (match) {
          resolvedUomName = match.name;
          resolvedUomId = match.id;
        } else {
          resolvedUomName = masterUomName;
          resolvedUomId = prod.unitOfMeasurementId || resolveUomId(masterUomName);
        }
      } else if (prod.unitOfMeasurementId) {
        const match = uomList.find((u) => u.id === prod.unitOfMeasurementId);
        if (match) {
          resolvedUomName = match.name;
          resolvedUomId = match.id;
        }
      }

      const immediateItem: any = {
        ...item,
        productId: prod.productId,
        isCustom: false,
        itemCode: prod.itemCode || "",
        itemName: prod.productName,
        brand: prod.brand || "",
        specification: prod.specification || "",
        hasCustomSpecification: false,
        hsnCode: prod.hsnCode || null,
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
        unitOfMeasurementId: resolvedUomId,
        unitName: resolvedUomName,
        productImage: (prod as any).productImageUrl || (prod as any).ProductImageUrl || prod.productImage || prod.productImagePath || null,
        productImageUrl: (prod as any).productImageUrl || (prod as any).ProductImageUrl || prod.productImage || null,
        productImagePath: prod.productImagePath || prod.productImage || null,
        ...(hasRetainedOverride
          ? {
              customImageUrl: item.customImageUrl,
              hasCustomImage: true,
              imageUrl: item.customImageUrl,
            }
          : {
              customImageUrl: undefined,
              hasCustomImage: false,
              imageUrl: resolveImageUrl(
                (prod as any).productImageUrl ||
                  (prod as any).ProductImageUrl ||
                  prod.productImage ||
                  prod.productImagePath ||
                  prod.imageUrl
              ) || undefined,
            }),
      };

      setRefreshedProduct(prod);
      setImageError(false);
      onUpdate(immediateItem);

      try {
        const fetched = await productService.getById(Number(selectedId));
        if (productSelectionRequest.current !== requestId) return;
        if (
          fetched &&
          Number(fetched.productId ?? (fetched as any).ProductId ?? (fetched as any).id) ===
            Number(selectedId)
        ) {
          setRefreshedProduct(fetched);
        }
      } catch (error) {
        if (productSelectionRequest.current === requestId) {
          console.warn("Using available product details:", error);
        }
      }
    }
  };

  const ALLOWED_IMAGE_TYPES = [
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
  ];
  const ALLOWED_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"];
  const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileType = file.type.toLowerCase();
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    const isValidFormat =
      ALLOWED_IMAGE_TYPES.includes(fileType) || ALLOWED_IMAGE_EXTENSIONS.includes(ext);

    if (!isValidFormat) {
      toast.error("Please select a valid image file (PNG, JPG, JPEG, or WEBP)");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error("Image file size should be less than 5MB");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setImageError(false);
      onUpdate({
        ...item,
        customImageUrl: result,
        hasCustomImage: true,
        imageUrl: result,
      });
      toast.success("Product image updated for this quotation item");
    };
    reader.onerror = () => {
      toast.error("Failed to read image file");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleResetImage = () => {
    setImageError(false);
    const updated: QuotationItem = {
      ...item,
      hasCustomImage: false,
      customImageUrl: undefined,
      imageUrl: defaultProductImage || undefined,
      productImage: selectedProduct?.productImage || selectedProduct?.productImagePath || undefined,
      productImagePath: selectedProduct?.productImagePath || selectedProduct?.productImage || undefined,
    };
    delete (updated as any).customImageUrl;
    if (!defaultProductImage) {
      delete (updated as any).imageUrl;
      delete (updated as any).image;
    }
    onUpdate(updated);
    toast.info("Reverted to original product image");
  };

  const handleUpdateAccessory = (index: number, updatedAcc: QuotationItem) => {
    const nextAccessories = [...(item.accessories || [])];
    nextAccessories[index] = updatedAcc;
    onUpdate({
      ...item,
      accessories: nextAccessories,
    });
  };

  const handleRemoveAccessory = (index: number) => {
    const nextAccessories = (item.accessories || []).filter((_, i) => i !== index);
    onUpdate({
      ...item,
      accessories: nextAccessories,
    });
  };

  const productOptions = useMemo<ProductOption[]>(() => {
    const options: ProductOption[] = [
      { value: "__custom__", label: "+ Enter New Product", isCustom: true },
    ];

    const activeList = availableProducts.filter((p: any) => !p.isDeleted && p.isActive !== false);
    activeList.forEach((p: any) => {
      const pId = p.productId ?? p.ProductId ?? p.id ?? p.Id;
      const pCode = p.itemCode ?? p.ItemCode ?? p.code ?? p.Code;
      const pName = p.productName ?? p.ProductName ?? p.name ?? p.Name;
      options.push({
        value: String(pId),
        label: pCode ? `[${pCode}] ${pName}` : pName,
        product: p,
      });
    });

    if (
      item.productId &&
      !options.some((opt) => opt.value === String(item.productId))
    ) {
      options.push({
        value: String(item.productId),
        label: item.itemCode
          ? `[${item.itemCode}] ${item.itemName || "Selected Product"}`
          : item.itemName || "Selected Product",
      });
    }

    return options;
  }, [availableProducts, item.productId, item.itemCode, item.itemName]);

  const selectedProductOption = useMemo<ProductOption | null>(() => {
    if (item.productId && Number(item.productId) > 0) {
      return (
        productOptions.find((opt) => opt.value === String(item.productId)) || {
          value: String(item.productId),
          label: item.itemCode
            ? `[${item.itemCode}] ${item.itemName}`
            : item.itemName || "Selected Product",
        }
      );
    }
    if (isCustomItem) {
      return {
        value: "__custom__",
        label:
          item.itemName && item.itemName.trim() !== ""
            ? `Custom: ${item.itemName}`
            : "+ Enter New Product",
        isCustom: true,
      };
    }
    return null;
  }, [
    item.productId,
    isCustomItem,
    item.itemCode,
    item.itemName,
    productOptions,
  ]);

  const filterProductOption = (candidate: any, rawInput: string) => {
    if (!rawInput || !rawInput.trim()) return true;
    if (candidate.value === "__custom__") return true;

    const search = rawInput.toLowerCase().trim();
    const label = (candidate.label || "").toLowerCase();
    const prod = candidate.data?.product;
    const pCode = (prod?.itemCode || "").toLowerCase();
    const pName = (prod?.productName || "").toLowerCase();
    const brand = (prod?.brand || "").toLowerCase();

    return (
      label.includes(search) ||
      pCode.includes(search) ||
      pName.includes(search) ||
      brand.includes(search)
    );
  };

  const customSelectStyles: StylesConfig<ProductOption, false> = useMemo(
    () => ({
      control: (base, state) => ({
        ...base,
        minHeight: "36px",
        height: "36px",
        borderRadius: "0.5rem",
        borderColor: state.isFocused ? "#FF7900" : "#e5e7eb",
        boxShadow: state.isFocused
          ? "0 0 0 2px rgba(255, 121, 0, 0.15)"
          : "none",
        backgroundColor: disabled ? "#f9fafb" : "#ffffff",
        fontSize: "0.875rem",
        fontWeight: 500,
        cursor: disabled ? "not-allowed" : "pointer",
        transition: "all 0.15s ease",
        "&:hover": {
          borderColor: "#FF7900",
        },
      }),
      valueContainer: (base) => ({
        ...base,
        padding: "0 8px",
        height: "34px",
        display: "flex",
        alignItems: "center",
      }),
      input: (base) => ({
        ...base,
        margin: 0,
        padding: 0,
        color: "#1f2937",
        fontSize: "0.875rem",
      }),
      singleValue: (base) => ({
        ...base,
        color: "#1f2937",
        fontSize: "0.875rem",
        fontWeight: 500,
      }),
      placeholder: (base) => ({
        ...base,
        color: "#6b7280",
        fontSize: "0.875rem",
      }),
      indicatorsContainer: (base) => ({
        ...base,
        height: "34px",
      }),
      indicatorSeparator: () => ({
        display: "none",
      }),
      dropdownIndicator: (base, state) => ({
        ...base,
        padding: "0 6px",
        color: state.isFocused ? "#FF7900" : "#6b7280",
        "&:hover": {
          color: "#FF7900",
        },
      }),
      clearIndicator: (base) => ({
        ...base,
        padding: "0 4px",
        color: "#9ca3af",
        "&:hover": {
          color: "#ef4444",
        },
      }),
      menu: (base) => ({
        ...base,
        borderRadius: "0.5rem",
        zIndex: 99999,
        boxShadow:
          "0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
        border: "1px solid #e5e7eb",
        overflow: "hidden",
      }),
      menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
      }),
      menuList: (base) => ({
        ...base,
        maxHeight: "220px",
        padding: "4px 0",
      }),
      option: (base, state) => {
        const isCustom = Boolean((state.data as any)?.isCustom);
        return {
          ...base,
          backgroundColor: state.isSelected
            ? "#FF7900"
            : state.isFocused
            ? "#fff7ed"
            : isCustom
            ? "#fffbf5"
            : "transparent",
          color: state.isSelected
            ? "#ffffff"
            : isCustom
            ? "#ea580c"
            : "#1f2937",
          fontWeight: isCustom || state.isSelected ? 600 : 400,
          cursor: "pointer",
          fontSize: "0.875rem",
          padding: "8px 12px",
          borderBottom: isCustom ? "1px solid #fed7aa" : undefined,
          "&:active": {
            backgroundColor: "#FF7900",
            color: "#ffffff",
          },
        };
      },
    }),
    [disabled]
  );

  return (
    <>
      <tr className="hover:bg-[#f0f7ff] border-b border-gray-100 transition text-sm min-h-[52px]">
        {/* 1. Select / Code / Brand */}
        <td className="p-3 align-top min-w-[280px] border-r border-gray-100">
          <div className="space-y-2">
            {/* Searchable Product Dropdown */}
            <Select<ProductOption, false>
              value={selectedProductOption}
              onChange={(selected) => {
                handleProductSelect(selected ? selected.value : "");
              }}
              options={productOptions}
              filterOption={filterProductOption}
              placeholder="-- Choose Existing Product or Custom --"
              isDisabled={disabled}
              isClearable={!disabled && isProductSelected}
              isSearchable={true}
              styles={customSelectStyles}
              menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
              menuPosition="fixed"
              noOptionsMessage={() => "No products found"}
            />

            {isProductSelected && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Code (e.g. PRD-01)"
                    value={item.itemCode || ""}
                    onChange={(e) =>
                      onUpdate({ ...item, itemCode: e.target.value })
                    }
                    disabled={disabled}
                    className="w-full text-sm h-8 py-1.5 px-2.5 bg-white border border-gray-200 rounded-lg text-gray-800 placeholder:text-gray-400 focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]/20 focus:outline-none shadow-2xs truncate"
                  />
                  <input
                    type="text"
                    placeholder="Brand / Make"
                    value={item.brand || ""}
                    onChange={(e) =>
                      onUpdate({ ...item, brand: e.target.value })
                    }
                    disabled={disabled}
                    className="w-full text-sm h-8 py-1.5 px-2.5 bg-white border border-gray-200 rounded-lg text-gray-700 placeholder:text-gray-400 focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]/20 focus:outline-none shadow-2xs truncate"
                  />
                </div>

                <input
                  type="text"
                  placeholder="Item Name *"
                  value={item.itemName || ""}
                  onChange={(e) =>
                    onUpdate({ ...item, itemName: e.target.value })
                  }
                  disabled={disabled}
                  required
                  className="w-full text-sm h-8 py-1.5 px-2.5 bg-white border border-gray-200 rounded-lg font-medium text-gray-900 placeholder:text-gray-400 focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]/20 focus:outline-none shadow-2xs truncate"
                />
              </>
            )}
          </div>
        </td>

        {/* 2. Technical Specification */}
        <td className="p-3 align-top min-w-[340px] border-r border-gray-100">
          {isProductSelected ? (
            <textarea
              placeholder="Technical Specification..."
              rows={5}
              value={item.specification || ""}
              onChange={(e) =>
                onUpdate({
                  ...item,
                  specification: e.target.value,
                  hasCustomSpecification: true,
                })
              }
              disabled={disabled}
              className="w-full h-[114px] text-sm leading-relaxed py-2 px-2.5 bg-white border border-gray-200 rounded-lg placeholder:text-gray-400 focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]/20 focus:outline-none resize-none transition shadow-2xs overflow-y-auto"
            />
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 3. Image with Quotation-Specific Change Control */}
        <td className="p-3 align-top text-center w-20 min-w-[80px] border-r border-gray-100">
          {isProductSelected ? (
            <>
              <div className="w-12 h-12 rounded-xl bg-orange-50/50 border border-orange-100 flex items-center justify-center p-1 text-center shadow-xs overflow-hidden mx-auto mt-1 relative group">
                {productImageUrl && !imageError ? (
                  <img
                    src={productImageUrl}
                    alt={item.itemName || "Product"}
                    className="w-full h-full object-contain"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <span className="text-[11px] font-semibold text-slate-800 tracking-tight select-none">
                    {placeholderText}
                  </span>
                )}
              </div>

              {!disabled && (
                <div className="mt-1 flex flex-col items-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[10px] font-bold text-[#FF7900] hover:text-[#e06800] transition inline-flex items-center gap-0.5 cursor-pointer"
                    title="Change image for this quotation row only"
                  >
                    <Camera size={11} />
                    <span>Change</span>
                  </button>
                  {hasCustomOverride && (
                    <button
                      type="button"
                      onClick={handleResetImage}
                      className="text-[9px] text-gray-400 hover:text-rose-600 transition mt-0.5 cursor-pointer"
                      title="Revert to master product image"
                    >
                      Reset
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 4. HSN Code */}
        <td className="p-3 align-top text-center w-24 min-w-[90px] border-r border-gray-100">
          {isProductSelected ? (
            isCustomItem ? (
              <input
                type="text"
                placeholder="HSN"
                value={item.hsnCode || ""}
                onChange={(e) => onUpdate({ ...item, hsnCode: e.target.value })}
                disabled={disabled}
                className="w-full text-sm h-9 py-1.5 px-2 text-center bg-white border border-gray-200 rounded-lg font-medium text-gray-800 placeholder:text-gray-400 focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]/20 focus:outline-none shadow-2xs truncate"
              />
            ) : (
              <div
                className="py-2 px-2 bg-gray-50 border border-gray-200 rounded-lg text-center text-sm font-medium text-gray-800 truncate"
                title={hsnCodeValue}
              >
                {hsnCodeValue}
              </div>
            )
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 5. Qty */}
        <td className="p-3 align-top w-20 min-w-[70px] border-r border-gray-100">
          {isProductSelected ? (
            <input
              type="number"
              min="0.001"
              step="any"
              value={item.quantity ?? 1}
              onChange={(e) => handleFieldChange("quantity", e.target.value)}
              disabled={disabled}
              className="w-full text-sm h-9 py-1.5 px-2 text-center bg-white border border-gray-200 rounded-lg font-medium text-gray-900 focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]/20 focus:outline-none shadow-2xs no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 6. UOM */}
        <td className="p-3 align-top text-center w-28 min-w-[90px] border-r border-gray-100">
          {isProductSelected ? (
            <SearchableSelect
              value={item.unitName || displayUom}
              onChange={(selected) => {
                const val = selected ? String(selected) : displayUom;
                const match = uomList.find(
                  (u) =>
                    u.name.toLowerCase() === val.toLowerCase() ||
                    (u.code && u.code.toLowerCase() === val.toLowerCase())
                );
                onUpdate({
                  ...item,
                  unitName: match ? match.name : val,
                  unitOfMeasurementId: match?.id ?? item.unitOfMeasurementId ?? 1,
                });
              }}
              options={uomList.map((u) => ({ value: u.name, label: u.name }))}
              isDisabled={disabled}
              isClearable={false}
              minHeight="36px"
              className="text-xs font-semibold text-gray-800"
            />
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 7. Rate (₹) */}
        <td className="p-3 align-top w-28 min-w-[100px] border-r border-gray-100">
          {isProductSelected ? (
            <div className="w-full text-sm h-9 py-1.5 px-2 bg-gray-50 border border-gray-200 rounded-lg font-medium text-right text-gray-800 flex items-center justify-end select-none">
              {displayRate}
            </div>
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 8. Disc (%) */}
        <td className="p-3 align-top w-20 min-w-[75px] border-r border-gray-100">
          {isProductSelected ? (
            <>
              <input
                type="text"
                inputMode="decimal"
                value={discountStr}
                onChange={(e) => handleDiscountChange(e.target.value)}
                onBlur={handleDiscountBlur}
                onFocus={(e) => e.target.select()}
                disabled={disabled}
                placeholder="0"
                className="w-full text-sm h-9 py-1.5 px-2 text-center bg-white border border-gray-200 rounded-lg focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]/20 focus:outline-none shadow-2xs"
              />
              {Number(item.discountPercentage) > 15 && (
                <div className="text-[9px] text-amber-600 font-bold mt-0.5 text-center" title="Requires Approval">
                  &gt;15% Disc
                </div>
              )}
            </>
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 9. TAX (%) */}
        <td className="p-3 align-top w-20 min-w-[75px] border-r border-gray-100">
          {isProductSelected ? (
            <div className="w-full text-sm h-9 py-1.5 px-2 bg-gray-50 border border-gray-200 rounded-lg font-medium text-center text-gray-800 flex items-center justify-center select-none">
              {displayTax}
            </div>
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 10. Total (₹) */}
        <td className="p-3 align-top w-28 min-w-[110px] text-right border-r border-gray-100">
          {isProductSelected ? (
            <>
              <div className="text-sm font-bold text-gray-900 py-1">
                {formatINR(combinedTotal)}
              </div>
              {item.accessories && item.accessories.length > 0 ? (
                <div className="text-[10px] text-gray-400 mt-0.5 leading-tight">
                  <div>Base: {formatINR(calc.lineTotal)}</div>
                  <div>Acc: {formatINR(accessoriesTotal)}</div>
                  <div>Taxable: {formatINR(calc.taxableAmount)}</div>
                  <div>GST: {formatINR(calc.taxAmount)}</div>
                </div>
              ) : (
                <div className="text-[10px] text-gray-400 mt-0.5 leading-tight">
                  <div>Taxable: {formatINR(calc.taxableAmount)}</div>
                  <div>GST: {formatINR(calc.taxAmount)}</div>
                </div>
              )}
            </>
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 11. Purchase Rate */}
        <td className="p-3 align-top w-28 min-w-[110px] border-r border-gray-100">
          {isProductSelected ? (
            <div className="w-full text-sm h-9 py-1.5 px-2 bg-gray-50 border border-gray-200 rounded-lg font-medium text-right text-gray-800 flex items-center justify-end select-none">
              {canViewPurchasePrice ? displayPurchaseRate : "Restricted"}
            </div>
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 12. Profit % */}
        <td className="p-3 align-top w-20 min-w-[80px] border-r border-gray-100">
          {isProductSelected ? (
            <div className="w-full text-sm h-9 py-1.5 px-2 bg-gray-50 border border-gray-200 rounded-lg font-medium text-center text-gray-800 flex items-center justify-center select-none">
              {canViewPurchasePrice ? displayProfit : "—"}
            </div>
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* 13. Stock (Live Read-Only Available Stock from Product Master + Insufficient Stock Warning) */}
        <td className="p-3 align-top w-24 min-w-[88px] border-r border-gray-100">
          {isProductSelected ? (
            (() => {
              const liveProduct = targetProduct || selectedProduct;
              const physicalQty = liveProduct?.stock ?? item.stock ?? null;
              const reservedQty = liveProduct?.reservedStock ?? 0;
              const liveStock = getProductStock(liveProduct) ?? item.stock ?? null;
              const isTracked = liveProduct?.trackStock !== false;
              const minLimit = liveProduct?.minStock ?? null;
              const isInsufficient = isTracked && liveStock != null && currentQty > liveStock;
              const isOut = isTracked && liveStock != null && liveStock <= 0;
              const isLow =
                isTracked &&
                liveStock != null &&
                !isOut &&
                minLimit != null &&
                liveStock <= minLimit;

              if (!isTracked) {
                return (
                  <div
                    className="w-full text-[11px] h-9 px-2 bg-slate-50 border border-slate-200 rounded-lg font-medium text-center text-slate-500 flex items-center justify-center select-none"
                    title="Stock tracking is disabled for this product"
                  >
                    N/A
                  </div>
                );
              }

              const stockTooltip = `Physical: ${physicalQty ?? "—"} | Reserved: ${reservedQty} | Available: ${liveStock ?? "—"}`;

              return (
                <div className="flex flex-col items-center gap-1">
                  <div
                    className={`w-full text-sm h-9 px-2 rounded-lg font-bold text-center flex items-center justify-center select-none border ${
                      isInsufficient || isOut
                        ? "bg-rose-50 border-rose-200 text-rose-700"
                        : isLow
                          ? "bg-amber-50 border-amber-200 text-amber-700"
                          : "bg-emerald-50/70 border-emerald-200 text-emerald-700"
                    }`}
                    title={
                      isInsufficient
                        ? `Insufficient available stock (${stockTooltip}, Quoted: ${currentQty})`
                        : stockTooltip
                    }
                  >
                    {liveStock != null ? liveStock : "—"}
                  </div>
                  {isInsufficient ? (
                    <span className="text-[10px] font-bold text-rose-600 leading-tight text-center">
                      Short ({currentQty - (liveStock ?? 0)})
                    </span>
                  ) : isOut ? (
                    <span className="text-[10px] font-semibold text-rose-600 leading-tight text-center">
                      Out
                    </span>
                  ) : isLow ? (
                    <span className="text-[10px] font-semibold text-amber-600 leading-tight text-center">
                      Low
                    </span>
                  ) : null}
                </div>
              );
            })()
          ) : (
            <div className="py-2 text-center text-sm text-gray-300 font-medium select-none">—</div>
          )}
        </td>

        {/* Actions (Delete Row) */}
        <td className="p-3 align-top w-12 min-w-[48px] text-center">
          {!disabled && (
            <button
              type="button"
              onClick={onRemove}
              className="p-2 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 transition shadow-xs inline-flex items-center justify-center cursor-pointer mt-0.5"
              title="Remove product"
            >
              <Trash2 size={15} />
            </button>
          )}
        </td>
      </tr>

      {/* Render Linked Accessories (Preserved for existing data) */}
      {isProductSelected &&
        item.accessories &&
        item.accessories.map((acc, aIdx) => (
          <QuotationAccessoryRow
            key={`acc-${aIdx}`}
            accessory={acc}
            parentName={item.itemName}
            availableUoms={uomList}
            onUpdate={(updated) => handleUpdateAccessory(aIdx, updated)}
            onRemove={() => handleRemoveAccessory(aIdx)}
            disabled={disabled}
          />
        ))}
    </>
  );
};

export default QuotationItemRow;

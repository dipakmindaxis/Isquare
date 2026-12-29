import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownUp,
  Boxes,
  Edit,
  History,
  Image as ImageIcon,
  IndianRupee,
  Loader2,
  Package,
  ShieldCheck,
  X,
} from "lucide-react";
import type { InventorySummaryItem } from "../services/inventoryService";
import type { Product } from "../models/quotationModels";
import {
  masterDataService,
  productService,
  resolveProductImage,
} from "../services/quotationService";
import { formatINR, STANDARD_UOMS } from "../utils/quotationCalculations";

interface UomOption {
  id: number;
  name: string;
  code?: string;
}

export interface ProductDetailsModalProps {
  isOpen: boolean;
  productId: number | null;
  summaryItem?: InventorySummaryItem | null;
  productItem?: Product | null;
  canViewPurchasePrice: boolean;
  onClose: () => void;
  onOpenHistory?: () => void;
  onOpenAdjust?: () => void;
  onEditProduct?: () => void;
}

const getStockBadgeClass = (status: string): string => {
  if (status === "In Stock") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "Low Stock") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "Out of Stock") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-600";
};

export const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({
  isOpen,
  productId,
  summaryItem = null,
  productItem = null,
  canViewPurchasePrice,
  onClose,
  onOpenHistory,
  onOpenAdjust,
  onEditProduct,
}) => {
  const [liveProduct, setLiveProduct] = useState<Product | null>(productItem);
  const [uoms, setUoms] = useState<UomOption[]>(STANDARD_UOMS);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !productId || productId <= 0) {
      setLiveProduct(null);
      return;
    }

    let cancelled = false;
    setLiveProduct(productItem);
    setImageError(false);
    setIsLoading(true);

    Promise.allSettled([
      productService.getById(productId),
      masterDataService.getUnitOfMeasures(),
    ])
      .then(([prodRes, uomRes]) => {
        if (cancelled) return;
        if (prodRes.status === "fulfilled" && prodRes.value && prodRes.value.productId > 0) {
          setLiveProduct(prodRes.value);
        }
        if (uomRes.status === "fulfilled" && uomRes.value.length > 0) {
          setUoms(uomRes.value);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, productId, productItem]);

  const resolvedDetails = useMemo(() => {
    const itemCode =
      liveProduct?.itemCode ||
      summaryItem?.itemCode ||
      productItem?.itemCode ||
      "—";
    const productName =
      liveProduct?.productName ||
      summaryItem?.productName ||
      productItem?.productName ||
      "Product Details";
    const categoryName =
      liveProduct?.categoryName ||
      summaryItem?.categoryName ||
      productItem?.categoryName ||
      "—";
    const brand =
      liveProduct?.brand ||
      summaryItem?.brand ||
      productItem?.brand ||
      "—";
    const model =
      liveProduct?.model ||
      summaryItem?.model ||
      productItem?.model ||
      "—";
    const size =
      liveProduct?.size ||
      summaryItem?.size ||
      productItem?.size ||
      "—";

    const uomId =
      liveProduct?.unitOfMeasurementId ??
      productItem?.unitOfMeasurementId ??
      null;
    const matchedUom =
      uomId != null ? uoms.find((u) => u.id === uomId) : undefined;
    const defaultUom =
      (matchedUom
        ? matchedUom.code
          ? `${matchedUom.name} (${matchedUom.code})`
          : matchedUom.name
        : null) ||
      liveProduct?.unitName ||
      liveProduct?.uom ||
      productItem?.unitName ||
      productItem?.uom ||
      "Nos";

    const standardRate =
      liveProduct?.standardRate ??
      summaryItem?.standardRate ??
      productItem?.standardRate ??
      0;
    const purchaseRate =
      liveProduct?.purchaseRate ??
      summaryItem?.purchaseRate ??
      productItem?.purchaseRate ??
      null;
    const profitPercentage =
      liveProduct?.profitPercentage ??
      productItem?.profitPercentage ??
      null;
    const hsnCode = liveProduct?.hsnCode || productItem?.hsnCode || "—";
    const gstRate = liveProduct?.gstRate ?? productItem?.gstRate ?? 0;
    const specification =
      liveProduct?.specification || productItem?.specification || "";

    const trackStock =
      summaryItem?.trackStock ??
      liveProduct?.trackStock ??
      productItem?.trackStock ??
      true;
    const physicalStock =
      summaryItem?.physicalStock ??
      liveProduct?.stock ??
      productItem?.stock ??
      0;
    const reservedStock =
      summaryItem?.reservedStock ??
      liveProduct?.reservedStock ??
      productItem?.reservedStock ??
      0;
    const availableStock =
      summaryItem?.availableStock ??
      liveProduct?.availableStock ??
      productItem?.availableStock ??
      Math.max(0, physicalStock - reservedStock);
    const incomingStock = summaryItem?.incomingStock ?? 0;
    const minStock =
      summaryItem?.minStock ??
      liveProduct?.minStock ??
      productItem?.minStock ??
      null;

    const computedStatus = !trackStock
      ? "Not Tracked"
      : availableStock <= 0
        ? "Out of Stock"
        : minStock != null && availableStock <= minStock
          ? "Low Stock"
          : "In Stock";

    const stockStatus = summaryItem?.stockStatus || computedStatus;
    const isActive =
      summaryItem?.isActive ??
      liveProduct?.isActive ??
      productItem?.isActive ??
      true;

    const rawImage =
      liveProduct?.productImageUrl ||
      liveProduct?.productImage ||
      liveProduct?.productImagePath ||
      liveProduct?.imageUrl ||
      productItem?.productImageUrl ||
      productItem?.productImage ||
      productItem?.productImagePath ||
      productItem?.imageUrl ||
      "";
    const imageSrc = resolveProductImage(rawImage, itemCode, productName);

    return {
      itemCode,
      productName,
      categoryName,
      brand,
      model,
      size,
      defaultUom,
      standardRate,
      purchaseRate,
      profitPercentage,
      hsnCode,
      gstRate,
      specification,
      trackStock,
      physicalStock,
      reservedStock,
      availableStock,
      incomingStock,
      minStock,
      stockStatus,
      isActive,
      imageSrc,
    };
  }, [liveProduct, summaryItem, productItem, uoms]);

  if (!isOpen) return null;

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5 text-white" />
            <h3 className="text-lg font-bold tracking-tight text-white">
              Product Details
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/85 transition hover:bg-white/15 hover:text-white cursor-pointer"
            title="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Top Product Banner */}
          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
              {resolvedDetails.imageSrc && !imageError ? (
                <img
                  src={resolvedDetails.imageSrc}
                  alt={resolvedDetails.productName}
                  className="h-full w-full object-contain"
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400">
                  <ImageIcon className="h-7 w-7" />
                  <span className="mt-1 text-[11px] font-medium">No Image</span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-[#00234a]">
                  {resolvedDetails.itemCode}
                </span>
                <span
                  className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-bold ${getStockBadgeClass(resolvedDetails.stockStatus)}`}
                >
                  {resolvedDetails.stockStatus}
                </span>
                <span
                  className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-semibold ${
                    resolvedDetails.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
                >
                  {resolvedDetails.isActive ? "Active" : "Inactive"}
                </span>
                {isLoading && (
                  <Loader2 className="h-4 w-4 animate-spin text-[#FF7900]" />
                )}
              </div>

              <h4 className="text-xl font-bold leading-snug text-[#00234a]">
                {resolvedDetails.productName}
              </h4>
            </div>
          </div>

          {/* Section 1: Product Information */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Package className="h-4 w-4 text-[#FF7900]" />
              <h5 className="text-sm font-bold uppercase tracking-wide text-[#00234a]">
                Product Information
              </h5>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Category
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.categoryName}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Brand / Make
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.brand}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Default UOM
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.defaultUom}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Model
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.model}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Size
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.size}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Track Stock
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.trackStock ? "Enabled" : "Not Tracked"}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Pricing & Tax Details */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
              <IndianRupee className="h-4 w-4 text-[#FF7900]" />
              <h5 className="text-sm font-bold uppercase tracking-wide text-[#00234a]">
                Pricing &amp; GST Details
              </h5>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Standard Rate
                </span>
                <span className="mt-0.5 block text-base font-bold text-[#00234a]">
                  {formatINR(resolvedDetails.standardRate)}
                </span>
              </div>
              {canViewPurchasePrice && (
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Purchase Rate
                  </span>
                  <span className="mt-0.5 block text-base font-bold text-slate-800">
                    {resolvedDetails.purchaseRate != null
                      ? formatINR(resolvedDetails.purchaseRate)
                      : "—"}
                  </span>
                </div>
              )}
              {canViewPurchasePrice && (
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Profit Margin
                  </span>
                  <span className="mt-0.5 block text-[15px] font-semibold text-emerald-700">
                    {resolvedDetails.profitPercentage != null
                      ? `${resolvedDetails.profitPercentage}%`
                      : "—"}
                  </span>
                </div>
              )}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  HSN / SAC Code
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.hsnCode}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  GST Rate
                </span>
                <span className="mt-0.5 block text-[15px] font-semibold text-slate-900">
                  {resolvedDetails.gstRate}%
                </span>
              </div>
            </div>
          </div>

          {/* Section 3: Stock Information */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Boxes className="h-4 w-4 text-[#FF7900]" />
              <h5 className="text-sm font-bold uppercase tracking-wide text-[#00234a]">
                Stock Information
              </h5>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                <span className="block text-xs font-semibold uppercase text-slate-500">
                  Physical
                </span>
                <span className="mt-1 block text-xl font-bold text-[#00234a]">
                  {resolvedDetails.trackStock ? resolvedDetails.physicalStock : "—"}
                </span>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-center">
                <span className="block text-xs font-semibold uppercase text-amber-700">
                  Reserved
                </span>
                <span className="mt-1 block text-xl font-bold text-amber-700">
                  {resolvedDetails.trackStock ? resolvedDetails.reservedStock : "—"}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-center">
                <span className="block text-xs font-semibold uppercase text-emerald-700">
                  Available
                </span>
                <span className="mt-1 block text-xl font-bold text-emerald-700">
                  {resolvedDetails.trackStock ? resolvedDetails.availableStock : "—"}
                </span>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 text-center">
                <span className="block text-xs font-semibold uppercase text-sky-700">
                  Incoming (PO)
                </span>
                <span className="mt-1 block text-xl font-bold text-sky-700">
                  {resolvedDetails.incomingStock}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                <span className="block text-xs font-semibold uppercase text-slate-500">
                  Min Alert
                </span>
                <span className="mt-1 block text-xl font-bold text-slate-700">
                  {resolvedDetails.minStock != null ? resolvedDetails.minStock : "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Section 4: Technical Specification & Description */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-2.5 flex items-center gap-2 border-b border-slate-100 pb-2">
              <ShieldCheck className="h-4 w-4 text-[#FF7900]" />
              <h5 className="text-sm font-bold uppercase tracking-wide text-[#00234a]">
                Technical Specification / Description
              </h5>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {resolvedDetails.specification.trim()
                ? resolvedDetails.specification
                : "—"}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenAdjust && resolvedDetails.trackStock && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdjust();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-[#00234a] transition hover:bg-[#00234a] hover:text-white cursor-pointer"
              >
                <ArrowDownUp className="h-4 w-4" />
                <span>Adjust Stock</span>
              </button>
            )}
            {onOpenHistory && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenHistory();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              >
                <History className="h-4 w-4" />
                <span>Stock History</span>
              </button>
            )}
            {onEditProduct && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditProduct();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-700 transition hover:bg-amber-600 hover:text-white cursor-pointer"
              >
                <Edit className="h-4 w-4" />
                <span>Edit Product</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#FF7900] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export default ProductDetailsModal;

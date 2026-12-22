import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { ArrowDownCircle, ArrowUpCircle, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  adjustInventoryStock,
  type InventorySummaryItem,
} from "../services/inventoryService";

interface StockAdjustmentModalProps {
  isOpen: boolean;
  item: InventorySummaryItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const MAX_INT_32 = 2147483647;

const createClientRequestId = (): string =>
  `adj-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  item,
  onClose,
  onSuccess,
}) => {
  const [actionType, setActionType] = useState<"StockIn" | "StockOut">("StockIn");
  const [quantity, setQuantity] = useState<string>("");
  const [referenceNo, setReferenceNo] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const isSubmittingRef = useRef<boolean>(false);
  const requestIdRef = useRef<string>(createClientRequestId());

  useEffect(() => {
    if (!isOpen) return;
    setActionType("StockIn");
    setQuantity("");
    setReferenceNo("");
    setRemarks("");
    setErrorMsg("");
    isSubmittingRef.current = false;
    requestIdRef.current = createClientRequestId();
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const physicalStock = item.physicalStock ?? item.currentStock;
  const reservedStock = item.reservedStock ?? 0;
  const availableStock = item.availableStock ?? Math.max(0, physicalStock - reservedStock);
  const trimmedQty = quantity.trim();
  const isWholePositive = /^\d+$/.test(trimmedQty) && Number(trimmedQty) > 0;
  const parsedQty = isWholePositive ? Number(trimmedQty) : 0;
  const movementDisplay =
    parsedQty > 0 ? (actionType === "StockIn" ? `+${parsedQty}` : `-${parsedQty}`) : "0";
  const previewPhysical =
    actionType === "StockIn"
      ? physicalStock + parsedQty
      : physicalStock - parsedQty;
  const previewAvailable =
    actionType === "StockIn"
      ? availableStock + parsedQty
      : availableStock - parsedQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSaving) return;

    setErrorMsg("");

    if (!item.trackStock) {
      setErrorMsg("Stock tracking is disabled for this product.");
      return;
    }
    if (!trimmedQty) {
      setErrorMsg("Please enter adjustment quantity.");
      return;
    }
    if (!/^\d+$/.test(trimmedQty)) {
      setErrorMsg("Enter a valid positive whole number (decimals are not allowed).");
      return;
    }
    if (parsedQty <= 0) {
      setErrorMsg("Adjustment quantity must be at least 1.");
      return;
    }
    if (parsedQty > MAX_INT_32 || (actionType === "StockIn" && physicalStock + parsedQty > MAX_INT_32)) {
      setErrorMsg("Quantity exceeds the maximum allowed stock limit.");
      return;
    }
    if (actionType === "StockOut" && parsedQty > availableStock) {
      setErrorMsg(
        `Insufficient available stock. Physical: ${physicalStock}, Reserved: ${reservedStock}, Available: ${availableStock}.`,
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsSaving(true);
    try {
      const res = await adjustInventoryStock({
        productId: item.productId,
        actionType,
        quantity: parsedQty,
        referenceNo: referenceNo.trim() || null,
        remarks: remarks.trim() || null,
        clientRequestId: requestIdRef.current,
      });
      toast.success(res.message || "Stock updated successfully.");
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to update stock."
        : err instanceof Error
          ? err.message
          : "Failed to update stock.";
      setErrorMsg(msg);
      toast.error(msg);
      requestIdRef.current = createClientRequestId();
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-[#00234a]">Stock Adjustment</h3>
            <p className="text-xs text-slate-500">
              {item.itemCode} • {item.productName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-center">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Physical ({reservedStock > 0 ? `Res: ${reservedStock}` : "Before"})
              </span>
              <span className="text-lg font-bold text-[#00234a]">
                {physicalStock}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Adjustment
              </span>
              <span
                className={`text-lg font-bold ${
                  actionType === "StockIn" ? "text-emerald-600" : "text-amber-600"
                }`}
              >
                {movementDisplay}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                After (Avail: {Math.max(0, previewAvailable)})
              </span>
              <span
                className={`text-lg font-bold ${
                  previewAvailable < 0
                    ? "text-rose-600"
                    : actionType === "StockIn"
                      ? "text-emerald-600"
                      : "text-amber-600"
                }`}
              >
                {previewPhysical}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Select Action <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setActionType("StockIn");
                  setErrorMsg("");
                  requestIdRef.current = createClientRequestId();
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                  actionType === "StockIn"
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <ArrowUpCircle className="h-4 w-4" />
                <span>STOCK IN (+)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActionType("StockOut");
                  setErrorMsg("");
                  requestIdRef.current = createClientRequestId();
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
                  actionType === "StockOut"
                    ? "border-amber-600 bg-amber-600 text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <ArrowDownCircle className="h-4 w-4" />
                <span>STOCK OUT (-)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Adjustment Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  setErrorMsg("");
                  requestIdRef.current = createClientRequestId();
                }}
                placeholder="Enter quantity"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-[#FF7900]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Reference No
              </label>
              <input
                type="text"
                maxLength={100}
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="e.g. PO-101 / Manual"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Internal Remarks
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter reason for stock adjustment..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
            />
          </div>

          {errorMsg && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || (actionType === "StockOut" && availableStock <= 0)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#FF7900] disabled:opacity-60 cursor-pointer"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSaving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockAdjustmentModal;

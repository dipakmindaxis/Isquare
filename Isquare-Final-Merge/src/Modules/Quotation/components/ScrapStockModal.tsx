import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  scrapInventoryStock,
  type InventorySummaryItem,
} from "../services/inventoryService";

interface ScrapStockModalProps {
  isOpen: boolean;
  item: InventorySummaryItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const createClientRequestId = (): string =>
  `scrap-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const ScrapStockModal: React.FC<ScrapStockModalProps> = ({
  isOpen,
  item,
  onClose,
  onSuccess,
}) => {
  const [quantity, setQuantity] = useState<string>("1");
  const [reason, setReason] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const isSubmittingRef = useRef<boolean>(false);
  const requestIdRef = useRef<string>(createClientRequestId());

  useEffect(() => {
    if (!isOpen) return;
    setQuantity("1");
    setReason("");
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
  const remainingStock = availableStock - parsedQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSaving) return;

    setErrorMsg("");

    if (!item.trackStock) {
      setErrorMsg("Stock tracking is disabled for this product.");
      return;
    }
    if (!/^\d+$/.test(trimmedQty)) {
      setErrorMsg("Enter a valid positive whole number (decimals are not allowed).");
      return;
    }
    if (parsedQty <= 0) {
      setErrorMsg("Scrap quantity must be at least 1.");
      return;
    }
    if (parsedQty > availableStock) {
      setErrorMsg(
        `Insufficient available stock to scrap. Physical: ${physicalStock}, Reserved: ${reservedStock}, Available: ${availableStock}.`,
      );
      return;
    }
    if (!reason.trim() || reason.trim().length < 2) {
      setErrorMsg("Reason for scrapping must be at least 2 characters.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSaving(true);
    try {
      const res = await scrapInventoryStock({
        productId: item.productId,
        quantity: parsedQty,
        reason: reason.trim(),
        clientRequestId: requestIdRef.current,
      });
      toast.success(res.message || "Stock scrapped successfully.");
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to scrap stock."
        : err instanceof Error
          ? err.message
          : "Failed to scrap stock.";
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
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#00234a]">Scrap Stock</h3>
              <p className="text-xs text-slate-500">
                Permanent removal from inventory
              </p>
            </div>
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
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold text-slate-800">
                {item.itemCode} — {item.productName}
              </p>
              <p className="text-xs text-rose-700">
                Warning: Scrapping permanently deducts units from stock. Available:{" "}
                <span className="font-bold">{availableStock}</span> Units
                {reservedStock > 0 ? ` (Reserved: ${reservedStock})` : ""}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Available
              </span>
              <span className="text-lg font-bold text-[#00234a]">
                {availableStock}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Scrap Qty
              </span>
              <span className="text-lg font-bold text-rose-600">
                {parsedQty > 0 ? `-${parsedQty}` : "0"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Remaining
              </span>
              <span
                className={`text-lg font-bold ${
                  remainingStock < 0 ? "text-rose-600" : "text-slate-700"
                }`}
              >
                {remainingStock}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Quantity to Scrap <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min="1"
              max={Math.max(1, availableStock)}
              step="1"
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                setErrorMsg("");
                requestIdRef.current = createClientRequestId();
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Reason for Scrapping <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErrorMsg("");
              }}
              placeholder="Describe damage, defect, or expiration..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-rose-500"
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
              disabled={isSaving || availableStock <= 0}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {isSaving ? "Processing..." : "Confirm Permanent Scrap"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ScrapStockModal;

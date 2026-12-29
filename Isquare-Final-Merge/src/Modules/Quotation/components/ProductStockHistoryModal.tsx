import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { History, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import {
  getInventoryTransactions,
  type InventoryTransactionItem,
} from "../services/inventoryService";

interface ProductStockHistoryModalProps {
  isOpen: boolean;
  productId: number;
  productName: string;
  itemCode: string;
  currentStock: number;
  onClose: () => void;
}

const ITEMS_PER_PAGE = 10;

const formatDateTime = (iso: string): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const getMovementVisuals = (
  log: InventoryTransactionItem,
): { badgeClass: string; signedQty: string; qtyClass: string } => {
  const norm = log.transactionType.trim().toLowerCase();
  const delta = log.newStock - log.previousStock;

  if (norm.includes("scrap")) {
    return {
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      signedQty: `-${log.quantity}`,
      qtyClass: "text-rose-700",
    };
  }
  if (delta > 0) {
    return {
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      signedQty: `+${log.quantity}`,
      qtyClass: "text-emerald-700",
    };
  }
  if (delta < 0) {
    return {
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      signedQty: `-${log.quantity}`,
      qtyClass: "text-amber-700",
    };
  }
  return {
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    signedQty: String(log.quantity),
    qtyClass: "text-slate-700",
  };
};

export const ProductStockHistoryModal: React.FC<ProductStockHistoryModalProps> = ({
  isOpen,
  productId,
  productName,
  itemCode,
  currentStock,
  onClose,
}) => {
  const [logs, setLogs] = useState<InventoryTransactionItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchText, setSearchText] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    if (!isOpen || !productId || productId <= 0) {
      setLogs([]);
      return;
    }

    let cancelled = false;
    setLogs([]);
    setSearchText("");
    setCurrentPage(1);
    setIsLoading(true);

    getInventoryTransactions(productId)
      .then((data) => {
        if (!cancelled) {
          setLogs(data);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = axios.isAxiosError<{ message?: string }>(err)
          ? err.response?.data?.message || "Failed to load stock history."
          : err instanceof Error
            ? err.message
            : "Failed to load stock history.";
        toast.error(msg);
        setLogs([]);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, productId]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return logs.filter(
      (log) =>
        !q ||
        log.transactionType.toLowerCase().includes(q) ||
        (log.referenceNo || "").toLowerCase().includes(q) ||
        (log.remarks || "").toLowerCase().includes(q) ||
        (log.createdByName || "system").toLowerCase().includes(q),
    );
  }, [logs, searchText]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText]);

  if (!isOpen) return null;

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const pagedLogs = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-[#FF7900]">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#00234a]">
                Inventory History — {productName}
              </h3>
              <p className="text-xs text-slate-500">
                Code: <span className="font-semibold text-[#00234a]">{itemCode}</span>{" "}
                • Current Stock:{" "}
                <span className="font-bold text-[#FF7900]">{currentStock}</span>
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search action, reference, user, remarks..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900] focus:bg-white"
            />
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {filtered.length} movement{filtered.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Sr. No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Date &amp; Time
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Action
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                    Qty
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                    Prev
                  </th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                    New
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Reference
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Updated By
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Remarks
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                      Loading stock history...
                    </td>
                  </tr>
                ) : pagedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500">
                      No stock movements recorded for this product yet.
                    </td>
                  </tr>
                ) : (
                  pagedLogs.map((log, idx) => {
                    const vis = getMovementVisuals(log);
                    return (
                      <tr key={log.transactionId} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${vis.badgeClass}`}
                          >
                            {log.transactionType}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-center font-bold ${vis.qtyClass}`}
                        >
                          {vis.signedQty}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-slate-500">
                          {log.transactionType === "Stock Reserved" ||
                          log.transactionType === "Reservation Released"
                            ? `Physical: ${log.previousStock}`
                            : log.previousStock}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center font-semibold text-slate-800">
                          {log.transactionType === "Stock Reserved" ? (
                            <span className="text-amber-700">
                              Avail -{Math.abs(log.quantity)}
                            </span>
                          ) : log.transactionType === "Reservation Released" ? (
                            <span className="text-emerald-700">
                              Avail +{Math.abs(log.quantity)}
                            </span>
                          ) : (
                            log.newStock
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {log.referenceNo || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {log.createdByName || "System"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {log.remarks || "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-3.5 text-xs text-slate-600">
          <span>
            Showing {filtered.length === 0 ? 0 : startIdx + 1} to{" "}
            {Math.min(startIdx + ITEMS_PER_PAGE, filtered.length)} of{" "}
            {filtered.length} entries
          </span>
          <div className="flex items-center gap-2">
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="px-2 font-semibold text-slate-700">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-[#00234a] transition hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductStockHistoryModal;

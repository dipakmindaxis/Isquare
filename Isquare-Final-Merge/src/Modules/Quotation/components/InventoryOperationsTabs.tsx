import React, { useState } from "react";
import axios from "axios";
import {
  CheckCircle2,
  ClipboardCheck,
  Gift,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  createInventoryReturn,
  createStockAudit,
  issueInventorySample,
  returnInventorySample,
  closeInventorySample,
  type CategoryStockSummaryItem,
  type InventoryReturnItem,
  type InventorySampleItem,
  type InventorySummaryItem,
  type StockAgeingItem,
  type StockAuditRecord,
  type StockValuationItem,
} from "../services/inventoryService";
import { formatINR } from "../utils/quotationCalculations";

const formatDateTime = (iso: string | null): string => {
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

const getAxiosErrorText = (err: Error | object | null, fallback: string): string => {
  if (axios.isAxiosError<{ message?: string; title?: string }>(err)) {
    return err.response?.data?.message || err.response?.data?.title || fallback;
  }
  return err instanceof Error ? err.message : fallback;
};

interface ReturnsTabProps {
  returns: InventoryReturnItem[];
  products: InventorySummaryItem[];
  canEdit: boolean;
  onRefresh: () => void;
}

export const InventoryReturnsTab: React.FC<ReturnsTabProps> = ({
  returns,
  products,
  canEdit,
  onRefresh,
}) => {
  const [filterType, setFilterType] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [returnType, setReturnType] = useState<"PurchaseReturn" | "SalesReturn">("PurchaseReturn");
  const [productId, setProductId] = useState<number>(0);
  const [quantity, setQuantity] = useState<string>("");
  const [partyName, setPartyName] = useState<string>("");
  const [referenceNo, setReferenceNo] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  const visibleRows = returns.filter(
    (r) => filterType === "All" || r.returnType === filterType,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!productId || !Number.isInteger(qty) || qty <= 0) {
      toast.error("Select a product and enter a valid whole quantity.");
      return;
    }
    if (reason.trim().length < 2) {
      toast.error("Reason is required.");
      return;
    }
    setSaving(true);
    try {
      await createInventoryReturn({
        returnType,
        productId,
        quantity: qty,
        partyName: partyName.trim() || null,
        referenceNo: referenceNo.trim() || null,
        reason: reason.trim(),
      });
      toast.success(
        returnType === "PurchaseReturn"
          ? "Purchase return recorded and stock deducted."
          : "Sales return recorded and stock added.",
      );
      setModalOpen(false);
      setProductId(0);
      setQuantity("");
      setPartyName("");
      setReferenceNo("");
      setReason("");
      onRefresh();
    } catch (err) {
      toast.error(
        axios.isAxiosError<{ message?: string; title?: string }>(err)
          ? err.response?.data?.message || err.response?.data?.title || "Failed to save return."
          : getAxiosErrorText(err instanceof Error ? err : null, "Failed to save return."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
          >
            <option value="All">All Returns</option>
            <option value="PurchaseReturn">Purchase Return (To Supplier)</option>
            <option value="SalesReturn">Sales Return (From Customer)</option>
          </select>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#FF7900] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Record Return</span>
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-[#FF7900] text-white">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Return No</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Type</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Product</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Qty</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Prev / New</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Party</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Ref No</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Reason</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-500">
                  No purchase or sales returns recorded.
                </td>
              </tr>
            ) : (
              visibleRows.map((r) => (
                <tr key={r.returnId} className="hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#00234a]">
                    {r.returnNumber}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        r.returnType === "PurchaseReturn"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {r.returnType === "PurchaseReturn" ? "Purchase Return" : "Sales Return"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-800">{r.productName}</span>
                    <span className="block text-xs text-slate-400">{r.itemCode}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-center font-bold text-[#00234a]">
                    {r.returnType === "PurchaseReturn" ? `-${r.quantity}` : `+${r.quantity}`}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-center text-slate-600">
                    {r.previousStock} &rarr; {r.newStock}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.partyName || "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{r.referenceNo || "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{r.reason}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {formatDateTime(r.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <RotateCcw className="h-5 w-5 text-[#FF7900]" />
              <h3 className="text-lg font-bold text-[#00234a]">Record Stock Return</h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setReturnType("PurchaseReturn")}
                className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                  returnType === "PurchaseReturn"
                    ? "border-amber-600 bg-amber-600 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                Purchase Return (- Stock)
              </button>
              <button
                type="button"
                onClick={() => setReturnType("SalesReturn")}
                className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                  returnType === "SalesReturn"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                Sales Return (+ Stock)
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Product *
              </label>
              <select
                required
                value={productId}
                onChange={(e) => setProductId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#FF7900]"
              >
                <option value={0}>Select tracked product</option>
                {products
                  .filter((p) => p.trackStock)
                  .map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.itemCode} — {p.productName} (Avail: {p.availableStock})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Quantity *
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Enter qty"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Reference No
                </label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="PO / Invoice / DC No"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                {returnType === "PurchaseReturn" ? "Supplier Name" : "Customer Name"}
              </label>
              <input
                type="text"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Enter party name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Reason *
              </label>
              <textarea
                rows={2}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Damaged, rejected, excess, or replacement reason"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Return</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface SamplesTabProps {
  samples: InventorySampleItem[];
  products: InventorySummaryItem[];
  canEdit: boolean;
  onRefresh: () => void;
}

export const InventorySamplesTab: React.FC<SamplesTabProps> = ({
  samples,
  products,
  canEdit,
  onRefresh,
}) => {
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [productId, setProductId] = useState<number>(0);
  const [customerName, setCustomerName] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("");
  const [expectedReturnDate, setExpectedReturnDate] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [returningSample, setReturningSample] = useState<InventorySampleItem | null>(null);
  const [returnQty, setReturnQty] = useState<string>("");

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    if (!productId || !customerName.trim() || !Number.isInteger(qty) || qty <= 0) {
      toast.error("Select product, enter customer name and valid whole quantity.");
      return;
    }
    setSaving(true);
    try {
      await issueInventorySample({
        productId,
        customerId: null,
        customerName: customerName.trim(),
        quantity: qty,
        expectedReturnDate: expectedReturnDate || null,
        remarks: remarks.trim() || null,
      });
      toast.success("Sample issued and stock deducted.");
      setModalOpen(false);
      setProductId(0);
      setCustomerName("");
      setQuantity("");
      setExpectedReturnDate("");
      setRemarks("");
      onRefresh();
    } catch (err) {
      toast.error(
        axios.isAxiosError<{ message?: string; title?: string }>(err)
          ? err.response?.data?.message || err.response?.data?.title || "Failed to issue sample."
          : getAxiosErrorText(err instanceof Error ? err : null, "Failed to issue sample."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReturnSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningSample) return;
    const qty = Number(returnQty);
    if (!Number.isInteger(qty) || qty <= 0 || qty > returningSample.pendingQuantity) {
      toast.error(`Enter a valid return quantity (1 to ${returningSample.pendingQuantity}).`);
      return;
    }
    setSaving(true);
    try {
      await returnInventorySample(returningSample.sampleId, qty, "Sample returned");
      toast.success("Sample return recorded and stock restored.");
      setReturningSample(null);
      setReturnQty("");
      onRefresh();
    } catch (err) {
      toast.error(
        axios.isAxiosError<{ message?: string; title?: string }>(err)
          ? err.response?.data?.message || err.response?.data?.title || "Failed to return sample."
          : getAxiosErrorText(err instanceof Error ? err : null, "Failed to return sample."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClose = async (sampleId: number) => {
    try {
      await closeInventorySample(sampleId);
      toast.success("Sample marked closed.");
      onRefresh();
    } catch (err) {
      toast.error(
        axios.isAxiosError<{ message?: string; title?: string }>(err)
          ? err.response?.data?.message || err.response?.data?.title || "Failed to close sample."
          : getAxiosErrorText(err instanceof Error ? err : null, "Failed to close sample."),
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {canEdit && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Issue Sample</span>
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-[#FF7900] text-white">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Sample No</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Product</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Customer</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Issued</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Returned</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Pending</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Issue Date</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Status</th>
              {canEdit && (
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {samples.length === 0 ? (
              <tr>
                <td colSpan={canEdit ? 9 : 8} className="py-10 text-center text-slate-500">
                  No customer samples recorded.
                </td>
              </tr>
            ) : (
              samples.map((s) => (
                <tr key={s.sampleId} className="hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#00234a]">
                    {s.sampleNumber}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-800">{s.productName}</span>
                    <span className="block text-xs text-slate-400">{s.itemCode}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{s.customerName}</td>
                  <td className="px-4 py-3 text-center font-semibold">{s.quantity}</td>
                  <td className="px-4 py-3 text-center text-emerald-700">{s.returnedQuantity}</td>
                  <td className="px-4 py-3 text-center font-bold text-amber-700">
                    {s.pendingQuantity}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {formatDateTime(s.issueDate)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {s.status}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {s.pendingQuantity > 0 && s.status !== "Closed" && (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setReturningSample(s);
                              setReturnQty(String(s.pendingQuantity));
                            }}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white cursor-pointer"
                          >
                            Return
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClose(s.sampleId)}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleIssue}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Gift className="h-5 w-5 text-[#FF7900]" />
              <h3 className="text-lg font-bold text-[#00234a]">Issue Customer Sample</h3>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Product *
              </label>
              <select
                required
                value={productId}
                onChange={(e) => setProductId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#FF7900]"
              >
                <option value={0}>Select tracked product</option>
                {products
                  .filter((p) => p.trackStock && p.availableStock > 0)
                  .map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.itemCode} — {p.productName} (Avail: {p.availableStock})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter customer or company name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Quantity *
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Qty"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Expected Return Date
                </label>
                <input
                  type="date"
                  value={expectedReturnDate}
                  onChange={(e) => setExpectedReturnDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Remarks
              </label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Sample purpose / contact person"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Issue Sample</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {returningSample && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleReturnSample}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#00234a]">
              Return Sample ({returningSample.sampleNumber})
            </h3>
            <p className="text-xs text-slate-500">
              {returningSample.productName} — Pending: {returningSample.pendingQuantity}
            </p>
            <input
              type="number"
              min={1}
              max={returningSample.pendingQuantity}
              step={1}
              required
              value={returnQty}
              onChange={(e) => setReturnQty(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-[#FF7900]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturningSample(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Confirm Return
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface AuditTabProps {
  audits: StockAuditRecord[];
  products: InventorySummaryItem[];
  canEdit: boolean;
  onRefresh: () => void;
}

export const StockAuditTab: React.FC<AuditTabProps> = ({
  audits,
  products,
  canEdit,
  onRefresh,
}) => {
  const [creating, setCreating] = useState<boolean>(false);
  const [adjustStock, setAdjustStock] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>("");
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState<boolean>(false);

  const trackedProducts = products.filter((p) => p.trackStock);

  const handleOpenAudit = () => {
    const initial: Record<number, string> = {};
    for (const p of trackedProducts) {
      initial[p.productId] = String(p.physicalStock);
    }
    setCounts(initial);
    setNotes("");
    setCreating(true);
  };

  const handleSubmitAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = trackedProducts.map((p) => ({
      productId: p.productId,
      physicalCount: Math.max(0, Math.round(Number(counts[p.productId] ?? p.physicalStock))),
      remarks: null,
    }));
    if (items.length === 0) {
      toast.warning("No tracked products available to audit.");
      return;
    }
    setSaving(true);
    try {
      await createStockAudit({
        adjustStock,
        notes: notes.trim() || null,
        items,
      });
      toast.success(
        adjustStock
          ? "Stock audit saved and system stock reconciled."
          : "Stock audit saved without adjusting system stock.",
      );
      setCreating(false);
      onRefresh();
    } catch (err) {
      toast.error(
        axios.isAxiosError<{ message?: string; title?: string }>(err)
          ? err.response?.data?.message || err.response?.data?.title || "Failed to save stock audit."
          : getAxiosErrorText(err instanceof Error ? err : null, "Failed to save stock audit."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {canEdit && (
          <button
            type="button"
            onClick={handleOpenAudit}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] cursor-pointer"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>New Stock Audit</span>
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-[#FF7900] text-white">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Audit No</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Audit Date</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Items Checked</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Discrepancies</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Stock Synced</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Audited By</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {audits.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  No stock audits recorded yet.
                </td>
              </tr>
            ) : (
              audits.map((a) => (
                <tr key={a.stockAuditId} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-semibold text-[#00234a]">{a.auditNumber}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(a.auditDate)}</td>
                  <td className="px-4 py-3 text-center font-semibold">{a.totalItems}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        a.discrepancyCount > 0
                          ? "bg-amber-50 text-amber-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {a.discrepancyCount}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {a.adjustStock ? (
                      <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{a.auditedByName || "System"}</td>
                  <td className="px-4 py-3 text-slate-600">{a.notes || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmitAudit}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-lg font-bold text-[#00234a]">Physical Stock Verification Audit</h3>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Audit notes (optional)..."
                  className="w-full sm:w-80 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#00234a] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adjustStock}
                    onChange={(e) => setAdjustStock(e.target.checked)}
                    className="h-4 w-4 accent-[#FF7900]"
                  />
                  <span>Update system stock to match physical count</span>
                </label>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-[#00234a] text-white">
                    <tr>
                      <th className="px-3 py-2.5 text-left">Code</th>
                      <th className="px-3 py-2.5 text-left">Product</th>
                      <th className="px-3 py-2.5 text-center">System Stock</th>
                      <th className="px-3 py-2.5 text-center">Physical Count</th>
                      <th className="px-3 py-2.5 text-center">Variance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {trackedProducts.map((p) => {
                      const phys = Math.max(0, Math.round(Number(counts[p.productId] ?? p.physicalStock)));
                      const variance = phys - p.physicalStock;
                      return (
                        <tr key={p.productId}>
                          <td className="px-3 py-2 font-semibold text-[#00234a]">{p.itemCode}</td>
                          <td className="px-3 py-2 font-medium text-slate-800">{p.productName}</td>
                          <td className="px-3 py-2 text-center font-semibold">{p.physicalStock}</td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={counts[p.productId] ?? String(p.physicalStock)}
                              onChange={(e) =>
                                setCounts((prev) => ({ ...prev, [p.productId]: e.target.value }))
                              }
                              className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-center font-bold outline-none focus:border-[#FF7900]"
                            />
                          </td>
                          <td
                            className={`px-3 py-2 text-center font-bold ${
                              variance > 0
                                ? "text-emerald-600"
                                : variance < 0
                                  ? "text-rose-600"
                                  : "text-slate-400"
                            }`}
                          >
                            {variance > 0 ? `+${variance}` : variance}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Complete Audit</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface ValuationAgeingTabProps {
  valuation: StockValuationItem[];
  ageing: StockAgeingItem[];
  categorySummary: CategoryStockSummaryItem[];
  canViewPurchasePrice: boolean;
}

export const ValuationAndAgeingTab: React.FC<ValuationAgeingTabProps> = ({
  valuation,
  ageing,
  categorySummary,
  canViewPurchasePrice,
}) => {
  const [section, setSection] = useState<"categories" | "valuation" | "ageing">("categories");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSection("categories")}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
            section === "categories"
              ? "border-[#FF7900] bg-[#FF7900] text-white"
              : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Category-wise Summary</span>
        </button>
        <button
          type="button"
          onClick={() => setSection("valuation")}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
            section === "valuation"
              ? "border-[#FF7900] bg-[#FF7900] text-white"
              : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          <span>Stock Valuation</span>
        </button>
        <button
          type="button"
          onClick={() => setSection("ageing")}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer ${
            section === "ageing"
              ? "border-[#FF7900] bg-[#FF7900] text-white"
              : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Stock Ageing</span>
        </button>
      </div>

      {section === "categories" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Category</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Products</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Physical</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Reserved</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Available</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Incoming</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Low / Out</th>
                {canViewPurchasePrice && (
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Stock Value</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {categorySummary.map((c) => (
                <tr key={c.categoryName} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-bold text-[#00234a]">{c.categoryName}</td>
                  <td className="px-4 py-3 text-center">{c.productCount}</td>
                  <td className="px-4 py-3 text-center font-semibold">{c.physicalStock}</td>
                  <td className="px-4 py-3 text-center text-amber-700 font-semibold">{c.reservedStock}</td>
                  <td className="px-4 py-3 text-center text-emerald-700 font-bold">{c.availableStock}</td>
                  <td className="px-4 py-3 text-center text-blue-700 font-semibold">{c.incomingStock}</td>
                  <td className="px-4 py-3 text-center text-xs">
                    <span className="text-amber-700 font-semibold">{c.lowStockCount} Low</span> /{" "}
                    <span className="text-rose-700 font-semibold">{c.outOfStockCount} Out</span>
                  </td>
                  {canViewPurchasePrice && (
                    <td className="px-4 py-3 text-right font-bold text-slate-800">
                      {formatINR(c.stockValue)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === "valuation" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Code</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Product</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Category</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Physical</th>
                {canViewPurchasePrice && (
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Purchase Rate</th>
                )}
                {canViewPurchasePrice && (
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Purchase Value</th>
                )}
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Sale Rate</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Sale Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {valuation.map((v) => (
                <tr key={v.productId} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-semibold text-[#00234a]">{v.itemCode}</td>
                  <td className="px-4 py-3 font-bold text-slate-800">{v.productName}</td>
                  <td className="px-4 py-3 text-slate-600">{v.categoryName || "—"}</td>
                  <td className="px-4 py-3 text-center font-semibold">{v.physicalStock}</td>
                  {canViewPurchasePrice && (
                    <td className="px-4 py-3 text-right">{formatINR(v.purchaseRate ?? 0)}</td>
                  )}
                  {canViewPurchasePrice && (
                    <td className="px-4 py-3 text-right font-bold text-[#00234a]">
                      {formatINR(v.purchaseValue)}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right">{formatINR(v.standardRate)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                    {formatINR(v.saleValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === "ageing" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Code</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Product</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Category</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Physical</th>
                {canViewPurchasePrice && (
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Stock Value</th>
                )}
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Last Movement</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Age (Days)</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Ageing Bucket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {ageing.map((a) => (
                <tr key={a.productId} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-semibold text-[#00234a]">{a.itemCode}</td>
                  <td className="px-4 py-3 font-bold text-slate-800">{a.productName}</td>
                  <td className="px-4 py-3 text-slate-600">{a.categoryName || "—"}</td>
                  <td className="px-4 py-3 text-center font-semibold">{a.physicalStock}</td>
                  {canViewPurchasePrice && (
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(a.stockValue)}</td>
                  )}
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {formatDateTime(a.lastMovementDate)}
                  </td>
                  <td className="px-4 py-3 text-center font-bold">{a.ageDays >= 999 ? "—" : a.ageDays}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        a.ageingBucket.includes("90+")
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : a.ageingBucket.includes("61-90")
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {a.ageingBucket}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  FileSpreadsheet,
  Loader2,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  cancelPurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrders,
  receivePurchaseOrder,
  type PurchaseOrderRecord,
} from "../services/inventoryService";
import { productService } from "../services/quotationService";
import type { Product } from "../models/quotationModels";
import { formatINR } from "../utils/quotationCalculations";
import { exportToExcel, type ExcelExportData } from "../../../Utils/exportToExcel";
import { usePermissions } from "../../../hooks/usePermissions";

const formatDateTime = (iso: string | null): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const getPoStatusClass = (status: string): string => {
  if (status === "Received") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "Partially Received") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "Cancelled") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-blue-200 bg-blue-50 text-[#00234a]";
};

interface PoDraftLine {
  productId: number;
  orderedQty: string;
  unitRate: string;
  gstRate: string;
}

export interface PurchaseOrderMasterProps {
  isTab?: boolean;
}

export const PurchaseOrderMaster: React.FC<PurchaseOrderMasterProps> = ({ isTab = false }) => {
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("PurchaseOrder", "CanAdd");
  const canEdit = hasPermission("PurchaseOrder", "CanEdit");
  const canViewPurchasePrice = hasPermission("InventoryPurchasePrice", "CanView");

  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  // Create Modal
  const [createOpen, setCreateOpen] = useState<boolean>(false);
  const [supplierName, setSupplierName] = useState<string>("");
  const [supplierContact, setSupplierContact] = useState<string>("");
  const [supplierEmail, setSupplierEmail] = useState<string>("");
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");
  const [lines, setLines] = useState<PoDraftLine[]>([
    { productId: 0, orderedQty: "1", unitRate: "0", gstRate: "18" },
  ]);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Receive Material Modal
  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrderRecord | null>(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<number, string>>({});
  const [receiveRemarks, setReceiveRemarks] = useState<string>("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [poList, prodList] = await Promise.all([
        getPurchaseOrders(),
        productService.getAll(),
      ]);
      setOrders(poList);
      setProducts(prodList.filter((p) => p.isActive));
    } catch {
      toast.error("Failed to load purchase orders.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((po) => {
      const matchStatus = statusFilter === "All" || po.status === statusFilter;
      const matchSearch =
        !q ||
        po.purchaseOrderNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        po.items.some(
          (i) =>
            i.itemName.toLowerCase().includes(q) ||
            i.itemCode.toLowerCase().includes(q),
        );
      return matchStatus && matchSearch;
    });
  }, [orders, searchQuery, statusFilter]);

  const handleProductChange = (idx: number, productId: number) => {
    const prod = products.find((p) => p.productId === productId);
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              productId,
              unitRate: prod ? String(prod.purchaseRate ?? prod.standardRate ?? 0) : "0",
              gstRate: prod ? String(prod.gstRate ?? 18) : "18",
            }
          : l,
      ),
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) {
      toast.error("Supplier name is required.");
      return;
    }
    const validLines = lines.filter((l) => l.productId > 0 && Number(l.orderedQty) > 0);
    if (validLines.length === 0) {
      toast.error("Add at least one product with valid quantity.");
      return;
    }
    setIsSaving(true);
    try {
      await createPurchaseOrder({
        supplierName: supplierName.trim(),
        supplierContact: supplierContact.trim() || null,
        supplierEmail: supplierEmail.trim() || null,
        expectedDeliveryDate: expectedDeliveryDate || null,
        remarks: remarks.trim() || null,
        items: validLines.map((l) => ({
          productId: l.productId,
          orderedQty: Math.round(Number(l.orderedQty)),
          unitRate: Number(l.unitRate) || 0,
          gstRate: Number(l.gstRate) || 0,
        })),
      });
      toast.success("Purchase order created. Incoming stock updated.");
      setCreateOpen(false);
      setSupplierName("");
      setSupplierContact("");
      setSupplierEmail("");
      setExpectedDeliveryDate("");
      setRemarks("");
      setLines([{ productId: 0, orderedQty: "1", unitRate: "0", gstRate: "18" }]);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to create purchase order."
        : "Failed to create purchase order.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const openReceiveModal = (po: PurchaseOrderRecord) => {
    const init: Record<number, string> = {};
    for (const item of po.items) {
      if (item.pendingQty > 0) {
        init[item.purchaseOrderItemId] = String(item.pendingQty);
      }
    }
    setReceiveQtys(init);
    setReceiveRemarks("");
    setReceiveTarget(po);
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;

    const payloadItems = receiveTarget.items
      .map((item) => ({
        purchaseOrderItemId: item.purchaseOrderItemId,
        receiveQty: Math.round(Number(receiveQtys[item.purchaseOrderItemId] || 0)),
      }))
      .filter((x) => x.receiveQty > 0);

    if (payloadItems.length === 0) {
      toast.error("Enter receive quantity for at least one item.");
      return;
    }

    setIsSaving(true);
    try {
      await receivePurchaseOrder(receiveTarget.purchaseOrderId, {
        remarks: receiveRemarks.trim() || null,
        items: payloadItems,
      });
      toast.success("Material received and stock inward recorded.");
      setReceiveTarget(null);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to receive purchase order."
        : "Failed to receive purchase order.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelPo = async (po: PurchaseOrderRecord) => {
    try {
      await cancelPurchaseOrder(po.purchaseOrderId);
      toast.success(`Purchase order ${po.purchaseOrderNumber} cancelled.`);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Cannot cancel purchase order."
        : "Cannot cancel purchase order.";
      toast.error(msg);
    }
  };

  const handleExport = () => {
    if (filteredOrders.length === 0) {
      toast.warning("No purchase orders to export.");
      return;
    }
    const rows: ExcelExportData[] = filteredOrders.map((po, idx) => ({
      "Sr. No": idx + 1,
      "PO Number": po.purchaseOrderNumber,
      Supplier: po.supplierName,
      "Order Date": formatDateTime(po.orderDate),
      "Expected Date": formatDateTime(po.expectedDeliveryDate),
      "Ordered Qty": po.items.reduce((s, i) => s + i.orderedQty, 0),
      "Received Qty": po.items.reduce((s, i) => s + i.receivedQty, 0),
      "Pending Incoming": po.items.reduce((s, i) => s + i.pendingQty, 0),
      "Grand Total": canViewPurchasePrice ? po.grandTotal : 0,
      Status: po.status,
    }));
    exportToExcel(rows, `Purchase_Orders_${new Date().toISOString().slice(0, 10)}`, "PurchaseOrders");
  };

  return (
    <div className={isTab ? "" : "min-h-screen bg-[#f8f9fa] p-6"}>
      <div className={isTab ? "space-y-5" : "mx-auto max-w-7xl space-y-5"}>
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {isTab ? (
              <h3 className="text-lg font-bold text-[#00234a]">Purchase Orders</h3>
            ) : (
              <h2 className="border-b-2 border-[#FF7900] pb-1.5 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
                Purchase Orders
              </h2>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={loadData}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Export Excel</span>
              </button>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create PO</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search PO number, supplier, product..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
            >
              <option value="All">All PO Status</option>
              <option value="Ordered">Ordered</option>
              <option value="Partially Received">Partially Received</option>
              <option value="Received">Received</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase">PO Number</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Supplier</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Order Date</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Items</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Ordered</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Received</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Incoming</th>
                  {canViewPurchasePrice && (
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Total</th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Status</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={canViewPurchasePrice ? 10 : 9} className="py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                      Loading purchase orders...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={canViewPurchasePrice ? 10 : 9} className="py-12 text-center text-slate-500">
                      No purchase orders found.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((po) => {
                    const ordered = po.items.reduce((s, i) => s + i.orderedQty, 0);
                    const received = po.items.reduce((s, i) => s + i.receivedQty, 0);
                    const pending = po.status === "Cancelled" ? 0 : po.items.reduce((s, i) => s + i.pendingQty, 0);
                    return (
                      <tr key={po.purchaseOrderId} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 font-bold text-[#00234a]">
                          {po.purchaseOrderNumber}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-800">{po.supplierName}</span>
                          {po.supplierContact && (
                            <span className="block text-xs text-slate-400">{po.supplierContact}</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDateTime(po.orderDate)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {po.items.map((i) => `${i.itemCode} (${i.orderedQty})`).join(", ")}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold">{ordered}</td>
                        <td className="px-4 py-3 text-center text-emerald-700 font-semibold">{received}</td>
                        <td className="px-4 py-3 text-center text-blue-700 font-bold">{pending}</td>
                        {canViewPurchasePrice && (
                          <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                            {formatINR(po.grandTotal)}
                          </td>
                        )}
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getPoStatusClass(po.status)}`}
                          >
                            {po.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            {canEdit &&
                              (po.status === "Ordered" || po.status === "Partially Received") && (
                                <button
                                  type="button"
                                  onClick={() => openReceiveModal(po)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white cursor-pointer"
                                >
                                  <PackageCheck className="h-3.5 w-3.5" />
                                  <span>Receive</span>
                                </button>
                              )}
                            {canEdit && po.status === "Ordered" && received === 0 && (
                              <button
                                type="button"
                                onClick={() => handleCancelPo(po)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-600 hover:text-white cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Cancel</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create PO Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#FF7900]" />
                <h3 className="text-lg font-bold text-[#00234a]">Create Purchase Order</h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Supplier Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="Enter supplier name"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Supplier Contact
                  </label>
                  <input
                    type="text"
                    value={supplierContact}
                    onChange={(e) => setSupplierContact(e.target.value)}
                    placeholder="Phone number"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Supplier Email
                  </label>
                  <input
                    type="email"
                    value={supplierEmail}
                    onChange={(e) => setSupplierEmail(e.target.value)}
                    placeholder="supplier@company.com"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Expected Delivery Date
                  </label>
                  <input
                    type="date"
                    value={expectedDeliveryDate}
                    onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-[#00234a]">Order Items</span>
                  <button
                    type="button"
                    onClick={() =>
                      setLines((prev) => [
                        ...prev,
                        { productId: 0, orderedQty: "1", unitRate: "0", gstRate: "18" },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#00234a] hover:bg-slate-200 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                {lines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
                    <select
                      value={line.productId}
                      onChange={(e) => handleProductChange(idx, Number(e.target.value))}
                      className="col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#FF7900]"
                    >
                      <option value={0}>Select product</option>
                      {products.map((p) => (
                        <option key={p.productId} value={p.productId}>
                          {p.itemCode} — {p.productName}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={line.orderedQty}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, orderedQty: e.target.value } : l)),
                        )
                      }
                      placeholder="Qty"
                      className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-center outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={line.unitRate}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, unitRate: e.target.value } : l)),
                        )
                      }
                      placeholder="Rate"
                      className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-right outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={line.gstRate}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, gstRate: e.target.value } : l)),
                        )
                      }
                      placeholder="GST%"
                      className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-center outline-none"
                    />
                    <button
                      type="button"
                      disabled={lines.length === 1}
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 flex justify-center text-rose-500 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Remarks / PO notes..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] disabled:opacity-50 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Purchase Order</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receive Material Modal */}
      {receiveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleReceiveSubmit}
            className="w-full max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-[#00234a]">
              Receive Material (GRN) — {receiveTarget.purchaseOrderNumber}
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-[#00234a] text-white">
                  <tr>
                    <th className="px-3 py-2 text-left">Product</th>
                    <th className="px-3 py-2 text-center">Ordered</th>
                    <th className="px-3 py-2 text-center">Received</th>
                    <th className="px-3 py-2 text-center">Pending</th>
                    <th className="px-3 py-2 text-center">Receive Now</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {receiveTarget.items.map((item) => (
                    <tr key={item.purchaseOrderItemId}>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {item.itemCode} — {item.itemName}
                      </td>
                      <td className="px-3 py-2 text-center">{item.orderedQty}</td>
                      <td className="px-3 py-2 text-center text-emerald-700">{item.receivedQty}</td>
                      <td className="px-3 py-2 text-center font-bold text-blue-700">{item.pendingQty}</td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={item.pendingQty}
                          step={1}
                          disabled={item.pendingQty === 0}
                          value={receiveQtys[item.purchaseOrderItemId] ?? "0"}
                          onChange={(e) =>
                            setReceiveQtys((prev) => ({
                              ...prev,
                              [item.purchaseOrderItemId]: e.target.value,
                            }))
                          }
                          className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center font-bold"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <input
              type="text"
              value={receiveRemarks}
              onChange={(e) => setReceiveRemarks(e.target.value)}
              placeholder="GRN / Challan remarks..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiveTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Confirm Stock Inward</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default PurchaseOrderMaster;

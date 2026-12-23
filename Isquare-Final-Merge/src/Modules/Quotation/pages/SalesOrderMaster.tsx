import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Search,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  salesOrderItemService,
  salesOrderService,
} from "../services/quotationService";
import {
  createDeliveryChallan,
  type DeliveryChallanRecord,
} from "../services/inventoryService";
import type { SalesOrder, SalesOrderItem } from "../models/quotationModels";
import { formatINR } from "../utils/quotationCalculations";
import { exportToExcel, type ExcelExportData } from "../../../Utils/exportToExcel";
import { usePermissions } from "../../../hooks/usePermissions";
import Pagination from "../../../Components/Common/Pagination";

const formatDate = (iso?: string | null): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const getSoStatusBadge = (status?: string | null): string => {
  const s = (status || "").toLowerCase();
  if (s === "completed") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (s === "confirmed") return "border-blue-200 bg-blue-50 text-[#00234a]";
  if (s === "partially dispatched") return "border-amber-200 bg-amber-50 text-amber-700";
  if (s === "cancelled") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
};

export interface SalesOrderMasterProps {
  isTab?: boolean;
}

export const SalesOrderMaster: React.FC<SalesOrderMasterProps> = ({ isTab = false }) => {
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("SalesOrder", "CanEdit");
  const canDispatch = hasPermission("DeliveryChallan", "CanAdd");

  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const [viewTarget, setViewTarget] = useState<SalesOrder | null>(null);
  const [viewItems, setViewItems] = useState<SalesOrderItem[]>([]);
  const [dispatchOrder, setDispatchOrder] = useState<SalesOrder | null>(null);
  const [dispatchItems, setDispatchItems] = useState<SalesOrderItem[]>([]);
  const [dispatchQtys, setDispatchQtys] = useState<Record<number, string>>({});
  const [vehicleNumber, setVehicleNumber] = useState<string>("");
  const [transporterName, setTransporterName] = useState<string>("");
  const [dispatchRemarks, setDispatchRemarks] = useState<string>("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await salesOrderService.getAll();
      setOrders(list);
    } catch {
      toast.error("Failed to load sales orders.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus =
        statusFilter === "All" ||
        (o.orderStatus || "Pending").toLowerCase() === statusFilter.toLowerCase();
      const matchSearch =
        !q ||
        (o.salesOrderNumber || "").toLowerCase().includes(q) ||
        (o.customerName || "").toLowerCase().includes(q) ||
        (o.quotationNumber || "").toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [orders, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pagedOrders = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredOrders.slice(start, start + rowsPerPage);
  }, [filteredOrders, safePage, rowsPerPage]);

  const handleOpenView = async (order: SalesOrder) => {
    setViewTarget(order);
    try {
      const items = await salesOrderItemService.getBySalesOrder(order.salesOrderId);
      setViewItems(items);
    } catch {
      setViewItems([]);
    }
  };

  const handleConfirmOrder = async (order: SalesOrder) => {
    setBusyId(order.salesOrderId);
    try {
      await salesOrderService.confirm(order.salesOrderId);
      toast.success(`Sales Order ${order.salesOrderNumber} confirmed and stock reserved.`);
      loadOrders();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to confirm sales order."
        : "Failed to confirm sales order.";
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelOrder = async (order: SalesOrder) => {
    setBusyId(order.salesOrderId);
    try {
      await salesOrderService.cancel(order.salesOrderId);
      toast.success(`Sales Order ${order.salesOrderNumber} cancelled and reserved stock released.`);
      loadOrders();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to cancel sales order."
        : "Failed to cancel sales order.";
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenDispatch = async (order: SalesOrder) => {
    try {
      const items = await salesOrderItemService.getBySalesOrder(order.salesOrderId);
      const trackable = items.filter((i) => i.productId && i.productId > 0);
      if (trackable.length === 0) {
        toast.warning("This sales order has no product items linked for inventory dispatch.");
        return;
      }
      const initQtys: Record<number, string> = {};
      for (const item of trackable) {
        const pending = Math.max(0, Math.round(item.quantity) - (item.dispatchedQty ?? 0));
        if (pending > 0) {
          initQtys[item.salesOrderItemId] = String(pending);
        }
      }
      setDispatchItems(trackable);
      setDispatchQtys(initQtys);
      setVehicleNumber("");
      setTransporterName("");
      setDispatchRemarks("");
      setDispatchOrder(order);
    } catch {
      toast.error("Failed to fetch sales order items.");
    }
  };

  const handleDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchOrder) return;

    const payloadItems = dispatchItems
      .map((item) => ({
        salesOrderItemId: item.salesOrderItemId,
        productId: item.productId ?? 0,
        quantity: Math.round(Number(dispatchQtys[item.salesOrderItemId] || 0)),
        unitRate: item.rate,
      }))
      .filter((x) => x.productId > 0 && x.quantity > 0);

    if (payloadItems.length === 0) {
      toast.error("Enter dispatch quantity for at least one item.");
      return;
    }

    setIsDispatching(true);
    try {
      const challan: DeliveryChallanRecord = await createDeliveryChallan({
        salesOrderId: dispatchOrder.salesOrderId,
        customerId: dispatchOrder.customerId,
        challanDate: null,
        vehicleNumber: vehicleNumber.trim() || null,
        transporterName: transporterName.trim() || null,
        deliveryAddress: dispatchOrder.deliveryAddress || null,
        remarks: dispatchRemarks.trim() || null,
        items: payloadItems,
      });
      toast.success(
        `Delivery Challan ${challan.challanNumber} dispatched and physical stock deducted.`,
      );
      setDispatchOrder(null);
      loadOrders();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to dispatch delivery challan."
        : "Failed to dispatch delivery challan.";
      toast.error(msg);
    } finally {
      setIsDispatching(false);
    }
  };

  const handleExport = () => {
    if (filteredOrders.length === 0) {
      toast.warning("No sales orders to export.");
      return;
    }
    const rows: ExcelExportData[] = filteredOrders.map((o, idx) => ({
      "Sr. No": idx + 1,
      "Sales Order No": o.salesOrderNumber || `SO-${o.salesOrderId}`,
      "Quotation No": o.quotationNumber || "Direct",
      Customer: o.customerName || `Customer #${o.customerId}`,
      "Order Date": formatDate(o.orderDate),
      "Grand Total": o.grandTotal ?? 0,
      "Stock Reserved": o.isStockReserved ? "Yes" : "No",
      Status: o.orderStatus || "Pending",
    }));
    exportToExcel(rows, `Sales_Orders_${new Date().toISOString().slice(0, 10)}`, "SalesOrders");
  };

  return (
    <div className={isTab ? "" : "min-h-screen bg-[#f8f9fa] p-6"}>
      <div className={isTab ? "space-y-5" : "mx-auto max-w-7xl space-y-5"}>
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {isTab ? (
              <h3 className="text-xl font-bold text-[#00234a]">Sales Orders</h3>
            ) : (
              <h2 className="border-b-2 border-[#FF7900] pb-1.5 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
                Sales Orders
              </h2>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={loadOrders}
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
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order number, customer, quotation..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
            >
              <option value="All">All Order Status</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Partially Dispatched">Partially Dispatched</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-none border border-slate-200">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">SO Number</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide">Customer</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Quotation Ref</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Order Date</th>
                  <th className="px-3.5 py-3.5 text-right text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Grand Total</th>
                  <th className="px-3.5 py-3.5 text-center text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Reservation</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Status</th>
                  <th className="px-3.5 py-3.5 text-right text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[15px] text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                      Loading sales orders...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[15px] text-slate-500">
                      No sales orders found. Convert a Won quotation to create a sales order.
                    </td>
                  </tr>
                ) : (
                  pagedOrders.map((o) => {
                    const status = o.orderStatus || "Pending";
                    const isBusy = busyId === o.salesOrderId;
                    return (
                      <tr key={o.salesOrderId} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-sm font-bold text-[#00234a]">
                          {o.salesOrderNumber || `SO-${o.salesOrderId}`}
                        </td>
                        <td className="px-3.5 py-3.5 text-[15px] font-bold text-slate-900">
                          {o.customerName || `Customer #${o.customerId}`}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-sm text-slate-700">
                          {o.quotationNumber || "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-sm text-slate-700">
                          {formatDate(o.orderDate)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-right text-sm font-bold text-slate-900">
                          {formatINR(o.grandTotal ?? 0)}
                        </td>
                        <td className="px-3.5 py-3.5 text-center">
                          {o.isStockReserved ? (
                            <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-bold text-[#00234a]">
                              Reserved
                            </span>
                          ) : (
                            <span className="text-sm text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-semibold ${getSoStatusBadge(status)}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenView(o)}
                              className="rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-sky-700 hover:bg-sky-600 hover:text-white cursor-pointer"
                              title="View Full Sales Order Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {canEdit && status === "Pending" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleConfirmOrder(o)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#00234a] hover:bg-[#00234a] hover:text-white cursor-pointer"
                                title="Confirm Order & Reserve Stock"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Confirm &amp; Reserve</span>
                              </button>
                            )}
                            {canDispatch &&
                              (status === "Confirmed" || status === "Partially Dispatched") && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenDispatch(o)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white cursor-pointer"
                                  title="Dispatch Delivery Challan"
                                >
                                  <Truck className="h-4 w-4" />
                                  <span>Dispatch DC</span>
                                </button>
                              )}
                            {canEdit && status !== "Completed" && status !== "Cancelled" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCancelOrder(o)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-600 hover:text-white cursor-pointer"
                                title="Cancel Order & Release Reserved Stock"
                              >
                                <XCircle className="h-4 w-4" />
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
            <Pagination
              totalItems={filteredOrders.length}
              rowsPerPage={rowsPerPage}
              setRowsPerPage={setRowsPerPage}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
            />
          </div>
        </div>
      </div>

      {/* View SO Full Details Modal */}
      {viewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Sales Order Details — {viewTarget.salesOrderNumber || `SO-${viewTarget.salesOrderId}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Customer</span>
                  <span className="mt-0.5 block text-[15px] font-bold text-[#00234a]">
                    {viewTarget.customerName || `Customer #${viewTarget.customerId}`}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Quotation Ref</span>
                  <span className="mt-0.5 block text-[15px] font-semibold text-slate-800">
                    {viewTarget.quotationNumber || "Direct Order"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Order Status</span>
                  <span className={`mt-1 inline-flex rounded-full border px-3 py-0.5 text-xs font-bold ${getSoStatusBadge(viewTarget.orderStatus)}`}>
                    {viewTarget.orderStatus || "Pending"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Order Date</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">
                    {formatDate(viewTarget.orderDate)}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Expected Delivery</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">
                    {formatDate(viewTarget.expectedDeliveryDate)}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Grand Total</span>
                  <span className="mt-0.5 block text-base font-bold text-emerald-700">
                    {formatINR(viewTarget.grandTotal ?? 0)}
                  </span>
                </div>
                {viewTarget.paymentTerms && (
                  <div className="col-span-2 sm:col-span-1">
                    <span className="block text-xs font-semibold uppercase text-slate-500">Payment Terms</span>
                    <span className="mt-0.5 block text-sm text-slate-700">{viewTarget.paymentTerms}</span>
                  </div>
                )}
                {viewTarget.deliveryAddress && (
                  <div className="col-span-2">
                    <span className="block text-xs font-semibold uppercase text-slate-500">Delivery Address</span>
                    <span className="mt-0.5 block text-sm text-slate-700">{viewTarget.deliveryAddress}</span>
                  </div>
                )}
                {viewTarget.remarks && (
                  <div className="col-span-2 sm:col-span-3">
                    <span className="block text-xs font-semibold uppercase text-slate-500">Remarks</span>
                    <span className="mt-0.5 block text-sm text-slate-700">{viewTarget.remarks}</span>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-none border border-slate-200">
                <table className="w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-[#00234a] text-white">
                    <tr>
                      <th className="px-3.5 py-3 text-left text-[13px] font-bold uppercase">Code</th>
                      <th className="px-3.5 py-3 text-left text-[13px] font-bold uppercase">Product</th>
                      <th className="px-3.5 py-3 text-center text-[13px] font-bold uppercase">Ordered</th>
                      <th className="px-3.5 py-3 text-center text-[13px] font-bold uppercase">Reserved</th>
                      <th className="px-3.5 py-3 text-center text-[13px] font-bold uppercase">Dispatched</th>
                      <th className="px-3.5 py-3 text-right text-[13px] font-bold uppercase">Rate</th>
                      <th className="px-3.5 py-3 text-right text-[13px] font-bold uppercase">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {viewItems.map((it) => (
                      <tr key={it.salesOrderItemId}>
                        <td className="px-3.5 py-3 text-sm font-bold text-[#00234a]">
                          {it.itemCode || "—"}
                        </td>
                        <td className="px-3.5 py-3 text-[15px] font-semibold text-slate-800">{it.itemName}</td>
                        <td className="px-3.5 py-3 text-center text-sm font-bold">{it.quantity}</td>
                        <td className="px-3.5 py-3 text-center text-sm font-bold text-blue-700">
                          {it.reservedQty ?? 0}
                        </td>
                        <td className="px-3.5 py-3 text-center text-sm font-bold text-emerald-700">
                          {it.dispatchedQty ?? 0}
                        </td>
                        <td className="px-3.5 py-3 text-right text-sm text-slate-700">
                          {formatINR(it.rate ?? 0)}
                        </td>
                        <td className="px-3.5 py-3 text-right text-sm font-bold text-slate-900">
                          {formatINR(it.lineTotal ?? 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                className="rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispatch Delivery Challan Modal */}
      {dispatchOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleDispatchSubmit}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#FF7900]" />
                <h3 className="text-lg font-bold text-[#00234a]">
                  Dispatch Delivery Challan — {dispatchOrder.salesOrderNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDispatchOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="Vehicle No (e.g. MH-12-AB-1234)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
                <input
                  type="text"
                  value={transporterName}
                  onChange={(e) => setTransporterName(e.target.value)}
                  placeholder="Transporter / Courier Name"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-[#00234a] text-white">
                    <tr>
                      <th className="px-3 py-2 text-left">Product</th>
                      <th className="px-3 py-2 text-center">Ordered</th>
                      <th className="px-3 py-2 text-center">Reserved</th>
                      <th className="px-3 py-2 text-center">Dispatched</th>
                      <th className="px-3 py-2 text-center">Dispatch Now</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {dispatchItems.map((it) => {
                      const pending = Math.max(
                        0,
                        Math.round(it.quantity) - (it.dispatchedQty ?? 0),
                      );
                      return (
                        <tr key={it.salesOrderItemId}>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {it.itemCode} — {it.itemName}
                          </td>
                          <td className="px-3 py-2 text-center">{it.quantity}</td>
                          <td className="px-3 py-2 text-center text-blue-700 font-semibold">
                            {it.reservedQty ?? 0}
                          </td>
                          <td className="px-3 py-2 text-center text-emerald-700">
                            {it.dispatchedQty ?? 0}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={pending}
                              step={1}
                              disabled={pending === 0}
                              value={dispatchQtys[it.salesOrderItemId] ?? "0"}
                              onChange={(e) =>
                                setDispatchQtys((prev) => ({
                                  ...prev,
                                  [it.salesOrderItemId]: e.target.value,
                                }))
                              }
                              className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center font-bold"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <textarea
                rows={2}
                value={dispatchRemarks}
                onChange={(e) => setDispatchRemarks(e.target.value)}
                placeholder="Dispatch remarks..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setDispatchOrder(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isDispatching}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isDispatching && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Dispatch Challan &amp; Deduct Stock</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SalesOrderMaster;

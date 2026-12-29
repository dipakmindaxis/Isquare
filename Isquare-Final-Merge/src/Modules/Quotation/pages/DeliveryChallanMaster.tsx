import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Eye,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  cancelDeliveryChallan,
  createDeliveryChallan,
  getDeliveryChallans,
  type DeliveryChallanRecord,
} from "../services/inventoryService";
import {
  productService,
  salesOrderItemService,
  salesOrderService,
} from "../services/quotationService";
import { getAllCustomers } from "../../RSM/Pages/Customer/Services/CustomerService";
import type { Product, SalesOrder, SalesOrderItem } from "../models/quotationModels";
import type { Customer } from "../../RSM/Pages/Customer/Types/CustomerTypes";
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

export interface DeliveryChallanMasterProps {
  isTab?: boolean;
}

export const DeliveryChallanMaster: React.FC<DeliveryChallanMasterProps> = ({ isTab = false }) => {
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("DeliveryChallan", "CanAdd");
  const canEdit = hasPermission("DeliveryChallan", "CanEdit");

  const [challans, setChallans] = useState<DeliveryChallanRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [customerOrderItems, setCustomerOrderItems] = useState<SalesOrderItem[]>([]);
  const [isLoadingCustomerProducts, setIsLoadingCustomerProducts] = useState<boolean>(false);
  const [showAllProducts, setShowAllProducts] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const [createOpen, setCreateOpen] = useState<boolean>(false);
  const [viewTarget, setViewTarget] = useState<DeliveryChallanRecord | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [customerId, setCustomerId] = useState<number>(0);
  const [vehicleNumber, setVehicleNumber] = useState<string>("");
  const [transporterName, setTransporterName] = useState<string>("");
  const [deliveryAddress, setDeliveryAddress] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");
  const [lines, setLines] = useState<{ productId: number; quantity: string }[]>([
    { productId: 0, quantity: "1" },
  ]);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dcList, prodList, custList, soList] = await Promise.all([
        getDeliveryChallans(),
        productService.getAll(),
        getAllCustomers(),
        salesOrderService.getAll().catch(() => [] as SalesOrder[]),
      ]);
      setChallans(dcList);
      setProducts(prodList.filter((p) => p.isActive));
      setCustomers(custList);
      setSalesOrders(soList);
    } catch {
      toast.error("Failed to load delivery challans.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredChallans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return challans.filter((dc) => {
      const matchStatus = statusFilter === "All" || dc.status === statusFilter;
      const matchSearch =
        !q ||
        dc.challanNumber.toLowerCase().includes(q) ||
        (dc.customerName || "").toLowerCase().includes(q) ||
        (dc.salesOrderNumber || "").toLowerCase().includes(q) ||
        dc.items.some(
          (i) =>
            i.itemName.toLowerCase().includes(q) ||
            i.itemCode.toLowerCase().includes(q),
        );
      return matchStatus && matchSearch;
    });
  }, [challans, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  useEffect(() => {
    if (!createOpen || !customerId) {
      setCustomerOrderItems([]);
      setIsLoadingCustomerProducts(false);
      return;
    }

    const selectedCustomer = customers.find((c) => Number(c.customerId) === Number(customerId));
    const selectedCustomerName = (selectedCustomer?.customerName || "").trim().toLowerCase();

    const matchingOrders = salesOrders.filter((so) => {
      const status = (so.orderStatus || "").toLowerCase();
      if (status === "cancelled") return false;
      const sameId = Number(so.customerId) === Number(customerId);
      const sameName =
        selectedCustomerName !== "" &&
        (so.customerName || "").trim().toLowerCase() === selectedCustomerName;
      return sameId || sameName;
    });

    if (matchingOrders.length === 0) {
      setCustomerOrderItems([]);
      setIsLoadingCustomerProducts(false);
      return;
    }

    let cancelled = false;
    setIsLoadingCustomerProducts(true);

    Promise.allSettled(
      matchingOrders.map(async (so) => {
        if (Array.isArray(so.items) && so.items.length > 0) return so.items;
        return salesOrderItemService.getBySalesOrder(so.salesOrderId);
      }),
    )
      .then((results) => {
        if (cancelled) return;
        const collected: SalesOrderItem[] = [];
        for (const res of results) {
          if (res.status === "fulfilled" && Array.isArray(res.value)) {
            for (const item of res.value) {
              if (item.isDeleted !== true && item.isActive !== false) {
                collected.push(item);
              }
            }
          }
        }
        setCustomerOrderItems(collected);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingCustomerProducts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [createOpen, customerId, customers, salesOrders]);

  const customerProductMap = useMemo(() => {
    const map = new Map<number, { orderedQty: number; dispatchedQty: number }>();
    const selectedCustomer = customers.find((c) => Number(c.customerId) === Number(customerId));
    const selectedCustomerName = (selectedCustomer?.customerName || "").trim().toLowerCase();

    for (const item of customerOrderItems) {
      let matchedProductId = item.productId && item.productId > 0 ? Number(item.productId) : 0;
      if (!matchedProductId && item.itemCode) {
        const code = item.itemCode.trim().toLowerCase();
        const found = products.find((p) => (p.itemCode || "").trim().toLowerCase() === code);
        if (found) matchedProductId = found.productId;
      }
      if (matchedProductId > 0) {
        const prev = map.get(matchedProductId) ?? { orderedQty: 0, dispatchedQty: 0 };
        map.set(matchedProductId, {
          orderedQty: prev.orderedQty + (Number(item.quantity) || 0),
          dispatchedQty: prev.dispatchedQty + (Number(item.dispatchedQty) || 0),
        });
      }
    }

    // Also include products previously dispatched to this customer via Delivery Challan
    for (const dc of challans) {
      if ((dc.status || "").toLowerCase() === "cancelled") continue;
      const sameId = Number(dc.customerId) === Number(customerId);
      const sameName =
        selectedCustomerName !== "" &&
        (dc.customerName || "").trim().toLowerCase() === selectedCustomerName;
      if (!sameId && !sameName) continue;
      for (const dcItem of dc.items) {
        if (dcItem.productId > 0 && !map.has(dcItem.productId)) {
          map.set(dcItem.productId, {
            orderedQty: 0,
            dispatchedQty: Number(dcItem.quantity) || 0,
          });
        }
      }
    }

    return map;
  }, [customerId, customers, customerOrderItems, challans, products]);

  const customerOrderedProducts = useMemo(() => {
    if (!customerId || customerProductMap.size === 0) return [];
    return products.filter((p) => customerProductMap.has(p.productId));
  }, [customerId, customerProductMap, products]);

  const availableProductsForDropdown = useMemo(() => {
    if (customerId > 0 && customerOrderedProducts.length > 0 && !showAllProducts) {
      return customerOrderedProducts;
    }
    return products;
  }, [customerId, customerOrderedProducts, showAllProducts, products]);

  const totalPages = Math.max(1, Math.ceil(filteredChallans.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pagedChallans = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredChallans.slice(start, start + rowsPerPage);
  }, [filteredChallans, safePage, rowsPerPage]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      toast.error("Select a customer.");
      return;
    }
    const validLines = lines
      .filter((l) => l.productId > 0 && Number(l.quantity) > 0)
      .map((l) => {
        const prod = products.find((p) => p.productId === l.productId);
        return {
          salesOrderItemId: null,
          productId: l.productId,
          quantity: Math.round(Number(l.quantity)),
          unitRate: prod?.standardRate ?? 0,
        };
      });

    if (validLines.length === 0) {
      toast.error("Add at least one valid product and quantity.");
      return;
    }

    setIsSaving(true);
    try {
      const created = await createDeliveryChallan({
        salesOrderId: null,
        customerId,
        challanDate: null,
        vehicleNumber: vehicleNumber.trim() || null,
        transporterName: transporterName.trim() || null,
        deliveryAddress: deliveryAddress.trim() || null,
        remarks: remarks.trim() || null,
        items: validLines,
      });
      toast.success(`Delivery Challan ${created.challanNumber} dispatched and stock deducted.`);
      setCreateOpen(false);
      setCustomerId(0);
      setVehicleNumber("");
      setTransporterName("");
      setDeliveryAddress("");
      setRemarks("");
      setLines([{ productId: 0, quantity: "1" }]);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to create delivery challan."
        : "Failed to create delivery challan.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = async (dc: DeliveryChallanRecord) => {
    try {
      await cancelDeliveryChallan(dc.deliveryChallanId);
      toast.success(`Challan ${dc.challanNumber} cancelled and stock restored.`);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to cancel delivery challan."
        : "Failed to cancel delivery challan.";
      toast.error(msg);
    }
  };

  const handleExport = () => {
    if (filteredChallans.length === 0) {
      toast.warning("No delivery challans to export.");
      return;
    }
    const rows: ExcelExportData[] = filteredChallans.map((dc, idx) => ({
      "Sr. No": idx + 1,
      "Challan No": dc.challanNumber,
      "Sales Order": dc.salesOrderNumber || "Direct",
      Customer: dc.customerName || `Customer #${dc.customerId}`,
      Date: formatDate(dc.challanDate),
      "Total Dispatched Qty": dc.items.reduce((s, i) => s + i.quantity, 0),
      Vehicle: dc.vehicleNumber || "—",
      Transporter: dc.transporterName || "—",
      Status: dc.status,
    }));
    exportToExcel(rows, `Delivery_Challans_${new Date().toISOString().slice(0, 10)}`, "DeliveryChallans");
  };

  return (
    <div className={isTab ? "" : "min-h-screen bg-[#f8f9fa] p-6"}>
      <div className={isTab ? "space-y-5" : "mx-auto max-w-7xl space-y-5"}>
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {isTab ? (
              <h3 className="text-xl font-bold text-[#00234a]">Delivery Challans</h3>
            ) : (
              <h2 className="border-b-2 border-[#FF7900] pb-1.5 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
                Delivery Challans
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
                  <span>Direct Dispatch DC</span>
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
                placeholder="Search challan no, customer, SO, product..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
            >
              <option value="All">All Challan Status</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-none border border-slate-200">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Challan No.</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide">Customer</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Sales Order</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Date</th>
                  <th className="px-3.5 py-3.5 text-center text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Total Qty</th>
                  <th className="px-3.5 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Status</th>
                  <th className="px-3.5 py-3.5 text-right text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[15px] text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                      Loading delivery challans...
                    </td>
                  </tr>
                ) : filteredChallans.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[15px] text-slate-500">
                      No delivery challans found.
                    </td>
                  </tr>
                ) : (
                  pagedChallans.map((dc) => {
                    const totalQty = dc.items.reduce((s, i) => s + i.quantity, 0);
                    return (
                      <tr key={dc.deliveryChallanId} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-sm font-bold text-[#00234a]">
                          {dc.challanNumber}
                        </td>
                        <td className="px-3.5 py-3.5 text-[15px] font-bold text-slate-900">
                          {dc.customerName || `Customer #${dc.customerId}`}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-sm text-slate-700">
                          {dc.salesOrderNumber || "Direct"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-sm text-slate-700">
                          {formatDate(dc.challanDate)}
                        </td>
                        <td className="px-3.5 py-3.5 text-center text-base font-bold text-[#00234a]">
                          {totalQty}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-semibold ${dc.status === "Dispatched"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                              }`}
                          >
                            {dc.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewTarget(dc)}
                              className="rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-sky-700 hover:bg-sky-600 hover:text-white cursor-pointer"
                              title="View Full Challan Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {canEdit && dc.status === "Dispatched" && (
                              <button
                                type="button"
                                onClick={() => handleCancel(dc)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-600 hover:text-white cursor-pointer"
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
              totalItems={filteredChallans.length}
              rowsPerPage={rowsPerPage}
              setRowsPerPage={setRowsPerPage}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
            />
          </div>
        </div>
      </div>

      {viewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-white" />
                <h3 className="text-lg font-bold text-white">
                  Delivery Challan Details — {viewTarget.challanNumber}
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
                  <span className="block text-xs font-semibold uppercase text-slate-500">Sales Order Ref</span>
                  <span className="mt-0.5 block text-[15px] font-semibold text-slate-800">
                    {viewTarget.salesOrderNumber || "Direct Dispatch"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Status</span>
                  <span
                    className={`mt-1 inline-flex rounded-full border px-3 py-0.5 text-xs font-bold ${viewTarget.status === "Dispatched"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                      }`}
                  >
                    {viewTarget.status}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Challan Date</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">
                    {formatDate(viewTarget.challanDate)}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Vehicle Number</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">
                    {viewTarget.vehicleNumber || "—"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Transporter / Courier</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">
                    {viewTarget.transporterName || "—"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Dispatched By</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">
                    {viewTarget.createdByName || "System"}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-500">Delivery Address</span>
                  <span className="mt-0.5 block text-sm text-slate-700">
                    {viewTarget.deliveryAddress || "—"}
                  </span>
                </div>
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
                      <th className="px-3.5 py-3 text-left text-[13px] font-bold uppercase">Item Code</th>
                      <th className="px-3.5 py-3 text-left text-[13px] font-bold uppercase">Product Name</th>
                      <th className="px-3.5 py-3 text-center text-[13px] font-bold uppercase">Dispatched Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {viewTarget.items.map((item) => (
                      <tr key={item.deliveryChallanItemId}>
                        <td className="px-3.5 py-3 text-sm font-bold text-[#00234a]">{item.itemCode}</td>
                        <td className="px-3.5 py-3 text-[15px] font-semibold text-slate-800">{item.itemName}</td>
                        <td className="px-3.5 py-3 text-center text-base font-bold text-emerald-700">
                          {item.quantity}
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

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#FF7900]" />
                <h3 className="text-lg font-bold text-[#00234a]">Direct Delivery Challan Dispatch</h3>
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
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Customer *
                </label>
                <select
                  required
                  value={customerId}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    setCustomerId(nextId);
                    setShowAllProducts(false);
                    setLines([{ productId: 0, quantity: "1" }]);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                >
                  <option value={0}>Select customer</option>
                  {customers.map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.customerName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="Vehicle Number"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
                <input
                  type="text"
                  value={transporterName}
                  onChange={(e) => setTransporterName(e.target.value)}
                  placeholder="Transporter Name"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>

              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Delivery Address"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase text-[#00234a]">Dispatch Items</span>
                    {customerId > 0 && isLoadingCustomerProducts && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Loading customer products...
                      </span>
                    )}
                    {customerId > 0 && !isLoadingCustomerProducts && customerOrderedProducts.length > 0 && (
                      <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-[#FF7900]">
                        {showAllProducts
                          ? "Showing all products"
                          : `${customerOrderedProducts.length} ordered product(s)`}
                      </span>
                    )}
                    {customerId > 0 && !isLoadingCustomerProducts && customerOrderedProducts.length === 0 && (
                      <span className="text-[11px] text-slate-500">
                        No Sales Order items — showing all products
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    {customerId > 0 && customerOrderedProducts.length > 0 && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600">
                        <input
                          type="checkbox"
                          checked={showAllProducts}
                          onChange={(e) => setShowAllProducts(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-[#FF7900]"
                        />
                        <span>Show all products</span>
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => setLines((prev) => [...prev, { productId: 0, quantity: "1" }])}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#00234a] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Item</span>
                    </button>
                  </div>
                </div>

                {lines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
                    <select
                      value={line.productId}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, productId: Number(e.target.value) } : l,
                          ),
                        )
                      }
                      className="col-span-8 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                    >
                      <option value={0}>Select product</option>
                      {availableProductsForDropdown.map((p) => {
                        const orderInfo = customerProductMap.get(p.productId);
                        const avail = p.availableStock ?? p.stock ?? 0;
                        const label =
                          orderInfo && orderInfo.orderedQty > 0
                            ? `${p.itemCode} — ${p.productName} (Ordered: ${orderInfo.orderedQty} | Avail: ${avail})`
                            : orderInfo && orderInfo.dispatchedQty > 0
                              ? `${p.itemCode} — ${p.productName} (Dispatched: ${orderInfo.dispatchedQty} | Avail: ${avail})`
                              : `${p.itemCode} — ${p.productName} (Avail: ${avail})`;
                        return (
                          <option key={p.productId} value={p.productId}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, quantity: e.target.value } : l)),
                        )
                      }
                      className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-center"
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
                placeholder="Remarks..."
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
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Dispatch Challan</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default DeliveryChallanMaster;

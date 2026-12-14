import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Plus, RefreshCw, Tag, X, Loader2, Search } from "lucide-react";
import { FaEye, FaEdit, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import { actionButtonStyles } from "../../../Components/Common/buttonStyles";
import ConfirmationModal from "../../../Components/Common/ConfirmationModal";
import {
  getAllQuotationStatuses,
  createQuotationStatus,
  updateQuotationStatus,
  deleteQuotationStatus,
  type QuotationStatusItem,
} from "../services/quotationStatusService";

export const QuotationStatusMaster: React.FC = () => {
  const [items, setItems] = useState<QuotationStatusItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [filterText, setFilterText] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Active" | "Inactive">("All");

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<"add" | "edit" | "view">("add");
  const [selectedItem, setSelectedItem] = useState<QuotationStatusItem | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [code, setCode] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<string>("0");
  const [isActive, setIsActive] = useState<boolean>(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllQuotationStatuses();
      setItems(data);
    } catch {
      toast.error("Failed to load quotation statuses.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const term = filterText.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" && item.quotationStatusIsActive) ||
        (statusFilter === "Inactive" && !item.quotationStatusIsActive);
      if (!matchesStatus) return false;
      if (!term) return true;
      return (
        item.quotationStatusCode.toLowerCase().includes(term) ||
        item.quotationStatusName.toLowerCase().includes(term) ||
        (item.quotationStatusDescription || "").toLowerCase().includes(term)
      );
    });
  }, [items, filterText, statusFilter]);

  const handleOpenAdd = () => {
    setSelectedItem(null);
    setModalMode("add");
    setCode(`QS_${String(items.length + 1).padStart(3, "0")}`);
    setName("");
    setDescription("");
    setSortOrder(String(items.length + 1));
    setIsActive(true);
    setErrors({});
    setModalOpen(true);
  };

  const handleOpenView = (item: QuotationStatusItem) => {
    setSelectedItem(item);
    setModalMode("view");
    setCode(item.quotationStatusCode);
    setName(item.quotationStatusName);
    setDescription(item.quotationStatusDescription || "");
    setSortOrder(item.quotationStatusSortOrder !== null ? String(item.quotationStatusSortOrder) : "0");
    setIsActive(item.quotationStatusIsActive);
    setErrors({});
    setModalOpen(true);
  };

  const handleOpenEdit = (item: QuotationStatusItem) => {
    setSelectedItem(item);
    setModalMode("edit");
    setCode(item.quotationStatusCode);
    setName(item.quotationStatusName);
    setDescription(item.quotationStatusDescription || "");
    setSortOrder(item.quotationStatusSortOrder !== null ? String(item.quotationStatusSortOrder) : "0");
    setIsActive(item.quotationStatusIsActive);
    setErrors({});
    setModalOpen(true);
  };

  const handleDeleteRequest = (item: QuotationStatusItem) => {
    setSelectedItem(item);
    setIsConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) return;
    try {
      await deleteQuotationStatus(selectedItem.quotationStatusId);
      toast.success("Quotation status deleted successfully.");
      setIsConfirmOpen(false);
      setSelectedItem(null);
      loadData();
    } catch {
      toast.error("Failed to delete quotation status.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modalMode === "view") return;

    const nextErrors: Record<string, string> = {};
    if (!code.trim()) nextErrors.code = "Status code is required.";
    if (!name.trim()) nextErrors.name = "Status name is required.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSaving(true);
    try {
      const parsedOrder = sortOrder.trim() ? Number(sortOrder) : null;
      if (modalMode === "edit" && selectedItem) {
        await updateQuotationStatus(selectedItem.quotationStatusId, {
          quotationStatusName: name.trim(),
          quotationStatusDescription: description.trim() || null,
          quotationStatusSortOrder: parsedOrder,
          quotationStatusIsActive: isActive,
        });
        toast.success("Quotation status updated successfully.");
      } else {
        await createQuotationStatus({
          quotationStatusCode: code.trim().toUpperCase(),
          quotationStatusName: name.trim(),
          quotationStatusDescription: description.trim() || null,
          quotationStatusSortOrder: parsedOrder,
          quotationStatusIsActive: isActive,
        });
        toast.success("Quotation status created successfully.");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message || err.response?.data?.title || "Failed to save quotation status."
        : "Failed to save quotation status.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const labelStyle = "text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block";
  const baseInputStyle =
    "w-full rounded-lg px-4 py-2.5 outline-none border border-gray-300 bg-white text-sm focus:border-[#F37021] focus:ring-1 focus:ring-orange-200 transition disabled:bg-slate-50 disabled:text-slate-600";

  return (
    <div className="min-h-screen space-y-6 bg-[#F4F7FB] p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="border-b-2 border-[#F37021] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
            Listing of Quotation Statuses
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="rounded-xl bg-[#00234a] hover:bg-[#F37021] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(0,35,74,0.18)] transition cursor-pointer flex items-center gap-2"
          >
            <Plus size={15} />
            <span>Create New</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search by code or status name..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm text-slate-700 outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500]"
          />
        </div>
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "All" | "Active" | "Inactive")}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#FF8500]"
          >
            <option value="All">All Status</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive Only</option>
          </select>
          <div className="text-sm text-slate-500 font-medium">
            Showing <span className="font-bold text-gray-800">{filteredItems.length}</span> records
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#FF7900] text-white text-[13px] font-semibold uppercase tracking-wider">
                <th className="p-3.5 w-20 border-r border-[#e06800]">Sr. No.</th>
                <th className="p-3.5 w-36 border-r border-[#e06800]">Code</th>
                <th className="p-3.5 border-r border-[#e06800]">Status Name</th>
                <th className="p-3.5 border-r border-[#e06800]">Description</th>
                <th className="p-3.5 w-28 text-center border-r border-[#e06800]">Sort Order</th>
                <th className="p-3.5 w-28 text-center border-r border-[#e06800]">Status</th>
                <th className="p-3.5 w-36 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-400 font-medium">
                    Loading quotation statuses...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-gray-400 font-medium">
                    No quotation statuses found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((row, idx) => (
                  <tr key={row.quotationStatusId} className="hover:bg-[#f0f7ff] transition duration-150">
                    <td className="p-3.5 text-slate-600 border-r border-gray-100">{idx + 1}</td>
                    <td className="p-3.5 font-semibold text-[#00234a] border-r border-gray-100">
                      {row.quotationStatusCode}
                    </td>
                    <td className="p-3.5 font-medium text-gray-900 border-r border-gray-100">
                      {row.quotationStatusName}
                    </td>
                    <td className="p-3.5 text-gray-600 border-r border-gray-100">
                      {row.quotationStatusDescription || "-"}
                    </td>
                    <td className="p-3.5 text-center text-gray-600 border-r border-gray-100">
                      {row.quotationStatusSortOrder ?? 0}
                    </td>
                    <td className="p-3.5 text-center border-r border-gray-100">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          row.quotationStatusIsActive
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {row.quotationStatusIsActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenView(row)}
                          className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                          title="View"
                        >
                          <FaEye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(row)}
                          className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                          title="Edit"
                        >
                          <FaEdit size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRequest(row)}
                          className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                          title="Delete"
                        >
                          <FaTrash size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-xl bg-white shadow-2xl border border-gray-200 overflow-hidden">
            <div className="flex bg-[#00234a] p-1.5 items-center justify-between">
              <div className="flex-1 py-2.5 px-4 text-[11px] font-extrabold uppercase tracking-widest rounded-md bg-white text-[#00234a] shadow-lg border-b-2 border-[#F37021] flex items-center justify-center gap-2">
                <Tag size={15} className="text-[#F37021]" />
                {modalMode === "view"
                  ? "VIEW QUOTATION STATUS"
                  : modalMode === "edit"
                    ? "EDIT QUOTATION STATUS"
                    : "ADD QUOTATION STATUS"}
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="ml-2 p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 bg-white">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelStyle}>
                    STATUS CODE <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    disabled={modalMode !== "add"}
                    placeholder="e.g. QS_001"
                    className={`${baseInputStyle} ${errors.code ? "border-red-500" : ""}`}
                  />
                  {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code}</p>}
                </div>

                <div>
                  <label className={labelStyle}>
                    STATUS NAME <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={modalMode === "view"}
                    placeholder="e.g. Draft, Sent, Approved, Won"
                    className={`${baseInputStyle} ${errors.name ? "border-red-500" : ""}`}
                  />
                  {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                </div>
              </div>

              <div>
                <label className={labelStyle}>DESCRIPTION</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={modalMode === "view"}
                  placeholder="Additional details about this status..."
                  className={`${baseInputStyle} resize-none`}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 items-start">
                <div>
                  <label className={labelStyle}>DISPLAY SORT ORDER</label>
                  <input
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    disabled={modalMode === "view"}
                    className={baseInputStyle}
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <h4 className="text-xs font-bold text-[#00234a] mb-1">Availability Status</h4>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      disabled={modalMode === "view"}
                      className="h-4 w-4 rounded border-gray-300 text-[#00234a] focus:ring-[#F37021]"
                    />
                    <span className="text-sm font-semibold text-slate-700">
                      Active and available
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 bg-gray-50 -mx-6 -mb-6 px-6 py-4 border-t">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-6 py-2 bg-gray-500 text-white rounded-lg font-normal text-sm hover:bg-gray-600 transition cursor-pointer"
                >
                  {modalMode === "view" ? "Close" : "Cancel"}
                </button>
                {modalMode !== "view" && (
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-8 py-2 bg-[#00234a] hover:bg-[#F37021] text-white rounded-lg font-semibold text-sm transition flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {isSaving && <Loader2 size={14} className="animate-spin" />}
                    {modalMode === "edit" ? "Update Status" : "Save Status"}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Quotation Status"
        message={`Are you sure you want to delete "${selectedItem?.quotationStatusName ?? ""}"?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default QuotationStatusMaster;

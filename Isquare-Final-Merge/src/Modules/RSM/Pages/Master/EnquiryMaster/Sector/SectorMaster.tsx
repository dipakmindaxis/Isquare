import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Layers, Loader2, Plus, RefreshCw, Search, X } from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  createSector,
  deleteSector,
  getAllSectors,
  updateSector,
  type SectorItem,
} from "./SectorService";
import ConfirmationModal from "../../../../../../Components/Common/ConfirmationModal";
import Pagination from "../../../../../../Components/Common/Pagination";
import { actionButtonStyles } from "../../../../../../Components/Common/buttonStyles";

interface SectorMasterProps {
  isTab?: boolean;
}

export const SectorMaster: React.FC<SectorMasterProps> = ({ isTab = false }) => {
  const [items, setItems] = useState<SectorItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<SectorItem | null>(null);
  const [viewItem, setViewItem] = useState<SectorItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SectorItem | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [sectorName, setSectorName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<string>("");
  const [isActive, setIsActive] = useState<boolean>(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllSectors();
      setItems(data);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load sectors."
        : "Failed to load sectors.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.sectorName.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" ? item.isActive : !item.isActive);
      return matchSearch && matchStatus;
    });
  }, [items, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedItems = useMemo(
    () => filteredItems.slice(startIdx, startIdx + rowsPerPage),
    [filteredItems, startIdx, rowsPerPage],
  );

  const handleOpenAdd = () => {
    setEditingItem(null);
    setSectorName("");
    setDescription("");
    const nextOrder =
      items.length > 0
        ? Math.max(...items.map((i) => i.sortOrder ?? 0)) + 1
        : 1;
    setSortOrder(String(nextOrder));
    setIsActive(true);
    setModalOpen(true);
  };

  const handleOpenEdit = (item: SectorItem) => {
    setEditingItem(item);
    setSectorName(item.sectorName);
    setDescription(item.description || "");
    setSortOrder(item.sortOrder != null ? String(item.sortOrder) : "");
    setIsActive(item.isActive);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sectorName.trim();
    if (!trimmed) {
      toast.error("Sector Name is required.");
      return;
    }

    const parsedOrder = sortOrder.trim() !== "" ? Number(sortOrder) : null;
    if (parsedOrder !== null && Number.isNaN(parsedOrder)) {
      toast.error("Sort Order must be a valid number.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        sectorName: trimmed,
        description: description.trim() || null,
        sortOrder: parsedOrder,
        isActive,
      };
      if (editingItem) {
        await updateSector(editingItem.sectorId, payload);
        toast.success("Sector updated successfully.");
      } else {
        await createSector(payload);
        toast.success("Sector created successfully.");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to save sector."
        : "Failed to save sector.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSector(deleteTarget.sectorId);
      toast.success("Sector deleted successfully.");
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to delete sector."
        : "Failed to delete sector.";
      toast.error(msg);
    }
  };

  return (
    <div className={isTab ? "space-y-4" : "min-h-screen bg-[#f4f7fa] p-4 sm:p-6 space-y-5"}>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-[#FF7900]" />
            <h2 className="text-xl font-bold text-[#00234a]">Sector Master</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#001b38] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Sector</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sector name or description..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900] focus:bg-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-none border border-slate-200">
          <table className="w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                  Sr. No.
                </th>
                <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide">
                  Sector Name
                </th>
                <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide">
                  Description
                </th>
                <th className="px-3.5 py-3 text-center text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                  Categories
                </th>
                <th className="px-3.5 py-3 text-center text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                  Sort Order
                </th>
                <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                  Status
                </th>
                <th className="px-3.5 py-3 text-right text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                    Loading sectors...
                  </td>
                </tr>
              ) : pagedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No sectors found.
                  </td>
                </tr>
              ) : (
                pagedItems.map((item, idx) => (
                  <tr key={item.sectorId} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-3.5 py-3 text-sm font-medium text-slate-600">
                      {startIdx + idx + 1}
                    </td>
                    <td className="px-3.5 py-3 text-[14.5px] font-bold text-[#00234a]">
                      {item.sectorName}
                    </td>
                    <td className="px-3.5 py-3 text-sm text-slate-600">
                      {item.description || "—"}
                    </td>
                    <td className="px-3.5 py-3 text-center text-sm font-bold text-[#00234a]">
                      {item.categoryCount}
                    </td>
                    <td className="px-3.5 py-3 text-center text-sm text-slate-700">
                      {item.sortOrder ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          item.isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {item.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewItem(item)}
                          className={actionButtonStyles.view}
                          title="View"
                        >
                          <FaEye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className={actionButtonStyles.edit}
                          title="Edit"
                        >
                          <FaEdit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className={actionButtonStyles.delete}
                          title="Delete"
                        >
                          <FaTrash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <Pagination
            totalItems={filteredItems.length}
            rowsPerPage={rowsPerPage}
            setRowsPerPage={setRowsPerPage}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
          />
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
              <h3 className="text-lg font-bold text-white">
                {editingItem ? "Edit Sector" : "Add Sector"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Sector Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={sectorName}
                  onChange={(e) => setSectorName(e.target.value)}
                  placeholder="e.g., Personal Protective Equipment (PPE)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                  Description
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#FF7900]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    placeholder="1"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#FF7900]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                    Status
                  </label>
                  <label className="flex h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 accent-[#FF7900]"
                    />
                    <span>{isActive ? "Active" : "Inactive"}</span>
                  </label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#001b38] disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingItem ? "Update Sector" : "Save Sector"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Modal */}
      {viewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
              <h3 className="text-lg font-bold text-white">Sector Details</h3>
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-6 text-sm">
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-500">Sector Name</span>
                <span className="font-bold text-[#00234a]">{viewItem.sectorName}</span>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-500">Description</span>
                <span className="text-slate-700">{viewItem.description || "—"}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Categories</span>
                  <span className="font-bold text-[#00234a]">{viewItem.categoryCount}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Status</span>
                  <span className="font-semibold text-slate-800">
                    {viewItem.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-200 px-6 py-3">
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Sector"
        message={`Are you sure you want to delete "${deleteTarget?.sectorName || ""}"?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default SectorMaster;

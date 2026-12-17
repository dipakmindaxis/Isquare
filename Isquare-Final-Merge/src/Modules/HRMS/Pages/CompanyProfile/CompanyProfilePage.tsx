import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  deleteCompanyProfile,
  getAllCompanyProfiles,
  type CompanyProfileItem,
} from "./Services/CompanyProfileService";
import CompanyProfileModal, {
  type CompanyProfileModalMode,
} from "./CompanyProfileModal";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";

const CompanyProfilePage: React.FC = () => {
  const [profiles, setProfiles] = useState<CompanyProfileItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<CompanyProfileModalMode>("add");
  const [selectedItem, setSelectedItem] = useState<CompanyProfileItem | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<CompanyProfileItem | null>(
    null,
  );

  const fetchProfiles = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllCompanyProfiles();
      setProfiles(data);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; Message?: string }>(
        err,
      )
        ? err.response?.data?.message ||
          err.response?.data?.Message ||
          "Failed to load company profiles."
        : "Failed to load company profiles.";
      toast.error(msg);
      setProfiles([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      const matchSearch =
        !q ||
        p.companyName.toLowerCase().includes(q) ||
        (p.legalName || "").toLowerCase().includes(q) ||
        (p.gstin || "").toLowerCase().includes(q) ||
        (p.email || "").toLowerCase().includes(q) ||
        (p.city || "").toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" && p.isActive) ||
        (statusFilter === "Inactive" && !p.isActive);
      return matchSearch && matchStatus;
    });
  }, [profiles, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, itemsPerPage]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProfiles.length / itemsPerPage),
  );
  const paginatedProfiles = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredProfiles.slice(start, start + itemsPerPage);
  }, [filteredProfiles, currentPage, itemsPerPage]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await deleteCompanyProfile(deleteTarget.companyProfileId);
      toast.success(res.message);
      setDeleteTarget(null);
      fetchProfiles();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; Message?: string }>(
        err,
      )
        ? err.response?.data?.message ||
          err.response?.data?.Message ||
          "Failed to delete company profile."
        : "Failed to delete company profile.";
      toast.error(msg);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Company Profile
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setModalMode("add");
              setSelectedItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Company Profile</span>
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company, GSTIN, email, city..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Sr. No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Company Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    GSTIN / PAN
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    City / State
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                      Loading company profiles...
                    </td>
                  </tr>
                ) : paginatedProfiles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <Building2 className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      No company profiles found.
                    </td>
                  </tr>
                ) : (
                  paginatedProfiles.map((item, idx) => (
                    <tr
                      key={item.companyProfileId}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {(currentPage - 1) * itemsPerPage + idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">
                            {item.companyName}
                          </span>
                          {item.isDefault && (
                            <span className="rounded-full bg-[#153E63]/10 px-2 py-0.5 text-[10px] font-bold text-[#153E63]">
                              Default
                            </span>
                          )}
                        </div>
                        {item.legalName && (
                          <span className="block text-xs text-slate-500">
                            {item.legalName}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        <div>{item.gstin || "-"}</div>
                        <div className="text-xs text-slate-400">
                          {item.pan || "-"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        <div>{item.email || "-"}</div>
                        <div className="text-xs text-slate-400">
                          {item.phone || "-"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {[item.city, item.state].filter(Boolean).join(", ") || "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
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
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setModalMode("view");
                              setSelectedItem(item);
                              setModalOpen(true);
                            }}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                            title="View"
                          >
                            <FaEye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModalMode("edit");
                              setSelectedItem(item);
                              setModalOpen(true);
                            }}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                            title="Edit"
                          >
                            <FaEdit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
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
          </div>

          <div className="mt-4 flex flex-col items-center justify-between gap-3 text-sm text-slate-600 sm:flex-row">
            <span>
              Showing{" "}
              {filteredProfiles.length === 0
                ? 0
                : (currentPage - 1) * itemsPerPage + 1}{" "}
              to {Math.min(currentPage * itemsPerPage, filteredProfiles.length)}{" "}
              of {filteredProfiles.length} entries
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-medium text-slate-700">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <CompanyProfileModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedItem={selectedItem}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false);
          fetchProfiles();
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Company Profile"
        message={`Are you sure you want to delete "${deleteTarget?.companyName || "this company profile"}"?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default CompanyProfilePage;

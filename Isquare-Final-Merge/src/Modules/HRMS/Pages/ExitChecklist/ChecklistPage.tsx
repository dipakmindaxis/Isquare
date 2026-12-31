
import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  RefreshCw,
  ClipboardCheck,
  Search,
  Eye,
} from "lucide-react";
import { FaEdit, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import DataTable, { type TableColumn } from "react-data-table-component";

import {
  getAllExitChecklists,
  deleteExitChecklist,
  type ExitChecklistMaster,
} from "./Services/ExitChecklistMasterService";

import AddEditChecklistPage from "./AddEditChecklistPage";
import ViewChecklistPage from "./ViewChecklistPage";

import { listingTableStyles } from "../../../../Components/Common/listingTableStyles";

import {
  actionButtonStyles,
  buttonStyles,
} from "../../../../Components/Common/buttonStyles";

import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import LogoLoader from "../../../../Components/Common/LogoLoader";

const ChecklistPage: React.FC = () => {
  const [checklists, setChecklists] = useState<ExitChecklistMaster[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedChecklist, setSelectedChecklist] =
    useState<ExitChecklistMaster | null>(null);

  // View Checklist State
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewChecklist, setViewChecklist] =
    useState<ExitChecklistMaster | null>(null);

  // Delete State
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Rows Per Page State
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Fetch All Checklists
  const fetchChecklists = useCallback(async () => {
    try {
      setLoading(true);

      const response = await getAllExitChecklists();

      setChecklists(Array.isArray(response) ? response : []);
    } catch (error) {
      console.error("Error fetching exit checklists:", error);
      toast.error("Failed to fetch exit checklists.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChecklists();
  }, [fetchChecklists]);

  // Add Checklist
  const handleAdd = () => {
    setSelectedChecklist(null);
    setShowForm(true);
  };

  // Edit Checklist
  const handleEdit = (item: ExitChecklistMaster) => {
    setSelectedChecklist(item);
    setShowForm(true);
  };

  // View Checklist
  const handleView = (item: ExitChecklistMaster) => {
    setViewChecklist(item);
    setShowViewModal(true);
  };

  // Close View Modal
  const handleCloseView = () => {
    setShowViewModal(false);
    setViewChecklist(null);
  };

  // Form Success
  const handleFormSuccess = () => {
    setShowForm(false);
    setSelectedChecklist(null);
    fetchChecklists();
  };

  // Close Form
  const handleCloseForm = () => {
    setShowForm(false);
    setSelectedChecklist(null);
  };

  // Delete Checklist
  const handleDelete = async () => {
    if (deleteId === null) return;

    const idToDelete = deleteId;

    try {
      await deleteExitChecklist(idToDelete);

      toast.success("Checklist deleted successfully.");

      setDeleteId(null);
      await fetchChecklists();
    } catch (error) {
      console.error("Error deleting checklist:", error);
      toast.error("Failed to delete checklist.");
    }
  };

  // Search Filter
  const filteredChecklists = checklists.filter((item) => {
    const search = searchTerm.toLowerCase();

    return (
      item.checklistName?.toLowerCase().includes(search) ||
      item.description?.toLowerCase().includes(search)
    );
  });

  // Table Columns
  const columns: TableColumn<ExitChecklistMaster>[] = [
    {
      name: "Sr. No.",
      cell: (_row, index) => (index ?? 0) + 1,
      width: "100px",
    },
    {
      name: "Checklist Name",
      selector: (row) => row.checklistName || "-",
      grow: 2,
      wrap: true,
    },
    {
      name: "Description",
      selector: (row) => row.description || "-",
      grow: 3,
      wrap: true,
    },
    {
      name: "Mandatory",
      cell: (row) => (
        <div className="flex justify-center w-full">
          {row.isMandatory ? (
            <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
              Mandatory
            </span>
          ) : (
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
              Optional
            </span>
          )}
        </div>
      ),
      width: "140px",
      center: true,
    },
    {
      name: "Status",
      cell: (row) => (
        <div className="flex justify-center w-full">
          {row.isActive ? (
            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
              Active
            </span>
          ) : (
            <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
              Inactive
            </span>
          )}
        </div>
      ),
      width: "120px",
      center: true,
    },
    {
      name: "Actions",
      cell: (row) => (
        <div className="flex justify-center gap-4">
          {/* View Button */}
          <button
            type="button"
            onClick={() => handleView(row)}
            title="View Checklist"
            className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
          >
            <Eye size={17} />
          </button>

          {/* Edit Button */}
          <button
            type="button"
            onClick={() => handleEdit(row)}
            title="Edit Checklist"
            className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
          >
            <FaEdit size={16} />
          </button>

          {/* Delete Button */}
          <button
            type="button"
            onClick={() => setDeleteId(row.id)}
            title="Delete Checklist"
            className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
          >
            <FaTrash size={16} />
          </button>
        </div>
      ),
      width: "150px",
      center: true,
    },
  ];

  return (
    <>
      <div className="min-h-screen space-y-6 bg-[#e4e8e1] p-4 md:p-6">

        {/* Header */}
        {!showForm && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="border-b-2 border-[#153E63] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#172B4D]">
                Listing of Exit Checklists
              </h2>
            </div>

            <div className="flex items-center gap-3">
              {/* Refresh Button */}
              <button
                type="button"
                onClick={fetchChecklists}
                disabled={loading}
                className={`${buttonStyles.refresh} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>

              {/* Create Button */}
              <button
                type="button"
                onClick={handleAdd}
                className={buttonStyles.create}
              >
                <span className="inline-flex items-center gap-2">
                  <Plus size={17} />
                  Create New
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Add / Edit Form */}
        {showForm && (
          <AddEditChecklistPage
            isOpen={showForm}
            onClose={handleCloseForm}
            onSuccess={handleFormSuccess}
            mode={selectedChecklist ? "edit" : "add"}
            selectedItem={selectedChecklist}
          />
        )}

        {/* Checklist Listing */}
        {!showForm && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
            <div className="p-5 md:p-6">

              {/* Search and Rows Per Page */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">

                {/* Search - Left Side */}
                <div className="relative w-full md:w-[375px]">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search checklist name, description..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-700 shadow-sm outline-none transition focus:border-[#153E63]"
                  />
                </div>

                {/* Rows Per Page - Right Side */}
                <div className="relative">
                  <select
                    value={rowsPerPage}
                    onChange={(e) => setRowsPerPage(Number(e.target.value))}
                    className="min-w-[122px] cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-4 pr-9 text-sm font-medium text-slate-700 outline-none focus:border-[#153E63]"
                  >
                    <option value={10}>10 / page</option>
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                  </select>

                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
                    ▼
                  </span>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto">
                <DataTable
                  columns={columns}
                  data={filteredChecklists}
                  progressComponent={<LogoLoader />}
                  pagination
                  paginationPerPage={rowsPerPage}
                  paginationRowsPerPageOptions={[10, 25, 50, 100]}
                  paginationComponentOptions={{
                    noRowsPerPage: true,
                  }}
                  onChangeRowsPerPage={(newPerPage) => {
                    setRowsPerPage(newPerPage);
                  }}
                  striped
                  highlightOnHover
                  progressPending={loading}
                  customStyles={listingTableStyles}
                  persistTableHead
                  noDataComponent={
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                      <ClipboardCheck
                        size={36}
                        className="mb-2 text-slate-300"
                      />
                      <p className="text-sm font-medium text-slate-500">
                        No checklist records found.
                      </p>
                    </div>
                  }
                />
              </div>

            </div>
          </div>
        )}
      </div>

      {/* View Checklist Modal */}
      <ViewChecklistPage
        isOpen={showViewModal}
        onClose={handleCloseView}
        checklist={viewChecklist}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Checklist"
        message="Are you sure you want to delete this checklist? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        confirmButtonVariant="danger"
      />
    </>
  );
};

export default ChecklistPage;

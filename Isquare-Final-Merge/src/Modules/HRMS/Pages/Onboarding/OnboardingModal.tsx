import React, { useEffect, useState } from "react";
import axios from "axios";
import { X, Loader2, CheckSquare, Square } from "lucide-react";
import { toast } from "sonner";
import {
  getOnboardingById,
  initiateOnboarding,
  updateOnboarding,
  updateOnboardingChecklistItem,
  type OnboardingDetailItem,
  type OnboardingSummaryItem,
} from "./Services/OnboardingService";
import type {
  EmployeeSelectItem,
  OnboardingChecklistOption,
} from "../../Services/MasterDataService";

export type OnboardingModalMode = "initiate" | "edit" | "view";

interface OnboardingModalProps {
  isOpen: boolean;
  mode: OnboardingModalMode;
  selectedItem: OnboardingSummaryItem | null;
  employees: EmployeeSelectItem[];
  checklists: OnboardingChecklistOption[];
  isAdminOrHr: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const toInputDate = (val: string | null | undefined): string => {
  if (!val) return "";
  return val.includes("T") ? val.split("T")[0] : val;
};

const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  mode,
  selectedItem,
  employees,
  checklists,
  isAdminOrHr,
  onClose,
  onSuccess,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [employeeID, setEmployeeID] = useState<number>(0);
  const [joiningDate, setJoiningDate] = useState<string>(
    new Date().toISOString().split("T")[0],
  );
  const [offerAcceptedDate, setOfferAcceptedDate] = useState<string>("");
  const [probationEndDate, setProbationEndDate] = useState<string>("");
  const [status, setStatus] = useState<string>("Pending");
  const [remarks, setRemarks] = useState<string>("");
  const [selectedChecklistIds, setSelectedChecklistIds] = useState<number[]>(
    [],
  );
  const [detail, setDetail] = useState<OnboardingDetailItem | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [togglingItemId, setTogglingItemId] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (mode === "initiate") {
      setEmployeeID(0);
      setJoiningDate(new Date().toISOString().split("T")[0]);
      setOfferAcceptedDate("");
      setProbationEndDate("");
      setStatus("Pending");
      setRemarks("");
      setSelectedChecklistIds(checklists.map((c) => c.id));
      setDetail(null);
      return;
    }

    if (selectedItem) {
      setEmployeeID(selectedItem.employeeID);
      setJoiningDate(toInputDate(selectedItem.joiningDate));
      setOfferAcceptedDate(toInputDate(selectedItem.offerAcceptedDate));
      setProbationEndDate(toInputDate(selectedItem.probationEndDate));
      setStatus(selectedItem.status || "Pending");
      setRemarks(selectedItem.remarks || "");

      if (isView) {
        setIsLoadingDetail(true);
        getOnboardingById(selectedItem.id)
          .then((res) => setDetail(res))
          .catch(() => setDetail(null))
          .finally(() => setIsLoadingDetail(false));
      }
    }
  }, [isOpen, mode, selectedItem, checklists, isView]);

  if (!isOpen) return null;

  const toggleChecklistSelection = (id: number) => {
    setSelectedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (mode === "initiate" && (!employeeID || employeeID <= 0)) {
      nextErrors.employeeID = "Employee is required.";
    }
    if (!joiningDate) {
      nextErrors.joiningDate = "Joining date is required.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    setIsSaving(true);
    try {
      if (mode === "initiate") {
        await initiateOnboarding({
          employeeID,
          joiningDate,
          offerAcceptedDate: offerAcceptedDate || null,
          probationEndDate: probationEndDate || null,
          remarks: remarks.trim() || null,
          checklistMasterIds:
            selectedChecklistIds.length > 0 ? selectedChecklistIds : null,
        });
        toast.success("Onboarding initiated successfully.");
      } else if (isEdit && selectedItem) {
        await updateOnboarding(selectedItem.id, {
          joiningDate,
          offerAcceptedDate: offerAcceptedDate || null,
          probationEndDate: probationEndDate || null,
          status: status || null,
          remarks: remarks.trim() || null,
        });
        toast.success("Onboarding updated successfully.");
      }
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to save onboarding record."
        : "Failed to save onboarding record.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleChecklistItem = async (
    itemId: number,
    nextCompleted: boolean,
  ) => {
    if (!detail || !isAdminOrHr) return;
    setTogglingItemId(itemId);
    try {
      const updated = await updateOnboardingChecklistItem(detail.id, itemId, {
        isCompleted: nextCompleted,
        remarks: null,
      });
      setDetail(updated);
      toast.success("Checklist item updated.");
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to update checklist item."
        : "Failed to update checklist item.";
      toast.error(msg);
    } finally {
      setTogglingItemId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">
            {isView
              ? "Onboarding Details"
              : isEdit
                ? "Update Onboarding"
                : "Initiate Onboarding"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {isView ? (
            isLoadingDetail ? (
              <div className="py-12 text-center text-slate-500">
                <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                Loading onboarding details...
              </div>
            ) : detail ? (
              <div className="space-y-5 text-sm">
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
                  <div>
                    <span className="block text-xs font-semibold uppercase text-slate-400">
                      Employee
                    </span>
                    <p className="mt-0.5 font-semibold text-slate-800">
                      {detail.employeeName} ({detail.employeeCode})
                    </p>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold uppercase text-slate-400">
                      Department / Designation
                    </span>
                    <p className="mt-0.5 text-slate-700">
                      {[detail.departmentName, detail.designationName]
                        .filter(Boolean)
                        .join(" - ") || "-"}
                    </p>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold uppercase text-slate-400">
                      Joining Date
                    </span>
                    <p className="mt-0.5 text-slate-700">
                      {toInputDate(detail.joiningDate)}
                    </p>
                  </div>
                  <div>
                    <span className="block text-xs font-semibold uppercase text-slate-400">
                      Status & Progress
                    </span>
                    <p className="mt-0.5 font-semibold text-[#153E63]">
                      {detail.status} ({detail.completedChecklistItems}/
                      {detail.totalChecklistItems} - {detail.progress}%)
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Onboarding Checklist ({detail.checklistItems.length})
                  </h4>
                  {detail.checklistItems.length === 0 ? (
                    <p className="rounded-xl border border-slate-200 p-4 text-center text-slate-500">
                      No checklist items assigned.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                      {detail.checklistItems.map((ci) => (
                        <div
                          key={ci.id}
                          className="flex items-start justify-between gap-3 p-3.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-800">
                                {ci.checklistName}
                              </span>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {ci.category}
                              </span>
                              {ci.isMandatory && (
                                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
                                  Mandatory
                                </span>
                              )}
                            </div>
                            {ci.description && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {ci.description}
                              </p>
                            )}
                          </div>
                          {isAdminOrHr && (
                            <button
                              type="button"
                              disabled={togglingItemId === ci.id}
                              onClick={() =>
                                handleToggleChecklistItem(ci.id, !ci.isCompleted)
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                                ci.isCompleted
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              {togglingItemId === ci.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : ci.isCompleted ? (
                                <CheckSquare className="h-3.5 w-3.5" />
                              ) : (
                                <Square className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {ci.isCompleted ? "Completed" : "Mark Done"}
                              </span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-slate-500">
                Could not load onboarding details.
              </p>
            )
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {mode === "initiate" ? (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Employee <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={employeeID}
                      onChange={(e) => setEmployeeID(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                    >
                      <option value={0}>Select Employee</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.fullName}
                        </option>
                      ))}
                    </select>
                    {errors.employeeID && (
                      <p className="mt-1 text-xs text-rose-600">
                        {errors.employeeID}
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Joining Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                  {errors.joiningDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.joiningDate}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Offer Accepted Date
                  </label>
                  <input
                    type="date"
                    value={offerAcceptedDate}
                    onChange={(e) => setOfferAcceptedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Probation End Date
                  </label>
                  <input
                    type="date"
                    value={probationEndDate}
                    onChange={(e) => setProbationEndDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                </div>
              </div>

              {mode === "initiate" && checklists.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Onboarding Checklist Items
                  </label>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3">
                    {checklists.map((cl) => (
                      <label
                        key={cl.id}
                        className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedChecklistIds.includes(cl.id)}
                          onChange={() => toggleChecklistSelection(cl.id)}
                          className="h-4 w-4 rounded border-slate-300 text-[#153E63] focus:ring-[#153E63]"
                        />
                        <span className="font-medium">{cl.checklistName}</span>
                        {cl.category && (
                          <span className="text-xs text-slate-400">
                            ({cl.category})
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Remarks
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional remarks..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {isSaving
                    ? "Saving..."
                    : isEdit
                      ? "Update Onboarding"
                      : "Initiate"}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default OnboardingModal;

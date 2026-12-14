import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  createEmployeeStatutory,
  updateEmployeeStatutoryByEmployeeId,
  type StatutoryDetails,
  type UpdateStatutoryPayload,
} from "./Services/EmployeeStatutoryMasterService";
import { type EmployeeSelectItem } from "../../../Services/MasterDataService";

export type EmployeeStatutoryModalMode = "add" | "edit" | "view";

interface EmployeeStatutoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employees: EmployeeSelectItem[];
  selectedEmployeeId: number | null;
  statutoryDetails: StatutoryDetails | null;
  mode: EmployeeStatutoryModalMode;
}

const EmployeeStatutoryModal: React.FC<EmployeeStatutoryModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  employees,
  selectedEmployeeId,
  statutoryDetails,
  mode,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [employeeId, setEmployeeId] = useState<string>("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [uanNo, setUanNo] = useState("");
  const [pfNo, setPfNo] = useState("");
  const [esiNo, setEsiNo] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setEmployeeId(selectedEmployeeId !== null ? String(selectedEmployeeId) : "");
    if (statutoryDetails) {
      setAadhaarNumber(statutoryDetails.aadhaarNumber || "");
      setPanNumber(statutoryDetails.panNumber || "");
      setUanNo(statutoryDetails.uanNo || "");
      setPfNo(statutoryDetails.pfNo || "");
      setEsiNo(statutoryDetails.esiNo || "");
    } else {
      setAadhaarNumber("");
      setPanNumber("");
      setUanNo("");
      setPfNo("");
      setEsiNo("");
    }
  }, [isOpen, selectedEmployeeId, statutoryDetails]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!employeeId) {
      nextErrors.employeeId = "Employee is required.";
    }
    const cleanAadhaar = aadhaarNumber.trim();
    if (!cleanAadhaar) {
      nextErrors.aadhaarNumber = "Aadhaar number is required.";
    } else if (!/^\d{12}$/.test(cleanAadhaar)) {
      nextErrors.aadhaarNumber = "Aadhaar number must be 12 digits.";
    }

    const cleanPan = panNumber.trim().toUpperCase();
    if (!cleanPan) {
      nextErrors.panNumber = "PAN number is required.";
    } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
      nextErrors.panNumber = "PAN number must be 10 characters (e.g., ABCDE1234F).";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    const targetEmployeeId = Number(employeeId);
    setIsSubmitting(true);
    try {
      if (isEdit && statutoryDetails) {
        const updatePayload: UpdateStatutoryPayload = {
          aadhaarNumber: aadhaarNumber.trim(),
          panNumber: panNumber.trim().toUpperCase(),
        };
        if (uanNo.trim()) updatePayload.uanNo = uanNo.trim();
        if (pfNo.trim()) updatePayload.pfNo = pfNo.trim();
        if (esiNo.trim()) updatePayload.esiNo = esiNo.trim();

        await updateEmployeeStatutoryByEmployeeId(targetEmployeeId, updatePayload);
        toast.success("Employee statutory details updated successfully.");
      } else {
        await createEmployeeStatutory({
          employeeID: targetEmployeeId,
          aadhaarNumber: aadhaarNumber.trim(),
          panNumber: panNumber.trim().toUpperCase(),
          uanNo: uanNo.trim() || null,
          pfNo: pfNo.trim() || null,
          esiNo: esiNo.trim() || null,
          isDeleted: false,
        });
        toast.success("Employee statutory details saved successfully.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to save statutory details."
        : err instanceof Error
          ? err.message
          : "Failed to save statutory details.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalTitle = isView
    ? "View Employee Statutory Details"
    : isEdit
      ? "Edit Employee Statutory Details"
      : "Add Employee Statutory Details";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">{modalTitle}</h3>
              <p className="text-xs text-slate-500">
                Manage Aadhaar, PAN, UAN, PF, and ESI statutory identifiers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Employee <span className="text-red-500">*</span>
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              disabled={isView || isEdit || selectedEmployeeId !== null}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
            >
              <option value="">Select Employee</option>
              {employees.map((emp) => (
                <option key={emp.id} value={String(emp.id)}>
                  {emp.fullName}
                  {emp.employeeCode ? ` (${emp.employeeCode})` : ""}
                </option>
              ))}
            </select>
            {errors.employeeId && (
              <p className="mt-1 text-xs font-medium text-red-500">
                {errors.employeeId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Aadhaar Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                maxLength={12}
                value={aadhaarNumber}
                onChange={(e) => setAadhaarNumber(e.target.value)}
                disabled={isView}
                placeholder="12-digit Aadhaar"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
              {errors.aadhaarNumber && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.aadhaarNumber}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                PAN Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                maxLength={10}
                value={panNumber}
                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                disabled={isView}
                placeholder="ABCDE1234F"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm uppercase text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
              {errors.panNumber && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.panNumber}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                UAN No
              </label>
              <input
                type="text"
                value={uanNo}
                onChange={(e) => setUanNo(e.target.value)}
                disabled={isView}
                placeholder="UAN Number"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                PF No
              </label>
              <input
                type="text"
                value={pfNo}
                onChange={(e) => setPfNo(e.target.value)}
                disabled={isView}
                placeholder="PF Number"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                ESI No
              </label>
              <input
                type="text"
                value={esiNo}
                onChange={(e) => setEsiNo(e.target.value)}
                disabled={isView}
                placeholder="ESI Number"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#10304d] disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isEdit ? "Update Details" : "Save Details"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmployeeStatutoryModal;

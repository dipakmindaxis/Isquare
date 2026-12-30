import React, { useEffect, useState } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createCompanyProfile,
  updateCompanyProfile,
  type CompanyProfileItem,
  type CompanyProfilePayload,
} from "./Services/CompanyProfileService";

export type CompanyProfileModalMode = "add" | "edit" | "view";

interface CompanyProfileModalProps {
  isOpen: boolean;
  mode: CompanyProfileModalMode;
  selectedItem: CompanyProfileItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const TAN_REGEX = /^[A-Z]{4}[0-9]{5}[A-Z]$/;

interface FormErrors {
  companyName: string;
  pan: string;
  tan: string;
  signatoryName: string;
  signatoryDesignation: string;
  address: string;
  citTdsAddress: string;
}

const EMPTY_ERRORS: FormErrors = {
  companyName: "",
  pan: "",
  tan: "",
  signatoryName: "",
  signatoryDesignation: "",
  address: "",
  citTdsAddress: "",
};

const CompanyProfileModal: React.FC<CompanyProfileModalProps> = ({
  isOpen,
  mode,
  selectedItem,
  onClose,
  onSuccess,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [companyName, setCompanyName] = useState<string>("");
  const [pan, setPan] = useState<string>("");
  const [tan, setTan] = useState<string>("");
  const [signatoryName, setSignatoryName] = useState<string>("");
  const [signatoryDesignation, setSignatoryDesignation] = useState<string>("");
  const [address, setAddress] = useState<string>("");
  const [citTdsAddress, setCitTdsAddress] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errors, setErrors] = useState<FormErrors>(EMPTY_ERRORS);

  useEffect(() => {
    if (!isOpen) return;
    setErrors(EMPTY_ERRORS);
    if ((isEdit || isView) && selectedItem) {
      setCompanyName(selectedItem.companyName || "");
      setPan(selectedItem.pan || "");
      setTan(selectedItem.tan || "");
      setSignatoryName(selectedItem.signatoryName || "");
      setSignatoryDesignation(selectedItem.signatoryDesignation || "");
      setAddress(selectedItem.address || "");
      setCitTdsAddress(selectedItem.citTdsAddress || "");
    } else {
      setCompanyName("");
      setPan("");
      setTan("");
      setSignatoryName("");
      setSignatoryDesignation("");
      setAddress("");
      setCitTdsAddress("");
    }
  }, [isOpen, isEdit, isView, selectedItem]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: FormErrors = { ...EMPTY_ERRORS };
    const cleanCompany = companyName.trim();
    const cleanPan = pan.trim().toUpperCase();
    const cleanTan = tan.trim().toUpperCase();
    const cleanSignatoryName = signatoryName.trim();
    const cleanSignatoryDesignation = signatoryDesignation.trim();
    const cleanAddress = address.trim();
    const cleanCitTdsAddress = citTdsAddress.trim();

    if (!cleanCompany) {
      nextErrors.companyName = "Company name is required.";
    }
    if (!cleanPan) {
      nextErrors.pan = "PAN is required.";
    } else if (!PAN_REGEX.test(cleanPan)) {
      nextErrors.pan = "PAN must be 10 characters (e.g. AAAAA0000A).";
    }
    if (!cleanTan) {
      nextErrors.tan = "TAN is required.";
    } else if (!TAN_REGEX.test(cleanTan)) {
      nextErrors.tan = "TAN must be 10 characters (e.g. AAAA00000A).";
    }
    if (!cleanSignatoryName) {
      nextErrors.signatoryName = "Signatory name is required.";
    }
    if (!cleanSignatoryDesignation) {
      nextErrors.signatoryDesignation = "Signatory designation is required.";
    }
    if (!cleanAddress) {
      nextErrors.address = "Company address is required.";
    }
    if (!cleanCitTdsAddress) {
      nextErrors.citTdsAddress = "CIT (TDS) address is required.";
    }

    setErrors(nextErrors);
    return Object.values(nextErrors).every((msg) => msg === "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    const payload: CompanyProfilePayload = {
      ...(isEdit && selectedItem
        ? { companyProfileId: selectedItem.companyProfileId }
        : {}),
      companyName: companyName.trim(),
      pan: pan.trim().toUpperCase(),
      tan: tan.trim().toUpperCase(),
      signatoryName: signatoryName.trim(),
      signatoryDesignation: signatoryDesignation.trim(),
      address: address.trim(),
      citTdsAddress: citTdsAddress.trim(),
      isDefault: isEdit && selectedItem ? selectedItem.isDefault : false,
      isActive: isEdit && selectedItem ? selectedItem.isActive : true,
      isDeleted: false,
    };

    setIsSaving(true);
    try {
      if (isEdit && selectedItem) {
        const res = await updateCompanyProfile(
          selectedItem.companyProfileId,
          payload,
        );
        toast.success(res.message);
      } else {
        await createCompanyProfile(payload);
        toast.success("Company profile created successfully.");
      }
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{
        message?: string;
        Message?: string;
        title?: string;
      }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.Message ||
          err.response?.data?.title ||
          "Failed to save company profile."
        : "Failed to save company profile.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <h3 className="text-xl font-bold text-[#153E63]">
              {isView
                ? "View Company Profile"
                : isEdit
                  ? "Edit Company Profile"
                  : "Add Company Profile"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {isView
                ? "Organization statutory profile details"
                : isEdit
                  ? "Update organization statutory profile"
                  : "Register a new organization statutory profile"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Company Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={isView}
                maxLength={200}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Enter Company Name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
              {errors.companyName && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.companyName}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                PAN <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={isView}
                maxLength={10}
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                placeholder="ENTER PAN"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
              {errors.pan && (
                <p className="mt-1 text-xs text-rose-600">{errors.pan}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                TAN <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={isView}
                maxLength={10}
                value={tan}
                onChange={(e) => setTan(e.target.value.toUpperCase())}
                placeholder="ENTER TAN"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
              {errors.tan && (
                <p className="mt-1 text-xs text-rose-600">{errors.tan}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Signatory Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={isView}
                maxLength={150}
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                placeholder="Enter Signatory Name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
              {errors.signatoryName && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.signatoryName}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Signatory Designation <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={isView}
                maxLength={150}
                value={signatoryDesignation}
                onChange={(e) => setSignatoryDesignation(e.target.value)}
                placeholder="Enter Signatory Designation"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
              {errors.signatoryDesignation && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.signatoryDesignation}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Company Address <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                disabled={isView}
                maxLength={500}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter Address"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
              {errors.address && (
                <p className="mt-1 text-xs text-rose-600">{errors.address}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                CIT (TDS) Address <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                disabled={isView}
                maxLength={500}
                value={citTdsAddress}
                onChange={(e) => setCitTdsAddress(e.target.value)}
                placeholder="Enter CIT (TDS) Address"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
              {errors.citTdsAddress && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.citTdsAddress}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {isSaving
                    ? "Saving..."
                    : isEdit
                      ? "Update Profile"
                      : "Save Profile"}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default CompanyProfileModal;

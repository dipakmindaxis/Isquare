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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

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
  const [legalName, setLegalName] = useState<string>("");
  const [gstin, setGstin] = useState<string>("");
  const [pan, setPan] = useState<string>("");
  const [address, setAddress] = useState<string>("");
  const [city, setCity] = useState<string>("");
  const [state, setState] = useState<string>("");
  const [pinCode, setPinCode] = useState<string>("");
  const [country, setCountry] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [website, setWebsite] = useState<string>("");
  const [logoPath, setLogoPath] = useState<string>("");
  const [bankName, setBankName] = useState<string>("");
  const [accountHolderName, setAccountHolderName] = useState<string>("");
  const [accountNumber, setAccountNumber] = useState<string>("");
  const [ifscCode, setIfscCode] = useState<string>("");
  const [branchName, setBranchName] = useState<string>("");
  const [accountType, setAccountType] = useState<string>("");
  const [isDefault, setIsDefault] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if ((isEdit || isView) && selectedItem) {
      setCompanyName(selectedItem.companyName || "");
      setLegalName(selectedItem.legalName || "");
      setGstin(selectedItem.gstin || "");
      setPan(selectedItem.pan || "");
      setAddress(selectedItem.address || "");
      setCity(selectedItem.city || "");
      setState(selectedItem.state || "");
      setPinCode(selectedItem.pinCode || "");
      setCountry(selectedItem.country || "");
      setEmail(selectedItem.email || "");
      setPhone(selectedItem.phone || "");
      setWebsite(selectedItem.website || "");
      setLogoPath(selectedItem.logoPath || "");
      setBankName(selectedItem.bankName || "");
      setAccountHolderName(selectedItem.accountHolderName || "");
      setAccountNumber(selectedItem.accountNumber || "");
      setIfscCode(selectedItem.ifscCode || "");
      setBranchName(selectedItem.branchName || "");
      setAccountType(selectedItem.accountType || "");
      setIsDefault(Boolean(selectedItem.isDefault));
      setIsActive(Boolean(selectedItem.isActive));
    } else {
      setCompanyName("");
      setLegalName("");
      setGstin("");
      setPan("");
      setAddress("");
      setCity("");
      setState("");
      setPinCode("");
      setCountry("");
      setEmail("");
      setPhone("");
      setWebsite("");
      setLogoPath("");
      setBankName("");
      setAccountHolderName("");
      setAccountNumber("");
      setIfscCode("");
      setBranchName("");
      setAccountType("");
      setIsDefault(false);
      setIsActive(true);
    }
  }, [isOpen, isEdit, isView, selectedItem]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!companyName.trim()) {
      nextErrors.companyName = "Company name is required.";
    }
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (pan.trim() && !PAN_REGEX.test(pan.trim().toUpperCase())) {
      nextErrors.pan = "PAN must be 10 characters (e.g. AAAAA0000A).";
    }
    if (gstin.trim() && !GSTIN_REGEX.test(gstin.trim().toUpperCase())) {
      nextErrors.gstin = "GSTIN must be 15 valid characters.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    const payload: CompanyProfilePayload = {
      ...(isEdit && selectedItem
        ? { companyProfileId: selectedItem.companyProfileId }
        : {}),
      companyName: companyName.trim(),
      legalName: legalName.trim() || null,
      gstin: gstin.trim().toUpperCase() || null,
      pan: pan.trim().toUpperCase() || null,
      address: address.trim() || null,
      city: city.trim() || null,
      state: state.trim() || null,
      pinCode: pinCode.trim() || null,
      country: country.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      website: website.trim() || null,
      logoPath: logoPath.trim() || null,
      bankName: bankName.trim() || null,
      accountHolderName: accountHolderName.trim() || null,
      accountNumber: accountNumber.trim() || null,
      ifscCode: ifscCode.trim().toUpperCase() || null,
      branchName: branchName.trim() || null,
      accountType: accountType.trim() || null,
      isDefault,
      isActive,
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

  const renderField = (
    label: string,
    value: string,
    setter: (v: string) => void,
    options?: {
      required?: boolean;
      maxLength?: number;
      placeholder?: string;
      errorKey?: string;
      uppercase?: boolean;
    },
  ) => (
    <div>
      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
        {label} {options?.required && <span className="text-rose-500">*</span>}
      </label>
      <input
        type="text"
        disabled={isView}
        maxLength={options?.maxLength}
        value={value}
        onChange={(e) =>
          setter(options?.uppercase ? e.target.value.toUpperCase() : e.target.value)
        }
        placeholder={options?.placeholder || ""}
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] disabled:bg-slate-50"
      />
      {options?.errorKey && errors[options.errorKey] && (
        <p className="mt-1 text-xs text-rose-600">{errors[options.errorKey]}</p>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">
            {isView
              ? "View Company Profile"
              : isEdit
                ? "Edit Company Profile"
                : "Add Company Profile"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          <div>
            <h4 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-[#153E63]">
              Company & Registration Details
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {renderField("Company Name", companyName, setCompanyName, {
                required: true,
                maxLength: 200,
                placeholder: "Enter company name",
                errorKey: "companyName",
              })}
              {renderField("Legal Name", legalName, setLegalName, {
                maxLength: 100,
                placeholder: "Legal entity name",
              })}
              {renderField("GSTIN", gstin, setGstin, {
                maxLength: 30,
                placeholder: "15-digit GSTIN",
                errorKey: "gstin",
                uppercase: true,
              })}
              {renderField("PAN", pan, setPan, {
                maxLength: 20,
                placeholder: "10-character PAN",
                errorKey: "pan",
                uppercase: true,
              })}
              {renderField("Email", email, setEmail, {
                maxLength: 150,
                placeholder: "company@domain.com",
                errorKey: "email",
              })}
              {renderField("Phone", phone, setPhone, {
                maxLength: 20,
                placeholder: "+91 ...",
              })}
              {renderField("Website", website, setWebsite, {
                maxLength: 500,
                placeholder: "https://...",
              })}
              {renderField("Logo Path / URL", logoPath, setLogoPath, {
                maxLength: 500,
                placeholder: "/uploads/logo.png",
              })}
            </div>
          </div>

          <div>
            <h4 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-[#153E63]">
              Address Details
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Address
                </label>
                <textarea
                  rows={2}
                  disabled={isView}
                  maxLength={500}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Registered office address"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] disabled:bg-slate-50"
                />
              </div>
              {renderField("City", city, setCity, { maxLength: 100 })}
              {renderField("State", state, setState, { maxLength: 100 })}
              {renderField("PIN Code", pinCode, setPinCode, { maxLength: 10 })}
              {renderField("Country", country, setCountry, { maxLength: 100 })}
            </div>
          </div>

          <div>
            <h4 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-[#153E63]">
              Bank Details
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {renderField("Bank Name", bankName, setBankName, { maxLength: 150 })}
              {renderField(
                "Account Holder Name",
                accountHolderName,
                setAccountHolderName,
                { maxLength: 150 },
              )}
              {renderField("Account Number", accountNumber, setAccountNumber, {
                maxLength: 50,
              })}
              {renderField("IFSC Code", ifscCode, setIfscCode, {
                maxLength: 20,
                uppercase: true,
              })}
              {renderField("Branch Name", branchName, setBranchName, {
                maxLength: 150,
              })}
              {renderField("Account Type", accountType, setAccountType, {
                maxLength: 30,
                placeholder: "Current / Savings",
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={isView}
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#153E63]"
              />
              <span>Default Company Profile</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={isView}
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#153E63]"
              />
              <span>Active</span>
            </label>
          </div>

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

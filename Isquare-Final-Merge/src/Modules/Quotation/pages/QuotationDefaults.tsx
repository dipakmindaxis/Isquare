import React, { useState, useEffect } from "react";
import axios from "axios";
import { Save, RefreshCw, Sliders } from "lucide-react";
import { toast } from "sonner";
import {
  quotationDefaultService,
  masterDataService,
} from "../services/quotationService";
import type { QuotationDefault } from "../models/quotationModels";
import type { PaymentTerm } from "../../RSM/Pages/Recruitment/PaymentTerm/Services/PaymentTermService";
import { SearchableSelect } from "../../../Components/Common/SearchableSelect";

export const QuotationDefaults: React.FC = () => {
  const [defaults, setDefaults] = useState<QuotationDefault | null>(null);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Form State
  const [defaultDeliveryPeriod, setDefaultDeliveryPeriod] = useState<string>("1–2 Weeks");
  const [paymentTermId, setPaymentTermId] = useState<number | null>(null);
  const [standardWarranty, setStandardWarranty] = useState<string>("1 Year Standard");
  const [quotationValidity, setQuotationValidity] = useState<string>("30 Days");
  const [standardTermsAndConditions, setStandardTermsAndConditions] = useState<string>(
    [
      "1. Delivery Schedule: 1–2 Weeks",
      "2. Payment Terms: 100% Against Proforma Invoice",
      "3. Freight: Extra at Actual",
      "4. Transit Insurance: In Your Scope",
      "5. Offer Validity: 30 Days",
      "6. Taxes: Extra at Actual",
    ].join("\n")
  );
  const [companyName, setCompanyName] = useState<string>(
    "ISQUARE SAFETY EQUIPMENTS PRIVATE LIMITED"
  );
  const [companyAddress, setCompanyAddress] = useState<string>(
    "Sr. No. 434/4A, Office B1/13, Goyal Residency B, Kasarwadi, Pune – 411034, Maharashtra, India."
  );
  const [contactNumber1, setContactNumber1] = useState<string>("8484879312");
  const [contactNumber2, setContactNumber2] = useState<string>("8484879313");
  const [email, setEmail] = useState<string>("sales@isquaresafety.com");
  const [gstNumber, setGstNumber] = useState<string>("27AAFCI1067H1ZM");
  const [panNumber, setPanNumber] = useState<string>("AAFCI1067H");

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [defaultsData, terms] = await Promise.all([
        quotationDefaultService.getDefault(),
        masterDataService.getPaymentTerms(),
      ]);

      setPaymentTerms(terms);

      if (defaultsData) {
        setDefaults(defaultsData);
        if (defaultsData.defaultDeliveryPeriod) setDefaultDeliveryPeriod(defaultsData.defaultDeliveryPeriod);
        if (defaultsData.paymentTermId) setPaymentTermId(defaultsData.paymentTermId);
        if (defaultsData.standardWarranty) setStandardWarranty(defaultsData.standardWarranty);
        if (defaultsData.quotationValidity) setQuotationValidity(defaultsData.quotationValidity);
        if (defaultsData.standardTermsAndConditions) setStandardTermsAndConditions(defaultsData.standardTermsAndConditions);
        setCompanyName(
          defaultsData.companyName?.trim() || "ISQUARE SAFETY EQUIPMENTS PRIVATE LIMITED"
        );
        setCompanyAddress(
          defaultsData.companyAddress?.trim() ||
            "Sr. No. 434/4A, Office B1/13, Goyal Residency B, Kasarwadi, Pune – 411034, Maharashtra, India."
        );
        setContactNumber1(defaultsData.contactNumber1?.trim() || "8484879312");
        setContactNumber2(defaultsData.contactNumber2?.trim() || "8484879313");
        setEmail(defaultsData.email?.trim() || "sales@isquaresafety.com");
        setGstNumber(defaultsData.gstNumber?.trim() || "27AAFCI1067H1ZM");
        setPanNumber(defaultsData.panNumber?.trim() || "AAFCI1067H");
      } else if (terms.length > 0) {
        setPaymentTermId(terms[0].paymentTermId);
      }
    } catch (e) {
      console.error("Failed to load quotation defaults:", e);
      toast.error("Failed to fetch quotation defaults from API");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedEmail = email.trim();
    const trimmedContact1 = contactNumber1.trim();
    const trimmedContact2 = contactNumber2.trim();
    const trimmedGst = gstNumber.trim().toUpperCase();
    const trimmedPan = panNumber.trim().toUpperCase();

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast.error("Please enter a valid Email ID.");
      return;
    }

    if (trimmedContact1 && !/^\+?[0-9\s-]{7,20}$/.test(trimmedContact1)) {
      toast.error("Please enter a valid Contact Number 1.");
      return;
    }

    if (trimmedContact2 && !/^\+?[0-9\s-]{7,20}$/.test(trimmedContact2)) {
      toast.error("Please enter a valid Contact Number 2.");
      return;
    }

    if (
      trimmedGst &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(trimmedGst)
    ) {
      toast.error("Please enter a valid 15-character GSTIN Number.");
      return;
    }

    if (trimmedPan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(trimmedPan)) {
      toast.error("Please enter a valid 10-character PAN Number (e.g. AAFCI1067H).");
      return;
    }

    setIsSaving(true);
    try {
      const payload: Partial<QuotationDefault> = {
        defaultDeliveryPeriod,
        paymentTermId: paymentTermId || null,
        standardWarranty,
        quotationValidity,
        standardTermsAndConditions,
        companyName: companyName.trim(),
        companyAddress: companyAddress.trim(),
        contactNumber1: trimmedContact1,
        contactNumber2: trimmedContact2,
        email: trimmedEmail,
        gstNumber: trimmedGst,
        panNumber: trimmedPan,
        isActive: true,
        isDeleted: false,
      };

      if (defaults && defaults.quotationDefaultId > 0) {
        await quotationDefaultService.update(defaults.quotationDefaultId, {
          ...payload,
          quotationDefaultId: defaults.quotationDefaultId,
        });
        setDefaults({
          ...defaults,
          ...payload,
          quotationDefaultId: defaults.quotationDefaultId,
        });
        toast.success("Quotation defaults updated successfully");
      } else {
        const created = await quotationDefaultService.create(payload);
        setDefaults(created);
        toast.success("Quotation defaults saved successfully");
      }
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; Message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.Message ||
          err.response?.data?.title ||
          "Failed to save quotation defaults to database"
        : "Failed to save quotation defaults to database";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 md:p-6 bg-[#F5F7F5] min-h-full space-y-6">
      {/* Top Header Card matching Customer Master */}
      <div className="bg-white rounded-xl p-4 md:p-5 border border-gray-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-orange-50 border border-[#FF7900]/30 text-[#FF7900] rounded-xl flex items-center justify-center shrink-0 shadow-xs">
            <Sliders size={24} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#00234a] tracking-tight">
              Quotation Defaults
            </h1>
          </div>
        </div>
      </div>

      {/* Section Title & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
          Proposal Defaults
        </h2>

        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-xs transition hover:bg-slate-50 cursor-pointer"
          title="Reload defaults"
        >
          <RefreshCw size={14} className="text-[#FF7900]" />
          <span>Refresh</span>
        </button>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-gray-400 font-medium bg-white rounded-2xl border border-gray-200 shadow-xs">
          Loading default configuration from API...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Commercial Defaults Section */}
          <div className="space-y-5 rounded-xl border border-gray-200 bg-white p-5 sm:p-6 shadow-xs">
            <div className="border-b border-gray-200 pb-3 flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest bg-orange-50 text-[#FF7900] border border-[#FF7900]/20">
                Section 1
              </span>
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
                Standard Delivery &amp; Commercial Terms
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Default Delivery Period <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={defaultDeliveryPeriod}
                  onChange={(e) => setDefaultDeliveryPeriod(e.target.value)}
                  placeholder="e.g. 2-3 Weeks"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Default Payment Term
                </label>
                <SearchableSelect
                  value={paymentTermId || ""}
                  onChange={(val) =>
                    setPaymentTermId(val ? parseInt(String(val), 10) : null)
                  }
                  options={paymentTerms.map((pt) => ({
                    value: pt.paymentTermId,
                    label: `${pt.paymentTermName} (${pt.paymentTermCode})`,
                  }))}
                  placeholder="Select Payment Term..."
                  className="text-sm text-gray-800"
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Quotation Validity <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={quotationValidity}
                  onChange={(e) => setQuotationValidity(e.target.value)}
                  placeholder="e.g. 30 Days"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Standard Terms &amp; Conditions
              </label>
              <textarea
                rows={4}
                value={standardTermsAndConditions}
                onChange={(e) => setStandardTermsAndConditions(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-3 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>
          </div>

          {/* Default Company Information Section */}
          <div className="space-y-5 rounded-xl border border-gray-200 bg-white p-5 sm:p-6 shadow-xs">
            <div className="border-b border-gray-200 pb-3 flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest bg-orange-50 text-[#FF7900] border border-[#FF7900]/20">
                Section 2
              </span>
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
                Default Company Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Company Name
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Enter company name"
                  maxLength={200}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Company Address
                </label>
                <input
                  type="text"
                  value={companyAddress}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                  placeholder="Enter full company address"
                  maxLength={500}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Contact Number 1
                </label>
                <input
                  type="text"
                  value={contactNumber1}
                  onChange={(e) => setContactNumber1(e.target.value)}
                  placeholder="e.g. +91 8484879312"
                  maxLength={30}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Contact Number 2
                </label>
                <input
                  type="text"
                  value={contactNumber2}
                  onChange={(e) => setContactNumber2(e.target.value)}
                  placeholder="e.g. +91 8484879313"
                  maxLength={30}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  Email ID
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. sales@isquaresafety.com"
                  maxLength={150}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  GSTIN Number
                </label>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. 27AAFCI1067H1ZM"
                  maxLength={15}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                  PAN Number
                </label>
                <input
                  type="text"
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. AAFCI1067H"
                  maxLength={10}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-[#00234a] hover:bg-[#FF7900] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(0,35,74,0.18)] transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
            >
              <Save size={15} />
              <span>{isSaving ? "Saving Defaults..." : "Save Quotation Defaults"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default QuotationDefaults;


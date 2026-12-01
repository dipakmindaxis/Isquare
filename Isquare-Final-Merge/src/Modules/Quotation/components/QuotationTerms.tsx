import React, { useState, useEffect } from "react";
import type { PaymentTerm } from "../../RSM/Pages/Recruitment/PaymentTerm/Services/PaymentTermService";
import { FileText, MessageSquareQuote } from "lucide-react";

export interface GeneralTermItem {
  key: string;
  label: string;
  defaultValue: string;
}

export const FIXED_GENERAL_TERMS: GeneralTermItem[] = [
  { key: "deliverySchedule", label: "Delivery Schedule", defaultValue: "1–2 Weeks" },
  { key: "paymentTerms", label: "Payment Terms", defaultValue: "100% Against Proforma Invoice" },
  { key: "freight", label: "Freight", defaultValue: "Extra at Actual" },
  { key: "transitInsurance", label: "Transit Insurance", defaultValue: "In Your Scope" },
  { key: "offerValidity", label: "Offer Validity", defaultValue: "30 Days" },
  { key: "taxes", label: "Taxes", defaultValue: "Extra at Actual" },
];

export function parseGeneralTerms(rawText?: string | null): Record<string, string> {
  const result: Record<string, string> = {
    deliverySchedule: "1–2 Weeks",
    paymentTerms: "100% Against Proforma Invoice",
    freight: "Extra at Actual",
    transitInsurance: "In Your Scope",
    offerValidity: "30 Days",
    taxes: "Extra at Actual",
  };

  if (!rawText || !rawText.trim()) return result;

  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    const clean = line.replace(/^\d+[\.\)]\s*/, "").trim();
    const colonIdx = clean.indexOf(":");
    if (colonIdx > 0) {
      const label = clean.substring(0, colonIdx).trim().toLowerCase();
      const value = clean.substring(colonIdx + 1).trim();
      if (label.includes("delivery")) result.deliverySchedule = value;
      else if (label.includes("payment")) result.paymentTerms = value;
      else if (label.includes("freight")) result.freight = value;
      else if (label.includes("insurance")) result.transitInsurance = value;
      else if (label.includes("validity")) result.offerValidity = value;
      else if (label.includes("tax")) result.taxes = value;
    }
  }

  return result;
}

export function formatGeneralTerms(terms: Record<string, string>): string {
  return [
    `1. Delivery Schedule: ${terms.deliverySchedule || "1–2 Weeks"}`,
    `2. Payment Terms: ${terms.paymentTerms || "100% Against Proforma Invoice"}`,
    `3. Freight: ${terms.freight || "Extra at Actual"}`,
    `4. Transit Insurance: ${terms.transitInsurance || "In Your Scope"}`,
    `5. Offer Validity: ${terms.offerValidity || "30 Days"}`,
    `6. Taxes: ${terms.taxes || "Extra at Actual"}`,
  ].join("\n");
}

interface QuotationTermsProps {
  subject?: string | null;
  greeting?: string | null;
  introduction?: string | null;
  deliveryPeriod?: string | null;
  paymentTermId?: number | null;
  paymentTermsList?: PaymentTerm[];
  warranty?: string | null;
  validity?: string | null;
  validUntil?: string | null;
  termsAndConditions?: string | null;
  closingMessage?: string | null;
  onLoadDefaults?: () => void;
  onChange: (fields: {
    subject?: string;
    greeting?: string;
    introduction?: string;
    termsAndConditions?: string;
    deliveryPeriod?: string;
    paymentTermId?: number;
    warranty?: string;
    validity?: string;
    validUntil?: string;
    closingMessage?: string;
  }) => void;
  disabled?: boolean;
}

export const QuotationTerms: React.FC<QuotationTermsProps> = ({
  subject = "Offer for PPP",
  greeting = "Dear Sir/Madam,",
  introduction = "We take pleasure in submitting our competitive offer for your requirement.",
  termsAndConditions = "",
  closingMessage = "Thanking you and anticipating your valued order which shall have our best and prompt attention at all times.",
  onChange,
  disabled = false,
}) => {
  const [termsState, setTermsState] = useState<Record<string, string>>(() =>
    parseGeneralTerms(termsAndConditions)
  );

  useEffect(() => {
    setTermsState(parseGeneralTerms(termsAndConditions));
  }, [termsAndConditions]);

  const handleTermValueChange = (key: string, value: string) => {
    const updated = { ...termsState, [key]: value };
    setTermsState(updated);
    const formatted = formatGeneralTerms(updated);
    onChange({
      termsAndConditions: formatted,
      ...(key === "deliverySchedule" ? { deliveryPeriod: value } : {}),
      ...(key === "offerValidity" ? { validity: value } : {}),
    });
  };

  return (
    <div className="space-y-6">
      {/* Proposal Letter Header: Subject (Editable), Greeting (Editable), and Introduction (Editable) */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <MessageSquareQuote size={16} className="text-[#FF7900]" />
          <h4 className="text-sm font-bold text-gray-900 tracking-tight">
            Proposal Letter &amp; Greeting
          </h4>
        </div>

        <div className="space-y-4">
          {/* Row 1: Subject (50%) & Greeting (50%) side by side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Subject (50% width) */}
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Subject
              </label>
              <input
                type="text"
                placeholder="Offer for PPP"
                value={subject ?? ""}
                onChange={(e) => onChange({ subject: e.target.value })}
                disabled={disabled}
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>

            {/* Greeting (50% width) */}
            <div>
              <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
                Greeting
              </label>
              <input
                type="text"
                placeholder="Dear Sir/Madam,"
                value={greeting ?? ""}
                onChange={(e) => onChange({ greeting: e.target.value })}
                disabled={disabled}
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
              />
            </div>
          </div>

          {/* Row 2: Introduction (100% full width) */}
          <div>
            <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
              Introduction
            </label>
            <textarea
              rows={2}
              placeholder="We take pleasure in submitting our competitive offer for your requirement."
              value={introduction ?? ""}
              onChange={(e) => onChange({ introduction: e.target.value })}
              disabled={disabled}
              className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs resize-none"
            />
          </div>
        </div>
      </div>

      {/* General Terms & Conditions Section */}
      <div className="pt-4 border-t border-gray-100 space-y-4">
        <div className="flex items-center gap-2">
          <FileText size={16} className="text-[#FF7900]" />
          <h4 className="text-sm font-bold text-gray-900 tracking-tight uppercase">
            GENERAL TERMS &amp; CONDITIONS
          </h4>
        </div>

        {/* 6 Fixed Bold Labels with Editable Values in Clean Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {FIXED_GENERAL_TERMS.map((item, idx) => (
            <div
              key={item.key}
              className="bg-slate-50/70 border border-slate-200/90 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs hover:border-[#FF7900]/30 transition"
            >
              <div className="flex items-center gap-2 shrink-0 sm:min-w-[170px]">
                <span className="w-5 h-5 rounded-full bg-orange-100 text-[#FF7900] text-[11px] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="text-xs font-bold text-gray-900 tracking-wide select-none">
                  {item.label}:
                </span>
              </div>
              <div className="flex-1 w-full sm:w-auto">
                <input
                  type="text"
                  value={termsState[item.key] ?? item.defaultValue}
                  onChange={(e) => handleTermValueChange(item.key, e.target.value)}
                  disabled={disabled}
                  placeholder={item.defaultValue}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-2xs"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Closing Message Section */}
      <div className="pt-4 border-t border-gray-100 space-y-2">
        <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block mb-1.5">
          Closing Message
        </label>
        <textarea
          rows={2}
          placeholder="Thanking you and anticipating your valued order which shall have our best and prompt attention at all times."
          value={closingMessage ?? "Thanking you and anticipating your valued order which shall have our best and prompt attention at all times."}
          onChange={(e) => onChange({ closingMessage: e.target.value })}
          disabled={disabled}
          className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs resize-none"
        />
      </div>
    </div>
  );
};

export default QuotationTerms;

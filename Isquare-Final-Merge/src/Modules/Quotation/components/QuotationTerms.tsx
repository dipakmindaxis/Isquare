import React, { useState, useEffect, useRef } from "react";
import type { PaymentTerm } from "../../RSM/Pages/Recruitment/PaymentTerm/Services/PaymentTermService";
import { FileText, MessageSquareQuote, Plus, X } from "lucide-react";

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

export function parseAllGeneralTerms(rawText?: string | null): {
  fixed: Record<string, string>;
  custom: string[];
} {
  const fixed: Record<string, string> = {
    deliverySchedule: "1–2 Weeks",
    paymentTerms: "100% Against Proforma Invoice",
    freight: "Extra at Actual",
    transitInsurance: "In Your Scope",
    offerValidity: "30 Days",
    taxes: "Extra at Actual",
  };
  const custom: string[] = [];

  if (!rawText || !rawText.trim()) return { fixed, custom };

  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    const clean = line.replace(/^\d+[\.\)]\s*/, "").trim();
    if (!clean) continue;
    const colonIdx = clean.indexOf(":");
    if (colonIdx > 0) {
      const label = clean.substring(0, colonIdx).trim().toLowerCase();
      const value = clean.substring(colonIdx + 1).trim();
      if (label.includes("delivery")) { fixed.deliverySchedule = value; continue; }
      if (label.includes("payment")) { fixed.paymentTerms = value; continue; }
      if (label.includes("freight")) { fixed.freight = value; continue; }
      if (label.includes("insurance")) { fixed.transitInsurance = value; continue; }
      if (label.includes("validity")) { fixed.offerValidity = value; continue; }
      if (label.includes("tax")) { fixed.taxes = value; continue; }
    }
    custom.push(clean);
  }

  return { fixed, custom };
}

export function parseGeneralTerms(rawText?: string | null): Record<string, string> {
  return parseAllGeneralTerms(rawText).fixed;
}

export function formatGeneralTerms(
  terms: Record<string, string>,
  customTerms: string[] = []
): string {
  const fixedLines = [
    `1. Delivery Schedule: ${terms.deliverySchedule ?? "1–2 Weeks"}`,
    `2. Payment Terms: ${terms.paymentTerms ?? "100% Against Proforma Invoice"}`,
    `3. Freight: ${terms.freight ?? "Extra at Actual"}`,
    `4. Transit Insurance: ${terms.transitInsurance ?? "In Your Scope"}`,
    `5. Offer Validity: ${terms.offerValidity ?? "30 Days"}`,
    `6. Taxes: ${terms.taxes ?? "Extra at Actual"}`,
  ];
  const extraLines = customTerms
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t, idx) => `${fixedLines.length + idx + 1}. ${t}`);

  return [...fixedLines, ...extraLines].join("\n");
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
  const initialParsed = parseAllGeneralTerms(termsAndConditions);
  const [termsState, setTermsState] = useState<Record<string, string>>(initialParsed.fixed);
  const [customTerms, setCustomTerms] = useState<string[]>(initialParsed.custom);
  const lastEmittedRef = useRef<string | null>(null);
  const customInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (termsAndConditions === lastEmittedRef.current) return;
    const parsed = parseAllGeneralTerms(termsAndConditions);
    setTermsState(parsed.fixed);
    setCustomTerms(parsed.custom);
  }, [termsAndConditions]);

  const emitTerms = (nextFixed: Record<string, string>, nextCustom: string[], extraFields: Record<string, string> = {}) => {
    const formatted = formatGeneralTerms(nextFixed, nextCustom);
    lastEmittedRef.current = formatted;
    onChange({
      termsAndConditions: formatted,
      ...extraFields,
    });
  };

  const handleTermValueChange = (key: string, value: string) => {
    const updated = { ...termsState, [key]: value };
    setTermsState(updated);
    emitTerms(updated, customTerms, {
      ...(key === "deliverySchedule" ? { deliveryPeriod: value } : {}),
      ...(key === "offerValidity" ? { validity: value } : {}),
    });
  };

  const handleAddCustomTerm = () => {
    const nextCustom = [...customTerms, ""];
    setCustomTerms(nextCustom);
    setTimeout(() => {
      customInputRefs.current[nextCustom.length - 1]?.focus();
    }, 0);
  };

  const handleCustomTermChange = (index: number, value: string) => {
    const nextCustom = customTerms.map((item, idx) => (idx === index ? value : item));
    setCustomTerms(nextCustom);
    emitTerms(termsState, nextCustom);
  };

  const handleRemoveCustomTerm = (index: number) => {
    const nextCustom = customTerms.filter((_, idx) => idx !== index);
    setCustomTerms(nextCustom);
    emitTerms(termsState, nextCustom);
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

      {/* Commercial Terms & Conditions Section */}
      <div className="pt-4 border-t border-gray-100 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-[#FF7900]" />
            <h4 className="text-sm font-bold text-gray-900 tracking-tight">
              Commercial Terms &amp; Conditions
            </h4>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={handleAddCustomTerm}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-[#FF7900] bg-orange-50 hover:bg-orange-100 border border-orange-200 transition cursor-pointer"
            >
              <Plus size={13} />
              <span>Add Term</span>
            </button>
          )}
        </div>

        {/* Single Large Textarea-Style Box with Fixed Bold Labels (1-6) & Multiple Custom Terms (7, 8, 9...) */}
        <div
          className={`w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-800 shadow-xs transition min-h-[168px] ${
            disabled
              ? "bg-gray-50 cursor-not-allowed opacity-80"
              : "focus-within:border-[#FF7900] focus-within:ring-2 focus-within:ring-[#FF7900]/20"
          }`}
        >
          <div className="space-y-1">
            {FIXED_GENERAL_TERMS.map((item, idx) => (
              <div key={item.key} className="flex items-baseline leading-6">
                <span className="font-bold text-gray-900 shrink-0 select-none">
                  {idx + 1}. {item.label}:
                </span>
                <input
                  type="text"
                  value={termsState[item.key] ?? item.defaultValue}
                  onChange={(e) => handleTermValueChange(item.key, e.target.value)}
                  disabled={disabled}
                  placeholder={item.defaultValue}
                  aria-label={item.label}
                  className="ml-1.5 flex-1 min-w-0 bg-transparent border-0 p-0 text-sm text-gray-800 focus:outline-none focus:ring-0 disabled:cursor-not-allowed"
                />
              </div>
            ))}

            {customTerms.map((termValue, cIdx) => (
              <div key={`custom-${cIdx}`} className="flex items-baseline leading-6 group">
                <span className="font-bold text-gray-900 shrink-0 select-none">
                  {FIXED_GENERAL_TERMS.length + cIdx + 1}.
                </span>
                <input
                  ref={(el) => {
                    customInputRefs.current[cIdx] = el;
                  }}
                  type="text"
                  value={termValue}
                  onChange={(e) => handleCustomTermChange(cIdx, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !disabled) {
                      e.preventDefault();
                      handleAddCustomTerm();
                    }
                  }}
                  disabled={disabled}
                  placeholder="Enter additional term (e.g. Warranty: 1 Year Standard)"
                  aria-label={`Term ${FIXED_GENERAL_TERMS.length + cIdx + 1}`}
                  className="ml-1.5 flex-1 min-w-0 bg-transparent border-0 p-0 text-sm text-gray-800 focus:outline-none focus:ring-0 disabled:cursor-not-allowed"
                />
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomTerm(cIdx)}
                    title="Remove term"
                    className="ml-2 text-gray-400 hover:text-red-500 transition p-0.5 rounded cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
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

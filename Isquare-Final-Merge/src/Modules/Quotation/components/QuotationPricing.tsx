import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  IndianRupee,
} from "lucide-react";
import type { QuotationCharge } from "../models/quotationModels";
import { formatINR } from "../utils/quotationCalculations";
import { SearchableSelect } from "../../../Components/Common/SearchableSelect";

interface QuotationPricingProps {
  freightCharges: number;
  installationCharges: number;
  otherCharges: number;
  charges: QuotationCharge[];
  freightType?: string;
  installationType?: string;
  otherChargesDescription?: string;
  onChange: (fields: {
    freightCharges?: number;
    installationCharges?: number;
    otherCharges?: number;
    charges?: QuotationCharge[];
    freightType?: string;
    installationType?: string;
    otherChargesDescription?: string;
  }) => void;
  disabled?: boolean;
}

export const QuotationPricing: React.FC<QuotationPricingProps> = ({
  freightCharges = 0,
  installationCharges = 0,
  otherCharges = 0,
  charges = [],
  freightType = "",
  installationType = "",
  otherChargesDescription = "Standard Packaging & Handling",
  onChange,
  disabled = false,
}) => {
  // Local state to preserve custom numeric values when toggling between dropdown options
  const [selectedFreightType, setSelectedFreightType] = useState<string>(
    freightType || ""
  );
  const [lastCustomFreight, setLastCustomFreight] = useState<number>(
    freightCharges > 0 ? freightCharges : 1500
  );

  const [selectedInstallationType, setSelectedInstallationType] = useState<string>(
    installationType || ""
  );
  const [lastCustomInstallation, setLastCustomInstallation] = useState<number>(
    installationCharges > 0 ? installationCharges : 2500
  );

  const [otherDesc, setOtherDesc] = useState<string>(
    otherChargesDescription || "Standard Packaging & Handling"
  );

  // Synchronize when external props change
  useEffect(() => {
    setSelectedFreightType(freightType || "");
    if (freightCharges > 0) {
      setLastCustomFreight(freightCharges);
    }
  }, [freightType, freightCharges]);

  useEffect(() => {
    setSelectedInstallationType(installationType || "");
    if (installationCharges > 0) {
      setLastCustomInstallation(installationCharges);
    }
  }, [installationType, installationCharges]);

  useEffect(() => {
    if (otherChargesDescription) {
      setOtherDesc(otherChargesDescription);
    }
  }, [otherChargesDescription]);

  // Handle Freight dropdown change
  const handleFreightTypeChange = (newType: string) => {
    setSelectedFreightType(newType);
    if (newType === "Custom value") {
      onChange({
        freightType: newType,
        freightCharges: lastCustomFreight,
      });
    } else {
      onChange({
        freightType: newType,
        freightCharges: 0,
      });
    }
  };

  // Handle custom freight amount input
  const handleFreightAmountChange = (valStr: string) => {
    const val = Math.max(0, parseFloat(valStr) || 0);
    setLastCustomFreight(val);
    onChange({
      freightCharges: val,
      freightType: "Custom value",
    });
  };

  // Handle Installation dropdown change
  const handleInstallationTypeChange = (newType: string) => {
    setSelectedInstallationType(newType);
    if (newType === "Custom value") {
      onChange({
        installationType: newType,
        installationCharges: lastCustomInstallation,
      });
    } else {
      onChange({
        installationType: newType,
        installationCharges: 0,
      });
    }
  };

  // Handle custom installation amount input
  const handleInstallationAmountChange = (valStr: string) => {
    const val = Math.max(0, parseFloat(valStr) || 0);
    setLastCustomInstallation(val);
    onChange({
      installationCharges: val,
      installationType: "Custom value",
    });
  };

  // Handle Other Charges description input
  const handleOtherDescChange = (newDesc: string) => {
    setOtherDesc(newDesc);
    onChange({ otherChargesDescription: newDesc });
  };

  // Handle Other Charges amount input
  const handleOtherAmountChange = (valStr: string) => {
    const val = Math.max(0, parseFloat(valStr) || 0);
    onChange({ otherCharges: val });
  };

  // Named charges management
  const handleAddCharge = () => {
    const newCharge: QuotationCharge = {
      quotationChargeId: 0,
      quotationId: 0,
      chargeName: "Packaging & Handling",
      description: "Standard packaging and safe dispatch handling",
      chargeType: "Fixed",
      chargeAmount: 1000,
      taxRate: 18,
      taxAmount: 180,
      totalAmount: 1180,
      isTaxable: true,
      isActive: true,
    };
    onChange({ charges: [...charges, newCharge] });
  };

  const handleUpdateCharge = (index: number, updated: QuotationCharge) => {
    const next = [...charges];
    const amt = Number(updated.chargeAmount) || 0;
    const taxRate = updated.isTaxable ? Number(updated.taxRate) || 0 : 0;
    const taxAmt = amt * (taxRate / 100);
    updated.taxAmount = Number(taxAmt.toFixed(2));
    updated.totalAmount = Number((amt + taxAmt).toFixed(2));
    next[index] = updated;
    onChange({ charges: next });
  };

  const handleRemoveCharge = (index: number) => {
    onChange({ charges: charges.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-5">
      {/* Clean 2-Column Form Layout (no nested card) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 items-start">
        {/* 1. FREIGHT CHARGES */}
        <div className="space-y-2">
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block">
            FREIGHT CHARGES
          </label>
          <SearchableSelect
            value={selectedFreightType}
            onChange={(val) => handleFreightTypeChange(val ? String(val) : "")}
            options={[
              { value: "Custom value", label: "Custom value" },
              { value: "Extra at actual", label: "Extra at actual" },
              { value: "Inclusive", label: "Inclusive" },
              { value: "To-pay basis", label: "To-pay basis" },
            ]}
            placeholder="Select Option"
            isDisabled={disabled}
            className="text-sm text-gray-800"
          />

          {selectedFreightType === "Custom value" && (
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <IndianRupee size={14} />
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={freightCharges}
                onChange={(e) => handleFreightAmountChange(e.target.value)}
                disabled={disabled}
                placeholder="Freight Amount (1500)"
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-8 pr-3 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          )}
        </div>

        {/* 2. INSTALLATION */}
        <div className="space-y-2">
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block">
            INSTALLATION
          </label>
          <SearchableSelect
            value={selectedInstallationType}
            onChange={(val) =>
              handleInstallationTypeChange(val ? String(val) : "")
            }
            options={[
              { value: "Custom value", label: "Custom value" },
              { value: "At your scope", label: "At your scope" },
            ]}
            placeholder="Select Option"
            isDisabled={disabled}
            className="text-sm text-gray-800"
          />

          {selectedInstallationType === "Custom value" && (
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <IndianRupee size={14} />
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={installationCharges}
                onChange={(e) =>
                  handleInstallationAmountChange(e.target.value)
                }
                disabled={disabled}
                placeholder="Installation Charges (2500)"
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-8 pr-3 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          )}
        </div>

        {/* 3. OTHER CHARGES DESCRIPTION */}
        <div className="space-y-2">
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block">
            OTHER CHARGES DESC
          </label>
          <input
            type="text"
            value={otherDesc}
            onChange={(e) => handleOtherDescChange(e.target.value)}
            disabled={disabled}
            placeholder="Standard Packaging & Handling"
            className="w-full h-[40px] rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs"
          />
        </div>

        {/* 4. OTHER CHARGE AMOUNT */}
        <div className="space-y-2">
          <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest block">
            OTHER CHARGE AMOUNT (₹)
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <IndianRupee size={14} />
            </span>
            <input
              type="number"
              min="0"
              step="any"
              value={otherCharges}
              onChange={(e) => handleOtherAmountChange(e.target.value)}
              disabled={disabled}
              placeholder="800"
              className="w-full h-[40px] rounded-lg border border-gray-300 bg-white py-2 pl-8 pr-3 text-sm text-gray-800 transition focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 shadow-xs no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
        </div>
      </div>

      {/* Additional Named Quotation Charges (Contract & Line-Item charges) */}
      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h4 className="text-sm font-bold text-gray-900 tracking-tight">
              Additional Named Charges
            </h4>
          </div>

          {!disabled && (
            <button
              type="button"
              onClick={handleAddCharge}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold bg-[#00234a] hover:bg-[#FF7900] text-white transition cursor-pointer shadow-xs"
            >
              <Plus size={14} />
              <span>Add Named Charge</span>
            </button>
          )}
        </div>

        {charges.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FF7900] text-white text-[13px] font-semibold uppercase tracking-wider">
                  <th className="p-3 border-r border-[#e06800]">Charge Name</th>
                  <th className="p-3 border-r border-[#e06800]">Description</th>
                  <th className="p-3 w-28 border-r border-[#e06800]">Type</th>
                  <th className="p-3 w-28 text-right border-r border-[#e06800]">Amount (₹)</th>
                  <th className="p-3 w-24 text-center border-r border-[#e06800]">Taxable?</th>
                  <th className="p-3 w-24 text-center border-r border-[#e06800]">Tax %</th>
                  <th className="p-3 w-28 text-right border-r border-[#e06800]">Total (₹)</th>
                  <th className="p-3 w-12 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {charges.map((ch, idx) => {
                  const amt = Number(ch.chargeAmount) || 0;
                  const taxRate = ch.isTaxable ? Number(ch.taxRate) || 0 : 0;
                  const tax = amt * (taxRate / 100);
                  const total = amt + tax;

                  return (
                    <tr key={idx} className="hover:bg-[#f0f7ff] transition">
                      <td className="p-2.5">
                        <input
                          type="text"
                          value={ch.chargeName}
                          onChange={(e) =>
                            handleUpdateCharge(idx, {
                              ...ch,
                              chargeName: e.target.value,
                            })
                          }
                          disabled={disabled}
                          placeholder="Charge Name"
                          className="w-full text-sm py-1.5 px-2.5 border border-gray-300 rounded-lg font-medium focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          value={ch.description || ""}
                          onChange={(e) =>
                            handleUpdateCharge(idx, {
                              ...ch,
                              description: e.target.value,
                            })
                          }
                          disabled={disabled}
                          placeholder="Optional description"
                          className="w-full text-sm py-1.5 px-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]"
                        />
                      </td>
                      <td className="p-2.5">
                        <SearchableSelect
                          value={ch.chargeType}
                          onChange={(val) =>
                            handleUpdateCharge(idx, {
                              ...ch,
                              chargeType: (val ? String(val) : "Fixed") as
                                | "Fixed"
                                | "Percentage",
                            })
                          }
                          options={[
                            { value: "Fixed", label: "Fixed (₹)" },
                            { value: "Percentage", label: "Percentage (%)" },
                          ]}
                          isDisabled={disabled}
                          isClearable={false}
                          minHeight="36px"
                          className="text-sm"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={ch.chargeAmount}
                          onChange={(e) =>
                            handleUpdateCharge(idx, {
                              ...ch,
                              chargeAmount: parseFloat(e.target.value) || 0,
                            })
                          }
                          disabled={disabled}
                          className="w-full text-sm py-1.5 px-2 border border-gray-300 rounded-lg text-right font-medium focus:outline-none focus:border-[#FF7900] no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </td>
                      <td className="p-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={ch.isTaxable}
                          onChange={(e) =>
                            handleUpdateCharge(idx, {
                              ...ch,
                              isTaxable: e.target.checked,
                            })
                          }
                          disabled={disabled}
                          className="h-4 w-4 text-[#FF7900] rounded border-gray-300 focus:ring-[#FF7900] cursor-pointer"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          value={ch.taxRate}
                          onChange={(e) =>
                            handleUpdateCharge(idx, {
                              ...ch,
                              taxRate: parseFloat(e.target.value) || 0,
                            })
                          }
                          disabled={disabled || !ch.isTaxable}
                          className="w-full text-xs py-1.5 px-2 border border-gray-300 rounded-lg text-center focus:outline-none focus:border-[#FF7900] disabled:bg-gray-100 no-spin [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </td>
                      <td className="p-2.5 text-right font-bold text-gray-900">
                        {formatINR(total)}
                      </td>
                      <td className="p-2.5 text-center">
                        {!disabled && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCharge(idx)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                            title="Remove charge"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuotationPricing;

import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Layers, Percent, Scale, ShieldCheck } from "lucide-react";
import SalaryComponentMaster from "../SalaryComponent/SalaryComponentMaster";
import SalarySettingMaster from "../SalarySetting/SalarySettingMaster";
import ProfessionalTaxMaster from "../ProfessionalTax/ProfessionalTaxMaster";
import LabourWelfareFundMaster from "../LabourWelfareFund/LabourWelfareFundMaster";

type SalaryMgmtTab = "component" | "setting" | "pt" | "lwf";

const SalaryManagementMaster: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") as SalaryMgmtTab | null;
  const [activeTab, setActiveTab] = useState<SalaryMgmtTab>(
    initialTab === "setting" || initialTab === "pt" || initialTab === "lwf"
      ? initialTab
      : "component",
  );

  const switchTab = (tab: SalaryMgmtTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#00234a]">
            Salary Management
          </h1>
          <p className="text-sm text-slate-500">
            Manage salary components, professional tax slabs, Labour Welfare
            Fund (LWF) and salary settings.
          </p>
        </div>
      </div>

      {/* 4 Segmented Pill Tabs */}
      <div className="flex justify-center">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/70 bg-white/80 p-1.5 shadow-xs backdrop-blur-xl">
          <button
            type="button"
            onClick={() => switchTab("component")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
              activeTab === "component"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-[#00234a]"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Salary Component</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab("setting")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
              activeTab === "setting"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-[#00234a]"
            }`}
          >
            <Percent className="h-4 w-4" />
            <span>Salary Setting</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab("pt")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
              activeTab === "pt"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-[#00234a]"
            }`}
          >
            <Scale className="h-4 w-4" />
            <span>Professional Tax Slab</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab("lwf")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
              activeTab === "lwf"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-[#00234a]"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Labour Welfare Fund (LWF)</span>
          </button>
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="rounded-[24px] border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur-xl">
        {activeTab === "component" && <SalaryComponentMaster />}
        {activeTab === "setting" && <SalarySettingMaster />}
        {activeTab === "pt" && <ProfessionalTaxMaster />}
        {activeTab === "lwf" && <LabourWelfareFundMaster isEmbedded={true} />}
      </div>
    </div>
  );
};

export default SalaryManagementMaster;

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
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Salary Management
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Manage salary components, professional tax slabs, Labour Welfare
              Fund (LWF) and salary settings.
            </p>
          </div>
        </div>

        {/* 4 Segmented Pill Tabs */}
        <div className="flex justify-center">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => switchTab("component")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "component"
                  ? "bg-[#153E63] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#153E63]"
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>Salary Component</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab("setting")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "setting"
                  ? "bg-[#153E63] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#153E63]"
              }`}
            >
              <Percent className="h-4 w-4" />
              <span>Salary Setting</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab("pt")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "pt"
                  ? "bg-[#153E63] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#153E63]"
              }`}
            >
              <Scale className="h-4 w-4" />
              <span>Professional Tax Slab</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab("lwf")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                activeTab === "lwf"
                  ? "bg-[#153E63] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#153E63]"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Labour Welfare Fund (LWF)</span>
            </button>
          </div>
        </div>

        {/* Active Tab Content */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {activeTab === "component" && <SalaryComponentMaster />}
          {activeTab === "setting" && <SalarySettingMaster />}
          {activeTab === "pt" && <ProfessionalTaxMaster />}
          {activeTab === "lwf" && <LabourWelfareFundMaster isEmbedded={true} />}
        </div>
      </div>
    </div>
  );
};

export default SalaryManagementMaster;

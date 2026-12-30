import React, { useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { Download, FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import {
  bulkAdjustInventory,
  type BulkStockImportRow,
  type BulkStockImportResult,
} from "../services/inventoryService";
import { exportToExcel } from "../../../Utils/exportToExcel";

interface BulkStockImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  itemCodes?: string[];
}

const normalizeAction = (raw: string): "Opening" | "StockIn" | "StockOut" => {
  const val = raw.trim().toLowerCase();
  if (val.includes("open")) return "Opening";
  if (val.includes("out") || val.includes("deduct")) return "StockOut";
  return "StockIn";
};

export const BulkStockImportModal: React.FC<BulkStockImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  itemCodes = [],
}) => {
  const [rows, setRows] = useState<BulkStockImportRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [result, setResult] = useState<BulkStockImportResult | null>(null);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const uniqueCodes = Array.from(
      new Set(
        itemCodes
          .map((c) => c.trim())
          .filter((c) => c !== ""),
      ),
    );
    const templateRows = (uniqueCodes.length > 0 ? uniqueCodes : ["PRD-001"]).map(
      (code) => ({
        "Item Code": code,
        "Action Type": "StockIn",
        Quantity: 10,
        "Reference No": "OPEN-2026",
        Remarks: "Bulk opening or stock adjustment",
      }),
    );

    exportToExcel(
      templateRows,
      "Bulk_Stock_Import_Template",
      "StockImport",
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        toast.error("Excel file contains no sheets.");
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, string | number | undefined>>(
        wb.Sheets[firstSheet],
        { defval: "" },
      );

      const mapped: BulkStockImportRow[] = rawRows
        .map((r) => {
          const code = String(r["Item Code"] ?? r["ItemCode"] ?? r["Code"] ?? "").trim();
          const action = normalizeAction(
            String(r["Action Type"] ?? r["ActionType"] ?? r["Type"] ?? "StockIn"),
          );
          const qty = Math.round(Number(r["Quantity"] ?? r["Qty"] ?? r["Stock"] ?? 0));
          const ref = String(r["Reference No"] ?? r["ReferenceNo"] ?? r["Reference"] ?? "").trim();
          const rem = String(r["Remarks"] ?? r["Notes"] ?? "").trim();
          return {
            itemCode: code,
            actionType: action,
            quantity: Number.isFinite(qty) ? qty : 0,
            referenceNo: ref || null,
            remarks: rem || null,
          };
        })
        .filter((x) => x.itemCode !== "");

      if (mapped.length === 0) {
        toast.warning("No valid rows with 'Item Code' found in the uploaded sheet.");
      }
      setRows(mapped);
    } catch {
      toast.error("Failed to parse Excel file.");
    }
  };

  const handleImport = async () => {
    if (rows.length === 0) {
      toast.warning("Please upload an Excel file with stock rows first.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await bulkAdjustInventory(rows);
      setResult(res);
      if (res.succeeded > 0) {
        toast.success(`Processed ${res.succeeded} stock row(s).`);
        onSuccess();
      }
      if (res.failed > 0) {
        toast.warning(`${res.failed} row(s) had validation issues.`);
      }
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          `Bulk stock import failed (HTTP ${err.response?.status ?? "Error"}).`
        : "Bulk stock import failed.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#00234a]">Bulk Stock Import</h3>
              <p className="text-xs text-slate-500">
                Upload Opening Stock, Stock In, or Stock Out rows via Excel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="text-xs font-bold text-[#00234a]">Step 1: Download Template</p>
              <p className="text-[11px] text-slate-500">
                Action Type supports: Opening, StockIn, StockOut
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#00234a] hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#FF7900]" />
              <span>Download Template</span>
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-6 text-center transition hover:border-[#FF7900]">
            <Upload className="h-6 w-6 text-[#FF7900]" />
            <span className="text-sm font-semibold text-[#00234a]">
              {fileName || "Click to choose Excel (.xlsx / .xls) file"}
            </span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {rows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-[#00234a] text-white">
                  <tr>
                    <th className="px-3 py-2 text-left">Item Code</th>
                    <th className="px-3 py-2 text-left">Action</th>
                    <th className="px-3 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-left">Reference</th>
                    <th className="px-3 py-2 text-left">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.slice(0, 20).map((r, idx) => (
                    <tr key={`${r.itemCode}-${idx}`}>
                      <td className="px-3 py-2 font-semibold text-[#00234a]">{r.itemCode}</td>
                      <td className="px-3 py-2">{r.actionType}</td>
                      <td className="px-3 py-2 text-center font-bold">{r.quantity}</td>
                      <td className="px-3 py-2">{r.referenceNo || "—"}</td>
                      <td className="px-3 py-2">{r.remarks || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 20 && (
                <p className="bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  Showing first 20 of {rows.length} rows.
                </p>
              )}
            </div>
          )}

          {result && (
            <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <p className="font-bold text-[#00234a]">
                Result: {result.succeeded} succeeded, {result.failed} failed out of {result.totalRows}
              </p>
              {result.errors.map((err, i) => (
                <p key={i} className="text-rose-600">
                  • {err}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isSubmitting || rows.length === 0}
            onClick={handleImport}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isSubmitting ? "Importing..." : `Import ${rows.length} Row(s)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

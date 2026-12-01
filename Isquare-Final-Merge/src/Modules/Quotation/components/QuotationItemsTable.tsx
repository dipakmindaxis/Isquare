import React from "react";
import { Plus, PackagePlus } from "lucide-react";
import type { QuotationItem, Product } from "../models/quotationModels";
import QuotationItemRow from "./QuotationItemRow";

interface QuotationItemsTableProps {
  items: QuotationItem[];
  availableProducts: Product[];
  availableUoms?: { id: number; name: string; code?: string }[];
  onAddItem: () => void;
  onUpdateItem: (index: number, updated: QuotationItem) => void;
  onRemoveItem: (index: number) => void;
  disabled?: boolean;
  onEnterCustomItem?: (index: number) => void;
}

export const QuotationItemsTable: React.FC<QuotationItemsTableProps> = ({
  items,
  availableProducts,
  availableUoms,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  disabled = false,
  onEnterCustomItem,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div>
          <h4 className="text-base font-bold text-gray-900 tracking-tight">
            Line Items &amp; Products
          </h4>
        </div>

        {!disabled && (
          <button
            type="button"
            onClick={onAddItem}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#00234a] hover:bg-[#FF7900] text-white shadow-sm transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Product</span>
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1450px] text-left border-collapse">
            <thead>
              <tr className="bg-[#FF7900] text-white text-[13px] font-semibold uppercase tracking-wider">
                <th className="p-3.5 min-w-[280px] border-r border-[#e06800]">Select / Code / Brand</th>
                <th className="p-3.5 min-w-[340px] border-r border-[#e06800]">Technical Specification</th>
                <th className="p-3.5 w-20 min-w-[80px] text-center border-r border-[#e06800]">Image</th>
                <th className="p-3.5 w-24 min-w-[90px] text-center border-r border-[#e06800]">HSN/SAC CODE</th>
                <th className="p-3.5 w-20 min-w-[70px] text-center border-r border-[#e06800]">Qty</th>
                <th className="p-3.5 w-24 min-w-[80px] text-center border-r border-[#e06800]">UOM</th>
                <th className="p-3.5 w-28 min-w-[100px] text-right border-r border-[#e06800]">Rate (₹)</th>
                <th className="p-3.5 w-20 min-w-[75px] text-center border-r border-[#e06800]">Disc (%)</th>
                <th className="p-3.5 w-20 min-w-[75px] text-center border-r border-[#e06800]">TAX (%)</th>
                <th className="p-3.5 w-28 min-w-[110px] text-right border-r border-[#e06800]">Total (₹)</th>
                <th className="p-3.5 w-28 min-w-[110px] text-right border-r border-[#e06800]">Purchase Rate</th>
                <th className="p-3.5 w-20 min-w-[80px] text-center border-r border-[#e06800]">Profit %</th>
                <th className="p-3.5 w-20 min-w-[75px] text-center border-r border-[#e06800]">Stock</th>
                <th className="p-3.5 w-12 min-w-[48px] text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={14} className="p-8 text-center text-gray-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <PackagePlus size={32} className="text-gray-300" />
                      <p className="text-xs font-medium">No products added to this quotation yet.</p>
                      {!disabled && (
                        <button
                          type="button"
                          onClick={onAddItem}
                          className="mt-1 px-3 py-1 rounded text-xs font-semibold bg-blue-50 text-blue-600 hover:bg-blue-100 transition"
                        >
                          + Add First Product
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <QuotationItemRow
                    key={`item-${idx}`}
                    item={item}
                    itemIndex={idx}
                    availableProducts={availableProducts}
                    availableUoms={availableUoms}
                    onUpdate={(updated) => onUpdateItem(idx, updated)}
                    onRemove={() => onRemoveItem(idx)}
                    disabled={disabled}
                    onEnterCustomItem={() => onEnterCustomItem?.(idx)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default QuotationItemsTable;

import React, { useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

export interface PaginationProps {
  totalItems: number;
  rowsPerPage: number;
  setRowsPerPage: (value: number) => void;
  currentPage: number;
  setCurrentPage: (page: number) => void;
}

const Pagination: React.FC<PaginationProps> = ({
  totalItems,
  rowsPerPage,
  setRowsPerPage,
  currentPage,
  setCurrentPage,
}) => {
  const safeRowsPerPage = Math.max(1, rowsPerPage);
  const totalPages = Math.max(1, Math.ceil(totalItems / safeRowsPerPage));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const pageSizeOptions = useMemo(() => {
    const base = [10, 25, 50, 100];
    const options: { value: number; label: string }[] = [];

    if (totalItems > 0 && totalItems < 10) {
      options.push({ value: 5, label: "5" });
      options.push({ value: 10, label: "10" });
    } else {
      for (const size of base) {
        options.push({ value: size, label: String(size) });
        if (totalItems > 0 && size >= totalItems) {
          break;
        }
      }
      if (totalItems > 100) {
        options.push({ value: 250, label: "250" });
      }
      if (totalItems > 10 && !options.some((o) => o.value >= totalItems)) {
        options.push({ value: totalItems, label: `All (${totalItems})` });
      }
    }

    if (!options.some((o) => o.value === safeRowsPerPage)) {
      options.push({ value: safeRowsPerPage, label: String(safeRowsPerPage) });
      options.sort((a, b) => a.value - b.value);
    }

    return options;
  }, [totalItems, safeRowsPerPage]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
  };

  const handleRowsPerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setRowsPerPage(Number(e.target.value));
    setCurrentPage(1);
  };

  const startEntry = totalItems > 0 ? (safePage - 1) * safeRowsPerPage + 1 : 0;
  const endEntry = Math.min(safePage * safeRowsPerPage, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-start gap-4 border-t border-slate-200 bg-white px-3 py-3 text-sm text-slate-600">
      <div className="flex items-center gap-2">
        <span className="font-medium text-slate-600">Rows per page:</span>
        <select
          value={safeRowsPerPage}
          onChange={handleRowsPerPageChange}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-sm font-semibold text-slate-700 outline-none focus:border-[#FF7900] cursor-pointer"
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <span className="text-sm font-medium text-slate-700">
        {startEntry}&ndash;{endEntry} of {totalItems}
      </span>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => handlePageChange(1)}
          disabled={safePage <= 1 || totalItems === 0}
          className="rounded p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00234a] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          title="First Page"
          aria-label="First Page"
        >
          <ChevronsLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handlePageChange(safePage - 1)}
          disabled={safePage <= 1 || totalItems === 0}
          className="rounded p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00234a] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          title="Previous Page"
          aria-label="Previous Page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handlePageChange(safePage + 1)}
          disabled={safePage >= totalPages || totalItems === 0}
          className="rounded p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00234a] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          title="Next Page"
          aria-label="Next Page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handlePageChange(totalPages)}
          disabled={safePage >= totalPages || totalItems === 0}
          className="rounded p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00234a] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          title="Last Page"
          aria-label="Last Page"
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;

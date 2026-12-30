
import React from "react";
import {
  X,
  ClipboardCheck,
  FileText,
  ShieldCheck,
  CircleCheck,
  CircleX,
} from "lucide-react";

import type { ExitChecklistMaster } from "./Services/ExitChecklistMasterService";

interface ViewChecklistPageProps {
  isOpen: boolean;
  onClose: () => void;
  checklist: ExitChecklistMaster | null;
}

const ViewChecklistPage: React.FC<ViewChecklistPageProps> = ({
  isOpen,
  onClose,
  checklist,
}) => {
  if (!isOpen || !checklist) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div className="bg-white w-full max-w-xl rounded-xl shadow-xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-blue-50 to-white border-b border-gray-200">

          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <ClipboardCheck
                size={22}
                className="text-blue-600"
              />
            </div>

            <div>
              <h2 className="text-lg font-bold text-gray-800">
                View Exit Checklist
              </h2>
              <p className="text-xs text-gray-500">
                Checklist details
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">

          {/* Checklist Name */}
          <div>
            <label className="text-sm font-semibold text-gray-600 flex items-center gap-2 mb-2">
              <ClipboardCheck size={16} />
              Checklist Name
            </label>

            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-medium">
              {checklist.checklistName || "-"}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-semibold text-gray-600 flex items-center gap-2 mb-2">
              <FileText size={16} />
              Description
            </label>

            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-700 min-h-[80px] whitespace-pre-wrap">
              {checklist.description || "-"}
            </div>
          </div>

          {/* Mandatory and Active */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            <div>
              <label className="text-sm font-semibold text-gray-600 flex items-center gap-2 mb-2">
                <ShieldCheck size={16} />
                Checklist Type
              </label>

              <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                {checklist.isMandatory ? (
                  <span className="inline-flex items-center gap-2 text-orange-700 font-medium">
                    <CircleCheck size={17} />
                    Mandatory
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-gray-600 font-medium">
                    <CircleCheck size={17} />
                    Optional
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-600 mb-2 block">
                Status
              </label>

              <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                {checklist.isActive ? (
                  <span className="inline-flex items-center gap-2 text-green-700 font-medium">
                    <CircleCheck size={17} />
                    Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-red-600 font-medium">
                    <CircleX size={17} />
                    Inactive
                  </span>
                )}
              </div>
            </div>

          </div>

          {/* ID */}
          

        </div>

        {/* Footer */}
        <div className="flex justify-end px-6 py-4 bg-gray-50 border-t border-gray-200">

          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition"
          >
            Close
          </button>

        </div>

      </div>
    </div>
  );
};

export default ViewChecklistPage;

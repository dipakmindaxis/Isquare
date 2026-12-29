import React, { useEffect, useState } from "react";
import { Download, FileText, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  downloadDocument,
  type EmployeeDocument,
} from "../Employee/Services/EmployeeDocumentService";

export const triggerBlobDownload = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const deduplicateEmployeeDocuments = (
  docs: EmployeeDocument[],
): EmployeeDocument[] => {
  const seen = new Map<string, EmployeeDocument>();
  for (const doc of docs) {
    const key = doc.documentName.trim().toLowerCase();
    const existing = seen.get(key);
    if (!existing || doc.id > existing.id) {
      seen.set(key, doc);
    }
  }
  return Array.from(seen.values()).sort((a, b) => b.id - a.id);
};

interface DocumentPreviewModalProps {
  isOpen: boolean;
  document: EmployeeDocument | null;
  onClose: () => void;
}

const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  isOpen,
  document: doc,
  onClose,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [blobCache, setBlobCache] = useState<Blob | null>(null);

  useEffect(() => {
    if (!isOpen || !doc) {
      setPreviewUrl("");
      setMimeType("");
      setBlobCache(null);
      return;
    }

    let objectUrl = "";
    let active = true;

    const loadPreview = async () => {
      setIsLoading(true);
      try {
        const blob = await downloadDocument(doc.id);
        if (!active) return;
        const detectedType = blob.type || "";
        objectUrl = URL.createObjectURL(blob);
        setBlobCache(blob);
        setMimeType(detectedType);
        setPreviewUrl(objectUrl);
      } catch {
        if (active) {
          toast.error("Failed to load document preview.");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    loadPreview();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [isOpen, doc]);

  if (!isOpen || !doc) return null;

  const lowerPath = doc.filePath.toLowerCase();
  const isPdf = mimeType.includes("pdf") || lowerPath.endsWith(".pdf");
  const isImage =
    mimeType.startsWith("image/") ||
    lowerPath.endsWith(".jpg") ||
    lowerPath.endsWith(".jpeg") ||
    lowerPath.endsWith(".png");

  const handleDownload = () => {
    if (!blobCache) return;
    const ext = lowerPath.includes(".") ? lowerPath.slice(lowerPath.lastIndexOf(".")) : "";
    const fileName = doc.documentName.endsWith(ext)
      ? doc.documentName
      : `${doc.documentName}${ext}`;
    triggerBlobDownload(blobCache, fileName);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileText className="h-5 w-5 shrink-0 text-[#FF7900]" />
            <h3 className="truncate text-base font-bold text-[#00234a]">
              {doc.documentName}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {blobCache && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex min-h-[380px] flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {isLoading ? (
            <div className="text-center text-slate-500">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
              Loading preview...
            </div>
          ) : !previewUrl ? (
            <p className="text-sm text-slate-500">Unable to preview this document.</p>
          ) : isPdf ? (
            <iframe
              src={previewUrl}
              title={doc.documentName}
              className="h-[68vh] w-full rounded-xl border border-slate-200 bg-white"
            />
          ) : isImage ? (
            <img
              src={previewUrl}
              alt={doc.documentName}
              className="max-h-[68vh] rounded-xl border border-slate-200 object-contain shadow-sm"
            />
          ) : (
            <div className="text-center text-sm text-slate-600">
              <p className="mb-3">Inline preview is not available for this file format.</p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Download File</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentPreviewModal;

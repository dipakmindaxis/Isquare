import React, { useEffect, useState } from "react";
import axios from "axios";
import { Loader2, Mail, Save, Send, X } from "lucide-react";
import { toast } from "sonner";
import {
  getOnboardingEmailHistoryById,
  sendOnboardingEmailHistory,
  updateOnboardingEmailHistory,
  type OnboardingEmailHistoryDetail,
} from "./Services/OnboardingService";

interface OnboardingEmailPreviewModalProps {
  isOpen: boolean;
  emailId: number | null;
  onClose: () => void;
  onUpdated: () => void;
}

const OnboardingEmailPreviewModal: React.FC<OnboardingEmailPreviewModalProps> = ({
  isOpen,
  emailId,
  onClose,
  onUpdated,
}) => {
  const [record, setRecord] = useState<OnboardingEmailHistoryDetail | null>(null);
  const [recipientEmail, setRecipientEmail] = useState<string>("");
  const [emailSubject, setEmailSubject] = useState<string>("");
  const [emailBody, setEmailBody] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !emailId) {
      setRecord(null);
      return;
    }

    let active = true;
    const loadDetail = async () => {
      setIsLoading(true);
      try {
        const detail = await getOnboardingEmailHistoryById(emailId);
        if (!active || !detail) return;
        setRecord(detail);
        setRecipientEmail(detail.recipientEmail);
        setEmailSubject(detail.emailSubject);
        setEmailBody(detail.emailBody);
      } catch (err) {
        if (!active) return;
        const msg = axios.isAxiosError<{ message?: string }>(err)
          ? err.response?.data?.message || "Failed to load email details."
          : "Failed to load email details.";
        toast.error(msg);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadDetail();
    return () => {
      active = false;
    };
  }, [isOpen, emailId]);

  if (!isOpen || !emailId) return null;

  const isReadOnly =
    record !== null &&
    (record.emailStatus === "Sent" || record.emailStatus === "Sending");

  const handleSave = async (): Promise<boolean> => {
    if (!record) return false;
    if (!recipientEmail.trim() || !emailSubject.trim() || !emailBody.trim()) {
      toast.error("Recipient email, subject, and body are required.");
      return false;
    }

    setIsSaving(true);
    try {
      const updated = await updateOnboardingEmailHistory(record.id, {
        recipientEmail: recipientEmail.trim(),
        emailSubject: emailSubject.trim(),
        emailBody,
      });
      setRecord(updated);
      toast.success("Email changes saved.");
      onUpdated();
      return true;
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to save email changes."
        : "Failed to save email changes.";
      toast.error(msg);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSend = async () => {
    if (!record) return;
    const isDirty =
      recipientEmail.trim() !== record.recipientEmail ||
      emailSubject.trim() !== record.emailSubject ||
      emailBody !== record.emailBody;

    if (isDirty) {
      const saved = await handleSave();
      if (!saved) return;
    }

    setIsSending(true);
    try {
      const result = await sendOnboardingEmailHistory(record.id);
      if (result.record) setRecord(result.record);
      if (result.success) {
        toast.success(result.message || "Email sent successfully.");
        onUpdated();
        onClose();
      } else {
        toast.error(result.message || "Failed to send email.");
        onUpdated();
      }
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to send email."
        : "Failed to send email.";
      toast.error(msg);
      onUpdated();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Mail className="h-5 w-5 text-[#FF7900]" />
            <div>
              <h3 className="text-lg font-bold text-[#153E63]">
                Onboarding Completion Email
              </h3>
              {record && (
                <p className="text-xs text-slate-500">
                  {record.employeeName} ({record.employeeCode}) &bull; Status:{" "}
                  <span className="font-semibold text-[#153E63]">
                    {record.emailStatus}
                  </span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="py-12 text-center text-slate-500">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
              Loading email details...
            </div>
          ) : !record ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Email record not found.
            </p>
          ) : (
            <div className="space-y-4">
              {record.errorMessage && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  <span className="font-bold">Last Error: </span>
                  {record.errorMessage}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Recipient Email
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  disabled={isReadOnly}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900] disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  disabled={isReadOnly}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900] disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Email Body (HTML)
                </label>
                {isReadOnly ? (
                  <div
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700"
                    dangerouslySetInnerHTML={{ __html: emailBody }}
                  />
                ) : (
                  <textarea
                    rows={8}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-700 outline-none focus:border-[#FF7900]"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          {record && !isReadOnly && (
            <>
              <button
                type="button"
                disabled={isSaving || isSending}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#153E63] bg-white px-4 py-2 text-sm font-semibold text-[#153E63] hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save Changes</span>
              </button>
              <button
                type="button"
                disabled={isSaving || isSending}
                onClick={handleSend}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-bold text-white hover:bg-[#FF7900] disabled:opacity-60 cursor-pointer"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Approve &amp; Send</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default OnboardingEmailPreviewModal;

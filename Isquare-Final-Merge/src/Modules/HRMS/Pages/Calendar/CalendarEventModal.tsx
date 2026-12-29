import React, { useEffect, useState } from "react";
import axios from "axios";
import { X, Loader2, Calendar, MapPin, Users } from "lucide-react";
import { toast } from "sonner";
import {
  createCalendarEvent,
  updateCalendarEvent,
  type CalendarEventItem,
  type CalendarEventRequest,
  type CalendarOption,
} from "./Services/CalendarService";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";

export type CalendarModalMode = "add" | "edit" | "view";

interface CalendarEventModalProps {
  isOpen: boolean;
  mode: CalendarModalMode;
  selectedEvent: CalendarEventItem | null;
  defaultDate: string;
  departments: CalendarOption[];
  employees: CalendarOption[];
  onClose: () => void;
  onSuccess: () => void;
}

const EVENT_TYPE_OPTIONS = [
  "Company Event",
  "Meeting",
  "Training",
  "Holiday",
  "Celebration",
  "Reminder",
  "Other",
];

const COLOR_PRESETS = [
  "#2563EB",
  "#153E63",
  "#FF7900",
  "#10B981",
  "#8B5CF6",
  "#EC4899",
  "#EF4444",
];

const toDateTimeLocal = (iso: string): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toDateOnly = (iso: string): string => {
  if (!iso) return "";
  return iso.split("T")[0];
};

const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  isOpen,
  mode,
  selectedEvent,
  defaultDate,
  departments,
  employees,
  onClose,
  onSuccess,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [eventTitle, setEventTitle] = useState<string>("");
  const [eventType, setEventType] = useState<string>("Company Event");
  const [isAllDay, setIsAllDay] = useState<boolean>(false);
  const [startDateTime, setStartDateTime] = useState<string>("");
  const [endDateTime, setEndDateTime] = useState<string>("");
  const [locationOrLink, setLocationOrLink] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [eventColor, setEventColor] = useState<string>("#2563EB");
  const [audienceType, setAudienceType] = useState<
    "All" | "Departments" | "Employees"
  >("All");
  const [departmentIds, setDepartmentIds] = useState<number[]>([]);
  const [employeeIds, setEmployeeIds] = useState<number[]>([]);
  const [recipientSearch, setRecipientSearch] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setRecipientSearch("");

    if ((isEdit || isView) && selectedEvent) {
      setEventTitle(selectedEvent.eventTitle || "");
      setEventType(selectedEvent.eventType || "Company Event");
      setIsAllDay(Boolean(selectedEvent.isAllDay));
      if (selectedEvent.isAllDay) {
        setStartDateTime(toDateOnly(selectedEvent.startDateTime));
        setEndDateTime(toDateOnly(selectedEvent.endDateTime));
      } else {
        setStartDateTime(toDateTimeLocal(selectedEvent.startDateTime));
        setEndDateTime(toDateTimeLocal(selectedEvent.endDateTime));
      }
      setLocationOrLink(selectedEvent.locationOrLink || "");
      setDescription(selectedEvent.description || "");
      setEventColor(selectedEvent.eventColor || "#2563EB");
      const aud =
        selectedEvent.audienceType === "Departments" ||
        selectedEvent.audienceType === "Employees"
          ? selectedEvent.audienceType
          : "All";
      setAudienceType(aud);
      setDepartmentIds(
        Array.isArray(selectedEvent.departmentIds)
          ? selectedEvent.departmentIds
          : [],
      );
      setEmployeeIds(
        Array.isArray(selectedEvent.employeeIds)
          ? selectedEvent.employeeIds
          : [],
      );
    } else {
      const baseDate = defaultDate || new Date().toISOString().split("T")[0];
      setEventTitle("");
      setEventType("Company Event");
      setIsAllDay(false);
      setStartDateTime(`${baseDate}T09:00`);
      setEndDateTime(`${baseDate}T10:00`);
      setLocationOrLink("");
      setDescription("");
      setEventColor("#2563EB");
      setAudienceType("All");
      setDepartmentIds([]);
      setEmployeeIds([]);
    }
  }, [isOpen, isEdit, isView, selectedEvent, defaultDate]);

  if (!isOpen) return null;

  const toggleAllDay = (checked: boolean) => {
    setIsAllDay(checked);
    const startPart = startDateTime
      ? startDateTime.split("T")[0]
      : defaultDate || new Date().toISOString().split("T")[0];
    const endPart = endDateTime ? endDateTime.split("T")[0] : startPart;
    if (checked) {
      setStartDateTime(startPart);
      setEndDateTime(endPart);
    } else {
      setStartDateTime(`${startPart}T09:00`);
      setEndDateTime(`${endPart}T10:00`);
    }
  };

  const toggleSelection = (
    id: number,
    list: number[],
    setter: React.Dispatch<React.SetStateAction<number[]>>,
  ) => {
    setter(
      list.includes(id) ? list.filter((item) => item !== id) : [...list, id],
    );
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const trimmedTitle = eventTitle.trim();
    if (trimmedTitle.length < 2) {
      nextErrors.eventTitle = "Event title must be at least 2 characters.";
    }
    if (!eventType.trim()) {
      nextErrors.eventType = "Event type is required.";
    }
    if (!startDateTime) {
      nextErrors.startDateTime = "Start date/time is required.";
    }
    if (!endDateTime) {
      nextErrors.endDateTime = "End date/time is required.";
    }
    if (startDateTime && endDateTime && endDateTime < startDateTime) {
      nextErrors.endDateTime = "End date/time must be on or after start.";
    }
    if (audienceType === "Departments" && departmentIds.length === 0) {
      nextErrors.recipients = "Select at least one department.";
    }
    if (audienceType === "Employees" && employeeIds.length === 0) {
      nextErrors.recipients = "Select at least one employee.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    const formattedStart = isAllDay
      ? `${startDateTime.split("T")[0]}T00:00:00`
      : startDateTime.length === 16
        ? `${startDateTime}:00`
        : startDateTime;
    const formattedEnd = isAllDay
      ? `${endDateTime.split("T")[0]}T23:59:59`
      : endDateTime.length === 16
        ? `${endDateTime}:00`
        : endDateTime;

    const payload: CalendarEventRequest = {
      eventTitle: eventTitle.trim(),
      eventType: eventType.trim(),
      startDateTime: formattedStart,
      endDateTime: formattedEnd,
      isAllDay,
      locationOrLink: locationOrLink.trim() || null,
      description: description.trim() || null,
      eventColor: eventColor || "#2563EB",
      audienceType,
      departmentIds: audienceType === "Departments" ? departmentIds : [],
      employeeIds: audienceType === "Employees" ? employeeIds : [],
    };

    setIsSaving(true);
    try {
      if (isEdit && selectedEvent) {
        await updateCalendarEvent(selectedEvent.id, payload);
        toast.success("Calendar event updated successfully.");
      } else {
        await createCalendarEvent(payload);
        toast.success("Calendar event created successfully.");
      }
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to save calendar event."
        : "Failed to save calendar event.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredDepartments = departments.filter((d) =>
    d.name.toLowerCase().includes(recipientSearch.trim().toLowerCase()),
  );
  const filteredEmployees = employees.filter((emp) =>
    emp.name.toLowerCase().includes(recipientSearch.trim().toLowerCase()),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className="h-3.5 w-3.5 rounded-full"
              style={{ backgroundColor: eventColor || "#2563EB" }}
            />
            <h3 className="text-lg font-bold text-[#153E63]">
              {isView
                ? "Event Details"
                : isEdit
                  ? "Edit Calendar Event"
                  : "Create Calendar Event"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isView && selectedEvent ? (
          <div className="space-y-4 p-6 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <span className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: selectedEvent.eventColor || "#2563EB" }}>
                {selectedEvent.eventType}
              </span>
              <h4 className="mt-2 text-lg font-bold text-[#153E63]">
                {selectedEvent.eventTitle}
              </h4>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-400">
                    Start
                  </span>
                  <p className="font-medium text-slate-700">
                    {selectedEvent.isAllDay
                      ? toDateOnly(selectedEvent.startDateTime)
                      : toDateTimeLocal(selectedEvent.startDateTime).replace("T", " ")}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-400">
                    End
                  </span>
                  <p className="font-medium text-slate-700">
                    {selectedEvent.isAllDay
                      ? toDateOnly(selectedEvent.endDateTime)
                      : toDateTimeLocal(selectedEvent.endDateTime).replace("T", " ")}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 text-slate-400" />
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-400">
                    Audience
                  </span>
                  <p className="font-medium text-slate-700">
                    {selectedEvent.audienceType || "All"}
                  </p>
                </div>
              </div>
              {selectedEvent.locationOrLink && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
                  <div>
                    <span className="block text-xs font-semibold uppercase text-slate-400">
                      Location / Link
                    </span>
                    <p className="break-all font-medium text-slate-700">
                      {selectedEvent.locationOrLink}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {selectedEvent.description && (
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Description
                </span>
                <p className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-700">
                  {selectedEvent.description}
                </p>
              </div>
            )}

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Event Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Enter event title"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
                {errors.eventTitle && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.eventTitle}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Event Type <span className="text-rose-500">*</span>
                </label>
                <SearchableSelect
                  value={eventType}
                  isSearchable={true}
                  isCreatable={true}
                  isClearable={false}
                  portal={true}
                  minHeight="38px"
                  placeholder="Select or type event type..."
                  formatCreateLabel={(inputValue: string) =>
                    `Add "${inputValue}"`
                  }
                  options={
                    EVENT_TYPE_OPTIONS.includes(eventType) || !eventType
                      ? EVENT_TYPE_OPTIONS.map(
                          (opt): SearchableOption => ({
                            value: opt,
                            label: opt,
                          }),
                        )
                      : [
                          ...EVENT_TYPE_OPTIONS.map(
                            (opt): SearchableOption => ({
                              value: opt,
                              label: opt,
                            }),
                          ),
                          { value: eventType, label: eventType },
                        ]
                  }
                  hasError={Boolean(errors.eventType)}
                  onChange={(val: string | number | null) => {
                    const nextType = val !== null ? String(val).trim() : "";
                    setEventType(nextType);
                    if (!isEdit && nextType === "Holiday") {
                      setIsAllDay(true);
                    }
                  }}
                />
                {errors.eventType && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.eventType}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Event Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={eventColor}
                    onChange={(e) => setEventColor(e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 p-0.5"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEventColor(c)}
                        className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                          eventColor.toLowerCase() === c.toLowerCase()
                            ? "border-slate-800 scale-110"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAllDay}
                  onChange={(e) => toggleAllDay(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#153E63] focus:ring-[#153E63]"
                />
                <span>All Day Event</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Start {isAllDay ? "Date" : "Date & Time"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type={isAllDay ? "date" : "datetime-local"}
                  value={startDateTime}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDateTime(val);
                    if (!endDateTime || endDateTime < val) {
                      setEndDateTime(val);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
                {errors.startDateTime && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.startDateTime}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  End {isAllDay ? "Date" : "Date & Time"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type={isAllDay ? "date" : "datetime-local"}
                  value={endDateTime}
                  min={startDateTime}
                  onChange={(e) => setEndDateTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
                {errors.endDateTime && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.endDateTime}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Audience
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["All", "Departments", "Employees"] as const).map((aud) => (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => {
                      setAudienceType(aud);
                      setRecipientSearch("");
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.recipients;
                        return copy;
                      });
                    }}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      audienceType === aud
                        ? "border-[#153E63] bg-[#153E63] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {aud === "All" ? "All Employees" : aud}
                  </button>
                ))}
              </div>
            </div>

            {audienceType !== "All" && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Select {audienceType} (
                    {audienceType === "Departments"
                      ? departmentIds.length
                      : employeeIds.length}{" "}
                    selected)
                  </span>
                  <input
                    type="text"
                    value={recipientSearch}
                    onChange={(e) => setRecipientSearch(e.target.value)}
                    placeholder={`Search ${audienceType.toLowerCase()}...`}
                    className="w-48 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-[#153E63]"
                  />
                </div>
                <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                  {audienceType === "Departments" ? (
                    filteredDepartments.length === 0 ? (
                      <p className="py-2 text-center text-xs text-slate-400">
                        No departments found.
                      </p>
                    ) : (
                      filteredDepartments.map((dept) => (
                        <label
                          key={dept.id}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-white cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={departmentIds.includes(dept.id)}
                            onChange={() =>
                              toggleSelection(
                                dept.id,
                                departmentIds,
                                setDepartmentIds,
                              )
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 text-[#153E63]"
                          />
                          <span>{dept.name}</span>
                        </label>
                      ))
                    )
                  ) : filteredEmployees.length === 0 ? (
                    <p className="py-2 text-center text-xs text-slate-400">
                      No employees found.
                    </p>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <label
                        key={emp.id}
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-white cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={employeeIds.includes(emp.id)}
                          onChange={() =>
                            toggleSelection(emp.id, employeeIds, setEmployeeIds)
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#153E63]"
                        />
                        <span>{emp.name}</span>
                      </label>
                    ))
                  )}
                </div>
                {errors.recipients && (
                  <p className="mt-1.5 text-xs text-rose-600">
                    {errors.recipients}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Location / Meeting Link
              </label>
              <input
                type="text"
                maxLength={500}
                value={locationOrLink}
                onChange={(e) => setLocationOrLink(e.target.value)}
                placeholder="Conference room or video call link"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Description
              </label>
              <textarea
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional event agenda or notes..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {isSaving
                    ? "Saving..."
                    : isEdit
                      ? "Update Event"
                      : "Create Event"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default CalendarEventModal;

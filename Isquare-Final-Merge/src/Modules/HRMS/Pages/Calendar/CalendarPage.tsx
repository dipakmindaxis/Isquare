import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Gift,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  deleteCalendarEvent,
  getCalendarBirthdays,
  getCalendarDepartments,
  getCalendarEmployees,
  getCalendarEvents,
  type CalendarEventItem,
  type CalendarOption,
} from "./Services/CalendarService";
import CalendarEventModal, {
  type CalendarModalMode,
} from "./CalendarEventModal";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";

type CalendarFilterType = "All" | "Events" | "Holidays" | "Birthdays";

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const toIsoDate = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const isEditableCustomEvent = (ev: CalendarEventItem): boolean =>
  ev.id > 0 && !ev.isBirthday && ev.eventType.toLowerCase() !== "holiday";

const CalendarPage: React.FC = () => {
  const { user } = useAuth();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");

  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(toIsoDate(today));

  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [birthdays, setBirthdays] = useState<CalendarEventItem[]>([]);
  const [departments, setDepartments] = useState<CalendarOption[]>([]);
  const [employees, setEmployees] = useState<CalendarOption[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [filterType, setFilterType] = useState<CalendarFilterType>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<CalendarModalMode>("add");
  const [selectedEvent, setSelectedEvent] =
    useState<CalendarEventItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEventItem | null>(
    null,
  );

  const monthRange = useMemo(() => {
    const start = new Date(viewYear, viewMonth, 1);
    const end = new Date(viewYear, viewMonth + 1, 0);
    return {
      startIso: `${toIsoDate(start)}T00:00:00`,
      endIso: `${toIsoDate(end)}T23:59:59`,
      startDateOnly: toIsoDate(start),
      endDateOnly: toIsoDate(end),
    };
  }, [viewYear, viewMonth]);

  const fetchCalendarData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [evList, bdayList] = await Promise.all([
        getCalendarEvents(monthRange.startIso, monthRange.endIso),
        getCalendarBirthdays(monthRange.startDateOnly, monthRange.endDateOnly),
      ]);
      setEvents(evList);
      setBirthdays(bdayList);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load calendar events."
        : "Failed to load calendar events.";
      toast.error(msg);
      setEvents([]);
      setBirthdays([]);
    } finally {
      setIsLoading(false);
    }
  }, [monthRange]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  useEffect(() => {
    if (!isAdminOrHr) return;
    Promise.all([
      getCalendarDepartments().catch(() => []),
      getCalendarEmployees().catch(() => []),
    ]).then(([depts, emps]) => {
      setDepartments(depts);
      setEmployees(emps);
    });
  }, [isAdminOrHr]);

  const combinedItems = useMemo(() => {
    const all = [...events, ...birthdays];
    const q = searchQuery.trim().toLowerCase();
    return all
      .filter((item) => {
        const isHoliday = item.eventType.toLowerCase() === "holiday";
        const isBday = item.isBirthday || item.eventType.toLowerCase() === "birthday";
        if (filterType === "Holidays" && !isHoliday) return false;
        if (filterType === "Birthdays" && !isBday) return false;
        if (filterType === "Events" && (isHoliday || isBday)) return false;
        if (!q) return true;
        return (
          item.eventTitle.toLowerCase().includes(q) ||
          item.eventType.toLowerCase().includes(q) ||
          (item.locationOrLink || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.startDateTime.localeCompare(b.startDateTime));
  }, [events, birthdays, filterType, searchQuery]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: { dateIso: string; dayNum: number }[] = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ dateIso: "", dayNum: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateIso: toIsoDate(new Date(viewYear, viewMonth, d)),
        dayNum: d,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const itemsForDate = useCallback(
    (dateIso: string): CalendarEventItem[] => {
      if (!dateIso) return [];
      return combinedItems.filter((item) => {
        const start = item.startDateTime.split("T")[0];
        const end = item.endDateTime.split("T")[0] || start;
        return dateIso >= start && dateIso <= end;
      });
    },
    [combinedItems],
  );

  const selectedDayItems = useMemo(
    () => itemsForDate(selectedDate),
    [itemsForDate, selectedDate],
  );

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(toIsoDate(now));
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      const res = await deleteCalendarEvent(deleteTarget.id);
      toast.success(res.message || "Calendar event deleted successfully.");
      setDeleteTarget(null);
      fetchCalendarData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to delete calendar event."
        : "Failed to delete calendar event.";
      toast.error(msg);
      setDeleteTarget(null);
    }
  };

  const todayIso = toIsoDate(today);

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Company Calendar
            </h2>
          </div>

          {isAdminOrHr && (
            <button
              type="button"
              onClick={() => {
                setModalMode("add");
                setSelectedEvent(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Event</span>
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <h3 className="min-w-[160px] text-center text-lg font-bold text-[#153E63]">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h3>
              <button
                type="button"
                onClick={handleNextMonth}
                className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="ml-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#153E63] transition hover:bg-slate-100 cursor-pointer"
              >
                Today
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                {(["All", "Events", "Holidays", "Birthdays"] as const).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setFilterType(t)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                        filterType === t
                          ? "bg-[#153E63] text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {t}
                    </button>
                  ),
                )}
              </div>

              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events, holidays..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-slate-500">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
              Loading calendar...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="grid grid-cols-7 bg-[#FF7900] text-center text-xs font-semibold uppercase tracking-wider text-white">
                    {WEEK_DAYS.map((day) => (
                      <div key={day} className="py-2.5">
                        {day}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 bg-white">
                    {calendarCells.map((cell, idx) => {
                      if (!cell.dateIso) {
                        return (
                          <div
                            key={`empty-${idx}`}
                            className="min-h-[92px] bg-slate-50/50"
                          />
                        );
                      }
                      const dayItems = itemsForDate(cell.dateIso);
                      const isToday = cell.dateIso === todayIso;
                      const isSelected = cell.dateIso === selectedDate;
                      return (
                        <div
                          key={cell.dateIso}
                          onClick={() => setSelectedDate(cell.dateIso)}
                          className={`min-h-[92px] cursor-pointer p-1.5 transition ${
                            isSelected
                              ? "bg-blue-50/70 ring-2 ring-inset ring-[#153E63]"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between">
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                                isToday
                                  ? "bg-[#FF7900] text-white"
                                  : "text-slate-700"
                              }`}
                            >
                              {cell.dayNum}
                            </span>
                            {dayItems.length > 0 && (
                              <span className="text-[10px] font-semibold text-slate-400">
                                {dayItems.length}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1">
                            {dayItems.slice(0, 2).map((ev) => (
                              <div
                                key={`${ev.id}-${ev.startDateTime}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEvent(ev);
                                  setModalMode("view");
                                  setModalOpen(true);
                                }}
                                className="truncate rounded px-1.5 py-0.5 text-[11px] font-medium text-white"
                                style={{
                                  backgroundColor: ev.eventColor || "#2563EB",
                                }}
                                title={ev.eventTitle}
                              >
                                {ev.eventTitle}
                              </div>
                            ))}
                            {dayItems.length > 2 && (
                              <div className="px-1 text-[10px] font-semibold text-[#153E63]">
                                +{dayItems.length - 2} more
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Selected Date
                    </span>
                    <h4 className="text-base font-bold text-[#153E63]">
                      {selectedDate}
                    </h4>
                  </div>
                  {isAdminOrHr && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode("add");
                        setSelectedEvent(null);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#153E63] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#103454] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  )}
                </div>

                {selectedDayItems.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    <CalendarIcon className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    No events on this date.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedDayItems.map((ev) => {
                      const canEditThis = isAdminOrHr && isEditableCustomEvent(ev);
                      return (
                        <div
                          key={`${ev.id}-${ev.startDateTime}`}
                          className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                                style={{
                                  backgroundColor: ev.eventColor || "#2563EB",
                                }}
                              >
                                {ev.isBirthday ? (
                                  <Gift className="h-3 w-3" />
                                ) : ev.eventType.toLowerCase() === "holiday" ? (
                                  <Sparkles className="h-3 w-3" />
                                ) : null}
                                {ev.eventType}
                              </span>
                              <p className="mt-1 truncate text-sm font-bold text-slate-800">
                                {ev.eventTitle}
                              </p>
                              <p className="text-xs text-slate-500">
                                {ev.isAllDay
                                  ? "All Day"
                                  : `${ev.startDateTime.slice(11, 16)} - ${ev.endDateTime.slice(11, 16)}`}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEvent(ev);
                                  setModalMode("view");
                                  setModalOpen(true);
                                }}
                                className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                                title="View"
                              >
                                <FaEye className="h-3.5 w-3.5" />
                              </button>
                              {canEditThis && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedEvent(ev);
                                      setModalMode("edit");
                                      setModalOpen(true);
                                    }}
                                    className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                                    title="Edit"
                                  >
                                    <FaEdit className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(ev)}
                                    className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                                    title="Delete"
                                  >
                                    <FaTrash className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-base font-bold text-[#153E63]">
            {MONTH_NAMES[viewMonth]} {viewYear} Schedule ({combinedItems.length})
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Sr. No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Title
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Date / Time
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Audience
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {combinedItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No events, holidays, or birthdays found for this month.
                    </td>
                  </tr>
                ) : (
                  combinedItems.map((ev, idx) => {
                    const canEditThis = isAdminOrHr && isEditableCustomEvent(ev);
                    return (
                      <tr
                        key={`${ev.id}-${ev.startDateTime}-${idx}`}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {ev.eventTitle}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                            style={{
                              backgroundColor: ev.eventColor || "#2563EB",
                            }}
                          >
                            {ev.eventType}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {ev.isAllDay
                            ? ev.startDateTime.split("T")[0]
                            : `${ev.startDateTime.replace("T", " ").slice(0, 16)}`}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {ev.audienceType || "All"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEvent(ev);
                                setModalMode("view");
                                setModalOpen(true);
                              }}
                              className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                              title="View"
                            >
                              <FaEye className="h-3.5 w-3.5" />
                            </button>
                            {canEditThis && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEvent(ev);
                                    setModalMode("edit");
                                    setModalOpen(true);
                                  }}
                                  className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                                  title="Edit"
                                >
                                  <FaEdit className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(ev)}
                                  className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                                  title="Delete"
                                >
                                  <FaTrash className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <CalendarEventModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedEvent={selectedEvent}
        defaultDate={selectedDate}
        departments={departments}
        employees={employees}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false);
          fetchCalendarData();
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Calendar Event"
        message={`Are you sure you want to delete "${deleteTarget?.eventTitle || "this event"}"?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default CalendarPage;

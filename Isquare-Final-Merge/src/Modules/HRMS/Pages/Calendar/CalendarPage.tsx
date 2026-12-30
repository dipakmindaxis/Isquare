import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gift,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Umbrella,
  Users,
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
import Pagination from "../../../../Components/Common/Pagination";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";

type CalendarCategory = "All" | "Events" | "Holidays" | "Birthdays" | "Meetings";
type CalendarViewMode = "month" | "week" | "day";

interface CalendarPageProps {
  isEmbedded?: boolean;
}

interface GridCell {
  dateIso: string;
  dayNum: number;
  isCurrentMonth: boolean;
  isSunday: boolean;
}

const WEEK_DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const FULL_MONTHS = [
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
] as const;

const pad = (n: number): string => String(n).padStart(2, "0");

const toIsoDate = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseIsoDate = (iso: string): Date => {
  const parts = iso.split("-").map((p) => Number(p));
  if (
    parts.length === 3 &&
    !Number.isNaN(parts[0]) &&
    !Number.isNaN(parts[1]) &&
    !Number.isNaN(parts[2])
  ) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
};

const formatShortDate = (d: Date): string =>
  `${pad(d.getDate())} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;

const formatDisplayDate = (iso: string): string => {
  if (!iso) return "—";
  const d = parseIsoDate(iso.split("T")[0]);
  return formatShortDate(d);
};

const formatDisplayTime = (iso: string, isAllDay: boolean): string => {
  if (isAllDay) return "All Day";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(11, 16) || "—";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const formatDayHeader = (d: Date): string =>
  `${SHORT_DAYS[d.getDay()]}, ${pad(d.getDate())} ${SHORT_MONTHS[d.getMonth()]}`;

const isEditableCustomEvent = (ev: CalendarEventItem): boolean =>
  ev.id > 0 && !ev.isBirthday && ev.eventType.toLowerCase() !== "holiday";

const matchesCategory = (ev: CalendarEventItem, cat: CalendarCategory): boolean => {
  if (cat === "All") return true;
  const typeLower = ev.eventType.toLowerCase();
  if (cat === "Birthdays") return ev.isBirthday || typeLower === "birthday";
  if (cat === "Holidays") return typeLower === "holiday";
  if (cat === "Meetings") return typeLower === "meeting";
  return (
    !ev.isBirthday &&
    typeLower !== "holiday" &&
    typeLower !== "meeting" &&
    typeLower !== "birthday"
  );
};

const getWeekStart = (d: Date): Date => {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
};

const CalendarPage: React.FC<CalendarPageProps> = ({ isEmbedded = false }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");

  const today = useMemo(() => new Date(), []);
  const todayIso = toIsoDate(today);

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [anchorDate, setAnchorDate] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate()),
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  // Filters
  const [category, setCategory] = useState<CalendarCategory>("All");
  const [eventTypeFilter, setEventTypeFilter] = useState<string>("All");
  const [audienceFilter, setAudienceFilter] = useState<string>("All");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Pagination (Full Listing mode)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [birthdays, setBirthdays] = useState<CalendarEventItem[]>([]);
  const [departments, setDepartments] = useState<CalendarOption[]>([]);
  const [employees, setEmployees] = useState<CalendarOption[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<CalendarModalMode>("add");
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEventItem | null>(null);

  const viewYear = anchorDate.getFullYear();
  const viewMonth = anchorDate.getMonth();

  const yearOptions = useMemo(() => {
    const base = today.getFullYear();
    return [base - 2, base - 1, base, base + 1, base + 2];
  }, [today]);

  const activeRange = useMemo(() => {
    if (isEmbedded && viewMode === "week") {
      const start = getWeekStart(anchorDate);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      return {
        start,
        end,
        startDateOnly: toIsoDate(start),
        endDateOnly: toIsoDate(end),
        startIso: `${toIsoDate(start)}T00:00:00`,
        endIso: `${toIsoDate(end)}T23:59:59`,
        label: `${formatShortDate(start)} – ${formatShortDate(end)}`,
      };
    }
    if (isEmbedded && viewMode === "day") {
      const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate());
      const iso = toIsoDate(d);
      return {
        start: d,
        end: d,
        startDateOnly: iso,
        endDateOnly: iso,
        startIso: `${iso}T00:00:00`,
        endIso: `${iso}T23:59:59`,
        label: `${formatShortDate(d)} – ${formatShortDate(d)}`,
      };
    }
    if (!isEmbedded) {
      const start = new Date(viewYear, viewMonth, 1);
      const end = new Date(viewYear, viewMonth + 1, 0);
      return {
        start,
        end,
        startDateOnly: toIsoDate(start),
        endDateOnly: toIsoDate(end),
        startIso: `${toIsoDate(start)}T00:00:00`,
        endIso: `${toIsoDate(end)}T23:59:59`,
        label: `${FULL_MONTHS[viewMonth]} ${viewYear}`,
      };
    }
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const start = getWeekStart(firstOfMonth);
    const lastOfMonth = new Date(viewYear, viewMonth + 1, 0);
    const end = new Date(
      lastOfMonth.getFullYear(),
      lastOfMonth.getMonth(),
      lastOfMonth.getDate() + (6 - lastOfMonth.getDay()),
    );
    return {
      start,
      end,
      startDateOnly: toIsoDate(start),
      endDateOnly: toIsoDate(end),
      startIso: `${toIsoDate(start)}T00:00:00`,
      endIso: `${toIsoDate(end)}T23:59:59`,
      label: `${formatShortDate(start)} – ${formatShortDate(end)}`,
    };
  }, [isEmbedded, viewMode, anchorDate, viewYear, viewMonth]);

  const fetchCalendarData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [evList, bdayList] = await Promise.all([
        getCalendarEvents(activeRange.startIso, activeRange.endIso),
        getCalendarBirthdays(activeRange.startDateOnly, activeRange.endDateOnly),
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
  }, [
    activeRange.startIso,
    activeRange.endIso,
    activeRange.startDateOnly,
    activeRange.endDateOnly,
  ]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  useEffect(() => {
    if (!isAdminOrHr) return;
    Promise.allSettled([getCalendarDepartments(), getCalendarEmployees()]).then(
      ([deptRes, empRes]) => {
        if (deptRes.status === "fulfilled") setDepartments(deptRes.value);
        if (empRes.status === "fulfilled") setEmployees(empRes.value);
      },
    );
  }, [isAdminOrHr]);

  const employeeNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const emp of employees) {
      const cleanName = emp.name.replace(/\s*\([^)]*\)\s*$/, "").trim();
      map.set(emp.id, cleanName || emp.name);
    }
    return map;
  }, [employees]);

  const resolveAddedBy = useCallback(
    (ev: CalendarEventItem): string => {
      if (ev.isBirthday) return "System (Auto)";
      if (ev.id <= -1000000) return "Holiday Master";
      if (ev.createdByEmployeeId > 0) {
        return employeeNameMap.get(ev.createdByEmployeeId) || "Admin / HR";
      }
      return "Admin / HR";
    },
    [employeeNameMap],
  );

  const allMerged = useMemo(() => {
    const merged = [...events, ...birthdays];
    return merged.sort((a, b) => a.startDateTime.localeCompare(b.startDateTime));
  }, [events, birthdays]);

  const categoryCounts = useMemo(() => {
    return {
      All: allMerged.length,
      Events: allMerged.filter((e) => matchesCategory(e, "Events")).length,
      Holidays: allMerged.filter((e) => matchesCategory(e, "Holidays")).length,
      Birthdays: allMerged.filter((e) => matchesCategory(e, "Birthdays")).length,
      Meetings: allMerged.filter((e) => matchesCategory(e, "Meetings")).length,
    };
  }, [allMerged]);

  const eventTypeOptions = useMemo(() => {
    const set = new Set<string>([
      "Company Event",
      "Meeting",
      "Training",
      "Holiday",
      "Celebration",
      "Birthday",
      "Reminder",
      "Other",
    ]);
    for (const ev of allMerged) {
      if (ev.eventType.trim()) set.add(ev.eventType.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allMerged]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allMerged.filter((ev) => {
      if (!matchesCategory(ev, category)) return false;
      if (eventTypeFilter !== "All" && ev.eventType !== eventTypeFilter) return false;
      if (audienceFilter !== "All" && ev.audienceType !== audienceFilter) return false;
      if (dateFilter !== "") {
        const s = ev.startDateTime.split("T")[0];
        const e = ev.endDateTime.split("T")[0];
        if (dateFilter < s || dateFilter > e) return false;
      }
      if (!q) return true;
      return (
        ev.eventTitle.toLowerCase().includes(q) ||
        ev.eventType.toLowerCase().includes(q) ||
        ev.audienceType.toLowerCase().includes(q) ||
        resolveAddedBy(ev).toLowerCase().includes(q) ||
        (ev.description || "").toLowerCase().includes(q) ||
        (ev.locationOrLink || "").toLowerCase().includes(q)
      );
    });
  }, [
    allMerged,
    category,
    eventTypeFilter,
    audienceFilter,
    dateFilter,
    searchQuery,
    resolveAddedBy,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [category, eventTypeFilter, audienceFilter, dateFilter, searchQuery, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedItems = useMemo(
    () => filteredItems.slice(startIdx, startIdx + rowsPerPage),
    [filteredItems, startIdx, rowsPerPage],
  );

  const itemsForDate = useCallback(
    (dateIso: string): CalendarEventItem[] =>
      filteredItems.filter((ev) => {
        const s = ev.startDateTime.split("T")[0];
        const e = ev.endDateTime.split("T")[0];
        return dateIso >= s && dateIso <= e;
      }),
    [filteredItems],
  );

  const monthCells = useMemo((): GridCell[] => {
    const cells: GridCell[] = [];
    const cursor = new Date(
      activeRange.start.getFullYear(),
      activeRange.start.getMonth(),
      activeRange.start.getDate(),
    );
    while (cursor <= activeRange.end) {
      cells.push({
        dateIso: toIsoDate(cursor),
        dayNum: cursor.getDate(),
        isCurrentMonth: cursor.getMonth() === viewMonth,
        isSunday: cursor.getDay() === 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return cells;
  }, [activeRange.start, activeRange.end, viewMonth]);

  const weekDaysList = useMemo((): Date[] => {
    const start = getWeekStart(anchorDate);
    const list: Date[] = [];
    for (let i = 0; i < 7; i++) {
      list.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    }
    return list;
  }, [anchorDate]);

  const handlePrev = () => {
    if (!isEmbedded || viewMode === "month") {
      setAnchorDate(new Date(viewYear, viewMonth - 1, 1));
    } else if (viewMode === "week") {
      const next = new Date(anchorDate);
      next.setDate(next.getDate() - 7);
      setAnchorDate(next);
    } else {
      const next = new Date(anchorDate);
      next.setDate(next.getDate() - 1);
      setAnchorDate(next);
      setSelectedDate(toIsoDate(next));
    }
  };

  const handleNext = () => {
    if (!isEmbedded || viewMode === "month") {
      setAnchorDate(new Date(viewYear, viewMonth + 1, 1));
    } else if (viewMode === "week") {
      const next = new Date(anchorDate);
      next.setDate(next.getDate() + 7);
      setAnchorDate(next);
    } else {
      const next = new Date(anchorDate);
      next.setDate(next.getDate() + 1);
      setAnchorDate(next);
      setSelectedDate(toIsoDate(next));
    }
  };

  const handleToday = () => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    setAnchorDate(d);
    setSelectedDate(todayIso);
  };

  const openAddForDate = (dateIso: string) => {
    setSelectedDate(dateIso);
    setSelectedEvent(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const openViewEvent = (ev: CalendarEventItem) => {
    setSelectedEvent(ev);
    setModalMode("view");
    setModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEventItem) => {
    setSelectedEvent(ev);
    setModalMode("edit");
    setModalOpen(true);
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

  const pillConfig: Array<{
    id: CalendarCategory;
    label: string;
    icon: React.ReactElement;
    activeClass: string;
    idleClass: string;
  }> = [
    {
      id: "All",
      label: "All",
      icon: <CalendarIcon className="h-3 w-3" />,
      activeClass: "border-[#153E63] bg-[#153E63] text-white",
      idleClass: "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    },
    {
      id: "Events",
      label: "Events",
      icon: <CalendarDays className="h-3 w-3" />,
      activeClass: "border-[#153E63] bg-[#153E63] text-white",
      idleClass: "border-slate-200 bg-white text-[#153E63] hover:bg-[#153E63]/5",
    },
    {
      id: "Holidays",
      label: "Holidays",
      icon: <Umbrella className="h-3 w-3" />,
      activeClass: "border-rose-600 bg-rose-600 text-white",
      idleClass: "border-slate-200 bg-white text-rose-600 hover:bg-rose-50",
    },
    {
      id: "Birthdays",
      label: "Birthdays",
      icon: <Gift className="h-3 w-3" />,
      activeClass: "border-pink-600 bg-pink-600 text-white",
      idleClass: "border-slate-200 bg-white text-pink-600 hover:bg-pink-50",
    },
    {
      id: "Meetings",
      label: "Meetings",
      icon: <Users className="h-3 w-3" />,
      activeClass: "border-violet-600 bg-violet-600 text-white",
      idleClass: "border-slate-200 bg-white text-violet-700 hover:bg-violet-50",
    },
  ];

  const renderEventRowCard = (ev: CalendarEventItem) => {
    const canEditThis = isAdminOrHr && isEditableCustomEvent(ev);
    return (
      <div
        key={`${ev.id}-${ev.startDateTime}`}
        className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-[#153E63]/20 hover:bg-slate-50/60"
      >
        <div
          onClick={() => openViewEvent(ev)}
          className="min-w-0 flex-1 cursor-pointer"
        >
          <div className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: ev.eventColor || "#2563EB" }}
            />
            <span className="truncate text-sm font-bold text-[#153E63]">
              {ev.eventTitle}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatDisplayDate(ev.startDateTime)} &middot;{" "}
            {formatDisplayTime(ev.startDateTime, ev.isAllDay)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => openViewEvent(ev)}
            className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
            title="View"
          >
            <FaEye className="h-3.5 w-3.5" />
          </button>
          {canEditThis && (
            <>
              <button
                type="button"
                onClick={() => openEditEvent(ev)}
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
    );
  };

  // =========================================================
  // FULL PAGE MODE (/calendar) -> CLEAN LISTING TABLE ONLY
  // =========================================================
  if (!isEmbedded) {
    const companyAndMeetingsCount = categoryCounts.Events + categoryCounts.Meetings;
    const hasFilters =
      category !== "All" ||
      eventTypeFilter !== "All" ||
      audienceFilter !== "All" ||
      dateFilter !== "" ||
      searchQuery.trim() !== "";

    return (
      <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          {/* Header */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-[#153E63]">Company Calendar</h1>
              <p className="mt-1 text-sm text-slate-500">
                {allMerged.length} event{allMerged.length === 1 ? "" : "s"} in{" "}
                {FULL_MONTHS[viewMonth]} {viewYear} &mdash;{" "}
                {companyAndMeetingsCount} company &amp; meetings,{" "}
                {categoryCounts.Holidays} holidays, {categoryCounts.Birthdays} birthdays
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
              <button
                type="button"
                onClick={handleToday}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <CalendarIcon className="h-4 w-4" />
                <span>Today</span>
              </button>

              <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-1.5 py-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="w-[148px]">
                  <SearchableSelect
                    value={viewMonth}
                    isSearchable={true}
                    isClearable={false}
                    portal={true}
                    minHeight="34px"
                    options={FULL_MONTHS.map(
                      (m, idx): SearchableOption => ({ value: idx, label: m }),
                    )}
                    onChange={(val: string | number | null) => {
                      if (val !== null) {
                        setAnchorDate(new Date(viewYear, Number(val), 1));
                      }
                    }}
                  />
                </div>
                <div className="w-[108px]">
                  <SearchableSelect
                    value={viewYear}
                    isSearchable={true}
                    isClearable={false}
                    portal={true}
                    minHeight="34px"
                    options={yearOptions.map(
                      (y): SearchableOption => ({ value: y, label: String(y) }),
                    )}
                    onChange={(val: string | number | null) => {
                      if (val !== null) {
                        setAnchorDate(new Date(Number(val), viewMonth, 1));
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={fetchCalendarData}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>

              {isAdminOrHr && (
                <button
                  type="button"
                  onClick={() => openAddForDate(selectedDate)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#153E63] px-3.5 py-2 text-sm font-bold text-white transition hover:bg-[#FF7900] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Event</span>
                </button>
              )}
            </div>
          </div>

          {/* Filters Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5">
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, type, added by, location..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-40">
                <SearchableSelect
                  value={category}
                  isSearchable={true}
                  isClearable={false}
                  portal={true}
                  minHeight="38px"
                  options={[
                    { value: "All", label: "All Categories" },
                    { value: "Events", label: "Events" },
                    { value: "Meetings", label: "Meetings" },
                    { value: "Holidays", label: "Holidays" },
                    { value: "Birthdays", label: "Birthdays" },
                  ]}
                  onChange={(val: string | number | null) =>
                    setCategory(
                      val !== null ? (String(val) as CalendarCategory) : "All",
                    )
                  }
                />
              </div>

              <div className="w-44">
                <SearchableSelect
                  value={eventTypeFilter}
                  isSearchable={true}
                  isClearable={false}
                  portal={true}
                  minHeight="38px"
                  options={[
                    { value: "All", label: "All Event Types" },
                    ...eventTypeOptions.map(
                      (opt): SearchableOption => ({ value: opt, label: opt }),
                    ),
                  ]}
                  onChange={(val: string | number | null) =>
                    setEventTypeFilter(val !== null ? String(val) : "All")
                  }
                />
              </div>

              <div className="w-40">
                <SearchableSelect
                  value={audienceFilter}
                  isSearchable={true}
                  isClearable={false}
                  portal={true}
                  minHeight="38px"
                  options={[
                    { value: "All", label: "All Audiences" },
                    { value: "Departments", label: "Departments" },
                    { value: "Employees", label: "Employees" },
                  ]}
                  onChange={(val: string | number | null) =>
                    setAudienceFilter(val !== null ? String(val) : "All")
                  }
                />
              </div>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#FF7900]"
              />

              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory("All");
                    setEventTypeFilter("All");
                    setAudienceFilter("All");
                    setDateFilter("");
                    setSearchQuery("");
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Listing Table */}
          <div className="overflow-x-auto rounded-none border border-slate-200">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Sr. No.
                  </th>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide">
                    Event Title
                  </th>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Event Type
                  </th>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Event Date
                  </th>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Start Time
                  </th>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    End Time
                  </th>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Audience
                  </th>
                  <th className="px-3 py-3 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Added By
                  </th>
                  <th className="px-3 py-3 text-right text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                      Loading events...
                    </td>
                  </tr>
                ) : pagedItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500">
                      No events found for the selected month and filters.
                    </td>
                  </tr>
                ) : (
                  pagedItems.map((ev, idx) => {
                    const canEditThis = isAdminOrHr && isEditableCustomEvent(ev);
                    const startDateStr = ev.startDateTime.split("T")[0];
                    const endDateStr = ev.endDateTime.split("T")[0];
                    const dateDisplay =
                      startDateStr === endDateStr
                        ? formatDisplayDate(startDateStr)
                        : `${formatDisplayDate(startDateStr)} – ${formatDisplayDate(endDateStr)}`;
                    const audienceLabel =
                      ev.audienceType === "All"
                        ? "All Employees"
                        : ev.audienceType === "Departments"
                          ? `Departments (${ev.departmentIds.length})`
                          : `Employees (${ev.employeeIds.length})`;

                    return (
                      <tr key={`${ev.id}-${ev.startDateTime}-${idx}`} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm font-medium text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: ev.eventColor || "#2563EB" }}
                            />
                            <div className="min-w-0">
                              <span className="block text-[15px] font-bold text-[#153E63]">
                                {ev.eventTitle}
                              </span>
                              {ev.locationOrLink && (
                                <span className="block truncate text-xs text-slate-500">
                                  {ev.locationOrLink}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5">
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-semibold text-white"
                            style={{ backgroundColor: ev.eventColor || "#2563EB" }}
                          >
                            {ev.eventType}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm font-medium text-slate-700">
                          {dateDisplay}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm text-slate-700">
                          {formatDisplayTime(ev.startDateTime, ev.isAllDay)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm text-slate-700">
                          {formatDisplayTime(ev.endDateTime, ev.isAllDay)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5">
                          <span className="inline-flex rounded-full border border-[#153E63]/20 bg-[#153E63]/10 px-2.5 py-0.5 text-[13px] font-semibold text-[#153E63]">
                            {audienceLabel}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm font-medium text-slate-700">
                          {resolveAddedBy(ev)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openViewEvent(ev)}
                              className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                              title="View"
                            >
                              <FaEye className="h-3.5 w-3.5" />
                            </button>
                            {canEditThis && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditEvent(ev)}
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
            <Pagination
              totalItems={filteredItems.length}
              rowsPerPage={rowsPerPage}
              setRowsPerPage={setRowsPerPage}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
            />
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
          isOpen={deleteTarget !== null}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDeleteConfirm}
          title="Delete Calendar Event"
          message={`Are you sure you want to delete "${deleteTarget?.eventTitle || "this event"}"?`}
          confirmText="Delete"
        />
      </div>
    );
  }

  // =========================================================
  // EMBEDDED DASHBOARD MODE -> SINGLE-LINE TOOLBAR + GRID
  // =========================================================
  return (
    <div className="w-full">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        {/* Card Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#153E63]/20 bg-[#153E63]/10 text-[#153E63]">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <h2 className="text-xl font-bold text-[#153E63]">Company Calendar</h2>
        </div>

        {/* Single-Line Toolbar (strictly 1 horizontal row on desktop) */}
        <div className="overflow-x-auto border-b border-slate-100 pb-3">
          <div className="flex min-w-max flex-nowrap items-center justify-between gap-1.5">
            {/* Category Pills */}
            <div className="flex flex-nowrap items-center gap-1.5">
              {pillConfig.map((p) => {
                const active = category === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setCategory(p.id)}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      active ? p.activeClass : p.idleClass
                    }`}
                  >
                    {p.id !== "All" && p.icon}
                    <span>
                      {p.label} ({categoryCounts[p.id]})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Controls */}
            <div className="flex flex-nowrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleToday}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <CalendarIcon className="h-3 w-3" />
                <span>Today</span>
              </button>

              <div className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-1 py-0.5">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="rounded p-0.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  title="Previous"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                {viewMode === "month" ? (
                  <div className="flex items-center gap-0.5 px-0.5">
                    <select
                      value={viewMonth}
                      onChange={(e) =>
                        setAnchorDate(new Date(viewYear, Number(e.target.value), 1))
                      }
                      className="bg-transparent text-[11px] font-bold text-[#153E63] outline-none cursor-pointer"
                    >
                      {SHORT_MONTHS.map((m, idx) => (
                        <option key={m} value={idx}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <select
                      value={viewYear}
                      onChange={(e) =>
                        setAnchorDate(new Date(Number(e.target.value), viewMonth, 1))
                      }
                      className="bg-transparent text-[11px] font-bold text-[#153E63] outline-none cursor-pointer"
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="whitespace-nowrap px-1.5 text-[11px] font-bold text-[#153E63]">
                    {viewMode === "week"
                      ? `${pad(activeRange.start.getDate())} ${SHORT_MONTHS[activeRange.start.getMonth()]} – ${formatShortDate(activeRange.end)}`
                      : `${formatDayHeader(anchorDate)} ${anchorDate.getFullYear()}`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded p-0.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  title="Next"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="inline-flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {(
                  [
                    { id: "month", label: "Month", icon: <CalendarDays className="h-3 w-3" /> },
                    { id: "week", label: "Week", icon: <List className="h-3 w-3" /> },
                    { id: "day", label: "Day", icon: <CalendarIcon className="h-3 w-3" /> },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewMode(v.id)}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                      viewMode === v.id
                        ? "bg-[#153E63] text-white shadow-2xs"
                        : "text-slate-600 hover:text-[#153E63]"
                    }`}
                  >
                    {v.icon}
                    <span>{v.label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigate("/hrms/calendar")}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#153E63] transition hover:border-[#153E63] hover:text-[#153E63] cursor-pointer"
              >
                <span>Full Calendar</span>
                <ExternalLink className="h-3 w-3" />
              </button>

              {isAdminOrHr && (
                <button
                  type="button"
                  onClick={() => openAddForDate(selectedDate)}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#153E63] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#103454] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Event</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Split Layout: Calendar Grid + Upcoming Events */}
        {isLoading ? (
          <div className="py-16 text-center text-slate-500">
            <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
            Loading calendar...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* LEFT: Month / Week / Day View */}
            <div className="lg:col-span-2">
              {viewMode === "month" && (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="grid grid-cols-7 border-b border-slate-200 text-center text-[11px] font-bold uppercase tracking-wider">
                    {WEEK_DAYS.map((day, idx) => (
                      <div
                        key={day}
                        className={`py-2.5 ${
                          idx === 0
                            ? "bg-rose-50 text-rose-600"
                            : "bg-slate-50/80 text-slate-600"
                        }`}
                      >
                        {day}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 bg-white">
                    {monthCells.map((cell) => {
                      const dayItems = itemsForDate(cell.dateIso);
                      const isToday = cell.dateIso === todayIso;
                      const isSelected = cell.dateIso === selectedDate;
                      return (
                        <div
                          key={cell.dateIso}
                          onClick={() => setSelectedDate(cell.dateIso)}
                          onDoubleClick={() => {
                            if (isAdminOrHr) openAddForDate(cell.dateIso);
                          }}
                          className={`group relative min-h-[96px] cursor-pointer p-2 transition ${
                            cell.isSunday
                              ? "bg-rose-50/35 hover:bg-rose-50/60"
                              : "bg-white hover:bg-slate-50"
                          } ${isSelected ? "ring-2 ring-inset ring-blue-500" : ""}`}
                        >
                          <div className="mb-1.5 flex items-center justify-between">
                            <span
                              className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 text-xs font-bold ${
                                isToday
                                  ? "bg-[#153E63] text-white"
                                  : cell.isSunday
                                    ? "bg-rose-100/80 text-rose-600"
                                    : cell.isCurrentMonth
                                      ? "text-slate-800"
                                      : "text-slate-400"
                              }`}
                            >
                              {cell.dayNum}
                            </span>
                            {isAdminOrHr && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAddForDate(cell.dateIso);
                                }}
                                className="hidden rounded p-0.5 text-slate-400 hover:bg-[#153E63]/5 hover:text-[#153E63] group-hover:inline-flex cursor-pointer"
                                title="Add event on this date"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                          <div className="space-y-1">
                            {dayItems.slice(0, 2).map((ev) => (
                              <div
                                key={`${ev.id}-${ev.startDateTime}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openViewEvent(ev);
                                }}
                                className="truncate rounded px-1.5 py-0.5 text-[11px] font-semibold text-white"
                                style={{ backgroundColor: ev.eventColor || "#2563EB" }}
                                title={ev.eventTitle}
                              >
                                {ev.eventTitle}
                              </div>
                            ))}
                            {dayItems.length > 2 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAnchorDate(parseIsoDate(cell.dateIso));
                                  setSelectedDate(cell.dateIso);
                                  setViewMode("day");
                                }}
                                className="px-1 text-[10px] font-bold text-[#153E63] hover:underline cursor-pointer"
                              >
                                +{dayItems.length - 2} more
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {viewMode === "week" && (
                <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
                  {weekDaysList.map((d) => {
                    const iso = toIsoDate(d);
                    const isSunday = d.getDay() === 0;
                    const isToday = iso === todayIso;
                    const dayItems = itemsForDate(iso);
                    return (
                      <div
                        key={iso}
                        className={`rounded-xl border p-3.5 transition ${
                          isToday
                            ? "border-[#153E63]/40 bg-[#153E63]/5"
                            : isSunday
                              ? "border-rose-100 bg-rose-50/40"
                              : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span
                            className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-bold ${
                              isToday
                                ? "bg-[#153E63] text-white"
                                : isSunday
                                  ? "bg-rose-100 text-rose-700"
                                  : "text-[#153E63]"
                            }`}
                          >
                            {formatDayHeader(d)}
                          </span>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span>{dayItems.length} events</span>
                            {isAdminOrHr && (
                              <button
                                type="button"
                                onClick={() => openAddForDate(iso)}
                                className="rounded p-1 text-slate-500 hover:bg-[#153E63]/5 hover:text-[#153E63] cursor-pointer"
                                title="Add event"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        {dayItems.length === 0 ? (
                          <p className="text-xs text-slate-400">No events scheduled</p>
                        ) : (
                          <div className="space-y-2">{dayItems.map(renderEventRowCard)}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {viewMode === "day" && (
                <div
                  className={`rounded-xl border p-4 ${
                    anchorDate.getDay() === 0
                      ? "border-rose-200 bg-rose-50/35"
                      : "border-[#153E63]/30 bg-[#153E63]/5"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex rounded-lg bg-[#153E63] px-3 py-1 text-xs font-bold text-white">
                      {formatDayHeader(anchorDate)}
                    </span>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{itemsForDate(toIsoDate(anchorDate)).length} events</span>
                      {isAdminOrHr && (
                        <button
                          type="button"
                          onClick={() => openAddForDate(toIsoDate(anchorDate))}
                          className="rounded p-1 text-slate-500 hover:bg-[#153E63]/10 hover:text-[#153E63] cursor-pointer"
                          title="Add event"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  {itemsForDate(toIsoDate(anchorDate)).length === 0 ? (
                    <p className="py-6 text-xs text-slate-400">No events scheduled</p>
                  ) : (
                    <div className="space-y-2.5">
                      {itemsForDate(toIsoDate(anchorDate)).map(renderEventRowCard)}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* RIGHT: Upcoming Events Panel */}
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#153E63]/10 text-[#153E63]">
                    <CalendarIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#153E63]">
                      Upcoming Events ({filteredItems.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">{activeRange.label}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/hrms/calendar")}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#153E63] hover:text-[#103454] cursor-pointer"
                >
                  <span>View All</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {filteredItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                  <CalendarIcon className="mb-2 h-9 w-9 text-slate-300" />
                  <p className="text-sm font-medium text-slate-400">
                    No events scheduled in this period.
                  </p>
                </div>
              ) : (
                <div className="max-h-[440px] space-y-2.5 overflow-y-auto pr-1">
                  {filteredItems.map(renderEventRowCard)}
                </div>
              )}
            </div>
          </div>
        )}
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
        isOpen={deleteTarget !== null}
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

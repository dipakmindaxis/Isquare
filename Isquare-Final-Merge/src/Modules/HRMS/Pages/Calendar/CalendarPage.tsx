import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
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
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";

type CalendarFilterType = "All" | "Events" | "Holidays" | "Birthdays" | "Meetings";
type CalendarViewMode = "month" | "week" | "day";
type SidePanelMode = "upcoming" | "selected";

interface GridCell {
  dateIso: string;
  dayNum: number;
  inCurrentMonth: boolean;
  isSunday: boolean;
}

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
];

const toIsoDate = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const parseIsoLocal = (dateIso: string): Date => {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const isSundayDate = (dateIso: string): boolean => {
  if (!dateIso) return false;
  const d = parseIsoLocal(dateIso);
  return !Number.isNaN(d.getTime()) && d.getDay() === 0;
};

const formatDisplayDate = (dateIso: string): string => {
  if (!dateIso) return "-";
  const d = parseIsoLocal(dateIso);
  if (Number.isNaN(d.getTime())) return dateIso;
  return `${String(d.getDate()).padStart(2, "0")} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const formatTime12h = (isoDateTime: string): string => {
  if (!isoDateTime || !isoDateTime.includes("T")) return "";
  const timePart = isoDateTime.split("T")[1] || "";
  const [hStr, mStr] = timePart.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timePart.slice(0, 5);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
};

const formatEventTimeLabel = (ev: CalendarEventItem): string => {
  if (ev.isAllDay) return "All Day";
  const start = formatTime12h(ev.startDateTime);
  const end = formatTime12h(ev.endDateTime);
  return start && end ? `${start} - ${end}` : start || "All Day";
};

const getEventCategory = (
  ev: CalendarEventItem,
): Exclude<CalendarFilterType, "All"> => {
  const norm = (ev.eventType || "").trim().toLowerCase();
  if (ev.isBirthday || norm === "birthday") return "Birthdays";
  if (norm === "holiday") return "Holidays";
  if (norm === "meeting") return "Meetings";
  return "Events";
};

const isEditableCustomEvent = (ev: CalendarEventItem): boolean =>
  ev.id > 0 && !ev.isBirthday && ev.eventType.toLowerCase() !== "holiday";

const renderEventIcon = (ev: CalendarEventItem, sizeClass = "h-3 w-3") => {
  const cat = getEventCategory(ev);
  if (cat === "Birthdays") return <Gift className={sizeClass} />;
  if (cat === "Holidays") return <Umbrella className={sizeClass} />;
  if (cat === "Meetings") return <Users className={sizeClass} />;
  return <Sparkles className={sizeClass} />;
};

const CalendarPage: React.FC = () => {
  const { user } = useAuth();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");

  const scheduleSectionRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toIsoDate(today), [today]);

  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [sidePanelMode, setSidePanelMode] = useState<SidePanelMode>("upcoming");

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

  // Build visible month grid cells (including leading/trailing days so every week row is 7 columns)
  const monthGridCells = useMemo<GridCell[]>(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const firstDay = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;

    const cells: GridCell[] = [];
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(viewYear, viewMonth, 1 - firstDay + i);
      cells.push({
        dateIso: toIsoDate(cellDate),
        dayNum: cellDate.getDate(),
        inCurrentMonth:
          cellDate.getFullYear() === viewYear &&
          cellDate.getMonth() === viewMonth,
        isSunday: cellDate.getDay() === 0,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Build 7 cells for the active Week view containing selectedDate
  const weekCells = useMemo<GridCell[]>(() => {
    const anchor = parseIsoLocal(selectedDate);
    const startOfWeek = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() - anchor.getDay(),
    );
    const cells: GridCell[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(
        startOfWeek.getFullYear(),
        startOfWeek.getMonth(),
        startOfWeek.getDate() + i,
      );
      cells.push({
        dateIso: toIsoDate(d),
        dayNum: d.getDate(),
        inCurrentMonth:
          d.getFullYear() === viewYear && d.getMonth() === viewMonth,
        isSunday: d.getDay() === 0,
      });
    }
    return cells;
  }, [selectedDate, viewYear, viewMonth]);

  // Dynamic fetch range covering the full visible grid or active week/month
  const activeRange = useMemo(() => {
    let startDateOnly: string;
    let endDateOnly: string;

    if (viewMode === "week" && weekCells.length === 7) {
      startDateOnly = weekCells[0].dateIso;
      endDateOnly = weekCells[6].dateIso;
    } else {
      startDateOnly = monthGridCells[0]?.dateIso || toIsoDate(new Date(viewYear, viewMonth, 1));
      endDateOnly =
        monthGridCells[monthGridCells.length - 1]?.dateIso ||
        toIsoDate(new Date(viewYear, viewMonth + 1, 0));
    }

    return {
      startIso: `${startDateOnly}T00:00:00`,
      endIso: `${endDateOnly}T23:59:59`,
      startDateOnly,
      endDateOnly,
    };
  }, [viewMode, weekCells, monthGridCells, viewYear, viewMonth]);

  const fetchCalendarData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [evList, bdayList] = await Promise.all([
        getCalendarEvents(activeRange.startIso, activeRange.endIso),
        getCalendarBirthdays(
          activeRange.startDateOnly,
          activeRange.endDateOnly,
        ),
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
  }, [activeRange]);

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

  // All items matching search (before category pill filter) for dynamic counts
  const searchedItems = useMemo(() => {
    const all = [...events, ...birthdays];
    const q = searchQuery.trim().toLowerCase();
    return all
      .filter((item) => {
        if (!q) return true;
        return (
          item.eventTitle.toLowerCase().includes(q) ||
          item.eventType.toLowerCase().includes(q) ||
          (item.locationOrLink || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.startDateTime.localeCompare(b.startDateTime));
  }, [events, birthdays, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CalendarFilterType, number> = {
      All: searchedItems.length,
      Events: 0,
      Holidays: 0,
      Birthdays: 0,
      Meetings: 0,
    };
    for (const item of searchedItems) {
      counts[getEventCategory(item)] += 1;
    }
    return counts;
  }, [searchedItems]);

  const combinedItems = useMemo(() => {
    if (filterType === "All") return searchedItems;
    return searchedItems.filter((item) => getEventCategory(item) === filterType);
  }, [searchedItems, filterType]);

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

  const upcomingItems = useMemo(() => {
    const inRange = combinedItems.filter((item) => {
      const end = item.endDateTime.split("T")[0] || item.startDateTime.split("T")[0];
      return end >= activeRange.startDateOnly;
    });
    return inRange;
  }, [combinedItems, activeRange.startDateOnly]);

  const yearOptions = useMemo(() => {
    const list: number[] = [];
    for (let y = viewYear - 5; y <= viewYear + 5; y++) {
      list.push(y);
    }
    return list;
  }, [viewYear]);

  const handleSelectDate = (dateIso: string) => {
    setSelectedDate(dateIso);
    const d = parseIsoLocal(dateIso);
    if (d.getFullYear() !== viewYear || d.getMonth() !== viewMonth) {
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
    setSidePanelMode("selected");
  };

  const handlePrev = () => {
    if (viewMode === "month") {
      const nextMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const nextYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      setViewMonth(nextMonth);
      setViewYear(nextYear);
      setSelectedDate(toIsoDate(new Date(nextYear, nextMonth, 1)));
      return;
    }
    const anchor = parseIsoLocal(selectedDate);
    const step = viewMode === "week" ? -7 : -1;
    const next = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + step,
    );
    setSelectedDate(toIsoDate(next));
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleNext = () => {
    if (viewMode === "month") {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      setViewMonth(nextMonth);
      setViewYear(nextYear);
      setSelectedDate(toIsoDate(new Date(nextYear, nextMonth, 1)));
      return;
    }
    const anchor = parseIsoLocal(selectedDate);
    const step = viewMode === "week" ? 7 : 1;
    const next = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + step,
    );
    setSelectedDate(toIsoDate(next));
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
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

  const openViewModal = (ev: CalendarEventItem) => {
    setSelectedEvent(ev);
    setModalMode("view");
    setModalOpen(true);
  };

  const openAddModal = (dateOverride?: string) => {
    if (dateOverride) {
      setSelectedDate(dateOverride);
    }
    setSelectedEvent(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const isSelectedSunday = isSundayDate(selectedDate);
  const sideListItems =
    sidePanelMode === "upcoming" ? upcomingItems : selectedDayItems;

  const filterPillConfig: {
    id: CalendarFilterType;
    label: string;
    icon: React.ReactNode;
    activeClass: string;
  }[] = [
    {
      id: "All",
      label: "All",
      icon: <CalendarIcon className="h-3.5 w-3.5" />,
      activeClass: "bg-[#153E63] text-white border-[#153E63]",
    },
    {
      id: "Events",
      label: "Events",
      icon: <Sparkles className="h-3.5 w-3.5" />,
      activeClass: "bg-blue-600 text-white border-blue-600",
    },
    {
      id: "Holidays",
      label: "Holidays",
      icon: <Umbrella className="h-3.5 w-3.5" />,
      activeClass: "bg-emerald-600 text-white border-emerald-600",
    },
    {
      id: "Birthdays",
      label: "Birthdays",
      icon: <Gift className="h-3.5 w-3.5" />,
      activeClass: "bg-pink-600 text-white border-pink-600",
    },
    {
      id: "Meetings",
      label: "Meetings",
      icon: <Users className="h-3.5 w-3.5" />,
      activeClass: "bg-violet-600 text-white border-violet-600",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page Title */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#153E63]">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="border-b-2 border-[#FF7900] pb-1 text-2xl font-bold tracking-[-0.02em] text-[#153E63]">
                Company Calendar
              </h2>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, holidays..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#153E63]"
            />
          </div>
        </div>

        {/* Main Calendar Container */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {/* Dynamic Category Pills + Navigation + View Mode + Add Event */}
          <div className="mb-5 flex flex-col gap-3 border-b border-slate-100 pb-4 xl:flex-row xl:items-center xl:justify-between">
            {/* Category Filter Pills with Dynamic Counts */}
            <div className="flex flex-wrap items-center gap-2">
              {filterPillConfig.map((pill) => {
                const isActive = filterType === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFilterType(pill.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isActive
                        ? `${pill.activeClass} shadow-xs`
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {pill.icon}
                    <span>
                      {pill.label} ({categoryCounts[pill.id]})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Navigation + View Switcher + Add Event */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToday}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#153E63] transition hover:bg-slate-50 cursor-pointer"
              >
                Today
              </button>

              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/70 px-1.5 py-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="rounded-lg p-1 text-slate-600 transition hover:bg-white hover:text-[#153E63] cursor-pointer"
                  title="Previous"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <select
                  value={viewMonth}
                  onChange={(e) => {
                    const nextMonth = Number(e.target.value);
                    setViewMonth(nextMonth);
                    setSelectedDate(toIsoDate(new Date(viewYear, nextMonth, 1)));
                  }}
                  className="rounded-lg bg-transparent px-1.5 py-0.5 text-xs font-bold text-[#153E63] outline-none cursor-pointer"
                  aria-label="Select Month"
                >
                  {SHORT_MONTHS.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  value={viewYear}
                  onChange={(e) => {
                    const nextYear = Number(e.target.value);
                    setViewYear(nextYear);
                    setSelectedDate(toIsoDate(new Date(nextYear, viewMonth, 1)));
                  }}
                  className="rounded-lg bg-transparent px-1.5 py-0.5 text-xs font-bold text-[#153E63] outline-none cursor-pointer"
                  aria-label="Select Year"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-lg p-1 text-slate-600 transition hover:bg-white hover:text-[#153E63] cursor-pointer"
                  title="Next"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                {(
                  [
                    {
                      id: "month",
                      label: "Month",
                      icon: <LayoutGrid className="h-3.5 w-3.5" />,
                    },
                    {
                      id: "week",
                      label: "Week",
                      icon: <CalendarDays className="h-3.5 w-3.5" />,
                    },
                    {
                      id: "day",
                      label: "Day",
                      icon: <List className="h-3.5 w-3.5" />,
                    },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setViewMode(mode.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                      viewMode === mode.id
                        ? "bg-[#153E63] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {mode.icon}
                    <span>{mode.label}</span>
                  </button>
                ))}
              </div>

              {isAdminOrHr && (
                <button
                  type="button"
                  onClick={() => openAddModal()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#103454] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Event</span>
                </button>
              )}
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-slate-500">
              <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
              Loading calendar...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Left 2/3: Month / Week / Day Grid */}
              <div className="lg:col-span-2">
                {viewMode === "month" && (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="grid grid-cols-7 bg-[#FF7900] text-center text-xs font-semibold uppercase tracking-wider text-white">
                      {WEEK_DAYS.map((day) => (
                        <div
                          key={day}
                          className={`py-2.5 ${day === "Sun" ? "bg-rose-600" : ""}`}
                        >
                          {day}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 bg-white">
                      {monthGridCells.map((cell) => {
                        const dayItems = itemsForDate(cell.dateIso);
                        const isToday = cell.dateIso === todayIso;
                        const isSelected = cell.dateIso === selectedDate;
                        return (
                          <div
                            key={cell.dateIso}
                            onClick={() => handleSelectDate(cell.dateIso)}
                            className={`min-h-[96px] cursor-pointer p-1.5 transition ${
                              isSelected
                                ? "bg-blue-50/70 ring-2 ring-inset ring-[#153E63]"
                                : cell.isSunday
                                  ? "bg-rose-50/50 hover:bg-rose-50"
                                  : cell.inCurrentMonth
                                    ? "hover:bg-slate-50"
                                    : "bg-slate-50/60 hover:bg-slate-100/70"
                            }`}
                          >
                            <div className="mb-1 flex items-center justify-between">
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                                  isToday
                                    ? cell.isSunday
                                      ? "bg-rose-600 font-bold text-white"
                                      : "bg-[#FF7900] font-bold text-white"
                                    : cell.isSunday
                                      ? cell.inCurrentMonth
                                        ? "font-bold text-rose-600"
                                        : "font-semibold text-rose-400"
                                      : cell.inCurrentMonth
                                        ? "font-semibold text-slate-700"
                                        : "font-medium text-slate-400"
                                }`}
                              >
                                {cell.dayNum}
                              </span>
                              {dayItems.length > 0 ? (
                                <span className="text-[10px] font-semibold text-slate-400">
                                  {dayItems.length}
                                </span>
                              ) : cell.isSunday ? (
                                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600">
                                  Holiday
                                </span>
                              ) : null}
                            </div>

                            <div className="space-y-1">
                              {dayItems.slice(0, 2).map((ev) => (
                                <div
                                  key={`${ev.id}-${ev.startDateTime}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openViewModal(ev);
                                  }}
                                  className="flex items-center gap-1 truncate rounded px-1.5 py-0.5 text-[11px] font-medium text-white shadow-2xs"
                                  style={{
                                    backgroundColor: ev.eventColor || "#2563EB",
                                  }}
                                  title={`${ev.eventTitle} (${formatEventTimeLabel(ev)})`}
                                >
                                  <span className="shrink-0">
                                    {renderEventIcon(ev, "h-2.5 w-2.5")}
                                  </span>
                                  <span className="truncate">{ev.eventTitle}</span>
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
                )}

                {viewMode === "week" && (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="grid grid-cols-7 bg-[#FF7900] text-center text-xs font-semibold uppercase tracking-wider text-white">
                      {weekCells.map((cell, idx) => (
                        <div
                          key={cell.dateIso}
                          className={`py-2.5 ${cell.isSunday ? "bg-rose-600" : ""}`}
                        >
                          <div>{WEEK_DAYS[idx]}</div>
                          <div className="text-[11px] font-bold opacity-95">
                            {cell.dayNum} {SHORT_MONTHS[parseIsoLocal(cell.dateIso).getMonth()]}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 divide-y divide-slate-200 bg-white sm:grid-cols-7 sm:divide-x sm:divide-y-0">
                      {weekCells.map((cell) => {
                        const dayItems = itemsForDate(cell.dateIso);
                        const isToday = cell.dateIso === todayIso;
                        const isSelected = cell.dateIso === selectedDate;
                        return (
                          <div
                            key={cell.dateIso}
                            onClick={() => handleSelectDate(cell.dateIso)}
                            className={`min-h-[280px] cursor-pointer p-2 transition ${
                              isSelected
                                ? "bg-blue-50/60 ring-2 ring-inset ring-[#153E63]"
                                : cell.isSunday
                                  ? "bg-rose-50/50 hover:bg-rose-50"
                                  : "hover:bg-slate-50"
                            }`}
                          >
                            <div className="mb-2 flex items-center justify-between">
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                                  isToday
                                    ? cell.isSunday
                                      ? "bg-rose-600 font-bold text-white"
                                      : "bg-[#FF7900] font-bold text-white"
                                    : cell.isSunday
                                      ? "font-bold text-rose-600"
                                      : "font-semibold text-slate-700"
                                }`}
                              >
                                {cell.dayNum}
                              </span>
                              {cell.isSunday && (
                                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600">
                                  Holiday
                                </span>
                              )}
                            </div>

                            {dayItems.length === 0 ? (
                              <p className="py-6 text-center text-[11px] text-slate-400">
                                {cell.isSunday ? "Weekly Off" : "No items"}
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                {dayItems.map((ev) => (
                                  <button
                                    key={`${ev.id}-${ev.startDateTime}`}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openViewModal(ev);
                                    }}
                                    className="w-full rounded-lg p-2 text-left text-white shadow-2xs transition hover:opacity-95 cursor-pointer"
                                    style={{
                                      backgroundColor:
                                        ev.eventColor || "#2563EB",
                                    }}
                                  >
                                    <div className="flex items-center gap-1 text-[10px] font-semibold opacity-90">
                                      {renderEventIcon(ev, "h-3 w-3")}
                                      <span className="truncate">
                                        {formatEventTimeLabel(ev)}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 truncate text-xs font-bold">
                                      {ev.eventTitle}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {viewMode === "day" && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white ${
                        isSelectedSunday ? "bg-rose-600" : "bg-[#FF7900]"
                      }`}
                    >
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider opacity-90">
                          {WEEK_DAYS[parseIsoLocal(selectedDate).getDay()]}
                        </span>
                        <h4 className="text-lg font-bold">
                          {formatDisplayDate(selectedDate)}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        {isSelectedSunday && (
                          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white">
                            Sunday Holiday
                          </span>
                        )}
                        {isAdminOrHr && (
                          <button
                            type="button"
                            onClick={() => openAddModal(selectedDate)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#153E63] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#103454] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add on This Day</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 p-4">
                      {selectedDayItems.length === 0 ? (
                        <div className="py-12 text-center text-sm text-slate-500">
                          <CalendarIcon className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                          {isSelectedSunday
                            ? "Sunday Weekly Holiday — no additional events scheduled."
                            : "No events, holidays, or birthdays scheduled for this day."}
                        </div>
                      ) : (
                        selectedDayItems.map((ev) => {
                          const canEditThis =
                            isAdminOrHr && isEditableCustomEvent(ev);
                          return (
                            <div
                              key={`${ev.id}-${ev.startDateTime}`}
                              className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                                    style={{
                                      backgroundColor:
                                        ev.eventColor || "#2563EB",
                                    }}
                                  >
                                    {renderEventIcon(ev)}
                                    <span>{ev.eventType}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                    <Clock className="h-3.5 w-3.5" />
                                    {formatEventTimeLabel(ev)}
                                  </span>
                                  {ev.locationOrLink && (
                                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                      <MapPin className="h-3.5 w-3.5" />
                                      {ev.locationOrLink}
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm font-bold text-slate-800">
                                  {ev.eventTitle}
                                </p>
                                {ev.description && (
                                  <p className="text-xs text-slate-600">
                                    {ev.description}
                                  </p>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openViewModal(ev)}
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
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Right 1/3: Dynamic Upcoming Events / Selected Date Sidebar */}
              <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="mb-3 flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#153E63]">
                        {sidePanelMode === "upcoming"
                          ? `Upcoming Events (${upcomingItems.length})`
                          : `Selected Date (${selectedDayItems.length})`}
                      </h4>
                      {sidePanelMode === "selected" && isSelectedSunday && (
                        <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                          Sunday Holiday
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-0.5 text-xs ${
                        sidePanelMode === "selected" && isSelectedSunday
                          ? "font-semibold text-rose-600"
                          : "text-slate-500"
                      }`}
                    >
                      {sidePanelMode === "upcoming"
                        ? `${formatDisplayDate(activeRange.startDateOnly)} - ${formatDisplayDate(activeRange.endDateOnly)}`
                        : formatDisplayDate(selectedDate)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      scheduleSectionRef.current?.scrollIntoView({
                        behavior: "smooth",
                      })
                    }
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#153E63] hover:text-[#FF7900] cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Sub-tabs: Upcoming vs Selected Date */}
                <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setSidePanelMode("upcoming")}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                      sidePanelMode === "upcoming"
                        ? "bg-[#153E63] text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Upcoming ({upcomingItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidePanelMode("selected")}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                      sidePanelMode === "selected"
                        ? "bg-[#153E63] text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Selected ({selectedDayItems.length})
                  </button>
                </div>

                {sideListItems.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-sm text-slate-500">
                    <CalendarIcon className="mb-2 h-8 w-8 text-slate-300" />
                    <p>
                      {sidePanelMode === "upcoming"
                        ? "No matching events in this period."
                        : isSelectedSunday
                          ? "Sunday Weekly Holiday — no events on this date."
                          : "No events on this date."}
                    </p>
                    {isAdminOrHr && (
                      <button
                        type="button"
                        onClick={() => openAddModal(selectedDate)}
                        className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#153E63] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#103454] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Event</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-1">
                    {sideListItems.map((ev, idx) => {
                      const datePart = ev.startDateTime.split("T")[0];
                      const d = parseIsoLocal(datePart);
                      const dayNum = String(d.getDate()).padStart(2, "0");
                      const monthLabel = SHORT_MONTHS[d.getMonth()].toUpperCase();
                      const canEditThis =
                        isAdminOrHr && isEditableCustomEvent(ev);
                      const eventIsSunday = isSundayDate(datePart);

                      return (
                        <div
                          key={`${ev.id}-${ev.startDateTime}-${idx}`}
                          onClick={() => openViewModal(ev)}
                          className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-[#153E63]/40 hover:shadow-xs"
                        >
                          {/* Date Box (e.g. 03 DEC) */}
                          <div
                            className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border ${
                              eventIsSunday
                                ? "border-rose-200 bg-rose-50 text-rose-600"
                                : "border-slate-200 bg-slate-50 text-[#153E63]"
                            }`}
                          >
                            <span className="text-sm font-bold leading-none">
                              {dayNum}
                            </span>
                            <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider opacity-80">
                              {monthLabel}
                            </span>
                          </div>

                          {/* Title + Time */}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-slate-800 group-hover:text-[#153E63]">
                              {ev.eventTitle}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span className="truncate">
                                {formatEventTimeLabel(ev)}
                              </span>
                            </p>
                          </div>

                          {/* Category Badge + Actions */}
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                              style={{
                                backgroundColor: ev.eventColor || "#2563EB",
                              }}
                            >
                              {ev.eventType}
                            </span>
                            {canEditThis && (
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEvent(ev);
                                    setModalMode("edit");
                                    setModalOpen(true);
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#153E63] cursor-pointer"
                                  title="Edit"
                                >
                                  <FaEdit className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(ev)}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                  title="Delete"
                                >
                                  <FaTrash className="h-3 w-3" />
                                </button>
                              </div>
                            )}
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

        {/* Full Monthly Schedule Table */}
        <div
          ref={scheduleSectionRef}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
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
                      No events, holidays, or birthdays found for this period.
                    </td>
                  </tr>
                ) : (
                  combinedItems.map((ev, idx) => {
                    const canEditThis = isAdminOrHr && isEditableCustomEvent(ev);
                    const startIso = ev.startDateTime.split("T")[0];
                    const rowSunday = isSundayDate(startIso);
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
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                            style={{
                              backgroundColor: ev.eventColor || "#2563EB",
                            }}
                          >
                            {renderEventIcon(ev)}
                            <span>{ev.eventType}</span>
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 ${
                            rowSunday
                              ? "font-semibold text-rose-600"
                              : "text-slate-600"
                          }`}
                        >
                          {formatDisplayDate(startIso)}
                          {!ev.isAllDay && ` · ${formatEventTimeLabel(ev)}`}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {ev.audienceType || "All"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openViewModal(ev)}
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

import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getLocationLogsByEmployee,
  submitLocationPunch,
  type AttendanceLocationLog,
} from "./Services/AttendanceService";
import type { EmployeeSelectItem } from "../../Services/MasterDataService";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";

interface AttendanceLocationLogModalProps {
  isOpen: boolean;
  isAdminOrHr: boolean;
  loggedInEmployeeId: number;
  employees: EmployeeSelectItem[];
  initialEmployeeId: number | null;
  onClose: () => void;
  onPunchSuccess: () => void;
}

const formatLogDateTime = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const AttendanceLocationLogModal: React.FC<AttendanceLocationLogModalProps> = ({
  isOpen,
  isAdminOrHr,
  loggedInEmployeeId,
  employees,
  initialEmployeeId,
  onClose,
  onPunchSuccess,
}) => {
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number>(
    loggedInEmployeeId,
  );
  const [logs, setLogs] = useState<AttendanceLocationLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPunching, setIsPunching] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    if (isAdminOrHr) {
      setSelectedEmployeeId(
        initialEmployeeId !== null && initialEmployeeId > 0
          ? initialEmployeeId
          : loggedInEmployeeId > 0
            ? loggedInEmployeeId
            : employees.length > 0
              ? employees[0].id
              : 0,
      );
    } else {
      setSelectedEmployeeId(loggedInEmployeeId);
    }
  }, [isOpen, isAdminOrHr, initialEmployeeId, loggedInEmployeeId, employees]);

  const fetchLogs = useCallback(async () => {
    if (selectedEmployeeId <= 0) {
      setLogs([]);
      return;
    }
    setIsLoading(true);
    try {
      const list = await getLocationLogsByEmployee(selectedEmployeeId);
      setLogs(list);
    } catch {
      setLogs([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedEmployeeId]);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, fetchLogs]);

  if (!isOpen) return null;

  const handleGpsPunch = (punchType: "CheckIn" | "CheckOut") => {
    if (loggedInEmployeeId <= 0) {
      toast.error("Employee profile is not linked to this account.");
      return;
    }
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported in this browser.");
      return;
    }

    setIsPunching(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const lat = Number(position.coords.latitude.toFixed(7));
          const lng = Number(position.coords.longitude.toFixed(7));
          const acc = Number(position.coords.accuracy.toFixed(2));
          await submitLocationPunch({
            employeeID: loggedInEmployeeId,
            punchType,
            latitude: lat,
            longitude: lng,
            address: null,
            accuracy: acc,
            punchDateTime: new Date().toISOString(),
            source: "GPS",
          });
          toast.success(
            `GPS ${punchType === "CheckIn" ? "Check-In" : "Check-Out"} recorded.`,
          );
          await fetchLogs();
          onPunchSuccess();
        } catch (err) {
          const msg = axios.isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message || "Failed to record GPS punch."
            : "Failed to record GPS punch.";
          toast.error(msg);
        } finally {
          setIsPunching(false);
        }
      },
      (geoErr) => {
        toast.error(geoErr.message || "Unable to fetch GPS location.");
        setIsPunching(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5 text-[#FF7900]" />
            <h3 className="text-lg font-bold text-[#00234a]">
              GPS Location Punch &amp; Logs
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {isAdminOrHr ? (
              <div className="w-72">
                <SearchableSelect
                  value={selectedEmployeeId > 0 ? selectedEmployeeId : null}
                  isSearchable={true}
                  isClearable={false}
                  portal={true}
                  minHeight="38px"
                  placeholder="Select employee..."
                  options={employees.map(
                    (emp): SearchableOption => ({
                      value: emp.id,
                      label: `${emp.fullName} (${emp.employeeCode})`,
                    }),
                  )}
                  onChange={(val: string | number | null) =>
                    setSelectedEmployeeId(val !== null ? Number(val) : 0)
                  }
                />
              </div>
            ) : (
              <div className="text-sm font-semibold text-slate-700">
                My GPS Punch History
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {loggedInEmployeeId > 0 && (
                <>
                  <button
                    type="button"
                    disabled={isPunching}
                    onClick={() => handleGpsPunch("CheckIn")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isPunching && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>GPS Check-In</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPunching}
                    onClick={() => handleGpsPunch("CheckOut")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00234a] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#FF7900] disabled:opacity-60 cursor-pointer"
                  >
                    {isPunching && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>GPS Check-Out</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={fetchLogs}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-none border border-slate-200">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left text-xs font-bold uppercase whitespace-nowrap">
                    Date / Time
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-bold uppercase whitespace-nowrap">
                    Punch Type
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-bold uppercase whitespace-nowrap">
                    Coordinates
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-bold uppercase whitespace-nowrap">
                    Accuracy
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-bold uppercase whitespace-nowrap">
                    Source
                  </th>
                  <th className="px-3 py-2.5 text-right text-xs font-bold uppercase whitespace-nowrap">
                    Map
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#00234a]" />
                      Loading location logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No GPS location logs found.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-700">
                        {formatLogDateTime(log.punchDateTime)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            log.punchType === "CheckOut"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {log.punchType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-slate-700">
                        {log.latitude}, {log.longitude}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
                        {log.accuracy !== null ? `${log.accuracy} m` : "-"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
                        {log.source || "GPS"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <a
                          href={`https://www.google.com/maps?q=${log.latitude},${log.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttendanceLocationLogModal;

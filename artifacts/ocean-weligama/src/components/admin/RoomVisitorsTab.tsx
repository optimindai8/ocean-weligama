import { useState, useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { SmoothDropdown, type SmoothDropdownOption } from "./SmoothDropdown";
import { getAdminToken } from "@/lib/adminSession";
import {
  BedDouble,
  Calendar,
  CalendarDays,
  Search,
  RotateCcw,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Users,
  Award,
  Eye,
  Clock,
  ExternalLink,
  Filter,
  Loader2,
} from "lucide-react";

interface RoomVisitorRow {
  roomKey: string;
  slug: string;
  roomName: string;
  visitors: number;
  views: number;
  sessions: number;
  avgDurationSeconds: number;
  lastVisitedAt: number | null;
}

interface RoomVisitorsYearlyOverviewRow {
  year: number;
  visitors: number;
  views: number;
}

interface RoomVisitorsAnalyticsDto {
  generatedAt: string;
  utcOffsetMinutes: number;
  availableYears: number[];
  appliedFilters: {
    year: number | "all";
    month: number | "all";
  };
  totals: {
    totalVisitors: number;
    totalViews: number;
    viewedRoomsCount: number;
    totalRoomsCount: number;
    topRoomName: string | null;
    topRoomVisitors: number;
  };
  yearlyOverview: RoomVisitorsYearlyOverviewRow[];
  rows: RoomVisitorRow[];
}

type SortField = "roomName" | "visitors" | "views" | "avgDuration" | "lastVisited";
type SortDir = "asc" | "desc";

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "-";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function formatSriLankaDate(epochMs: number | null): string {
  if (!epochMs) return "No visits";
  try {
    return new Date(epochMs).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Colombo",
    });
  } catch {
    return "-";
  }
}

function formatSriLankaTime(epochMs: number | null): string {
  if (!epochMs) return "";
  try {
    return new Date(epochMs).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Colombo",
    });
  } catch {
    return "";
  }
}

async function fetchRoomVisitors(params: {
  year: number | "all";
  month: number | "all";
}): Promise<RoomVisitorsAnalyticsDto> {
  const token = getAdminToken();
  const qs = new URLSearchParams();
  if (params.year !== "all") qs.set("year", String(params.year));
  if (params.year !== "all" && params.month !== "all") qs.set("month", String(params.month));

  const queryStr = qs.toString();
  const res = await fetch(
    `/api/v1/admin/visitors/rooms${queryStr ? `?${queryStr}` : ""}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to load room visitors data (${res.status})`);
  }
  return res.json();
}

export function RoomVisitorsTab() {
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");
  const [selectedMonth, setSelectedMonth] = useState<number | "all">("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortField, setSortField] = useState<SortField>("visitors");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["admin-room-visitors", selectedYear, selectedMonth],
    queryFn: () =>
      fetchRoomVisitors({
        year: selectedYear,
        month: selectedMonth,
      }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
    staleTime: 10_000,
  });

  const availableYears = data?.availableYears || [];

  const handleSelectYear = (yr: number | "all") => {
    setSelectedYear(yr);
    if (yr === "all") {
      setSelectedMonth("all");
    }
  };

  const handleSelectMonth = (monthVal: string) => {
    if (monthVal === "all") {
      setSelectedMonth("all");
      return;
    }
    const m = parseInt(monthVal, 10);
    if (selectedYear === "all" && availableYears.length > 0) {
      setSelectedYear(availableYears[0]);
    }
    setSelectedMonth(m);
  };

  const hasActiveFilters =
    selectedYear !== "all" ||
    selectedMonth !== "all" ||
    searchQuery.trim() !== "";

  const handleResetFilters = () => {
    setSelectedYear("all");
    setSelectedMonth("all");
    setSearchQuery("");
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDir(field === "roomName" ? "asc" : "desc");
    }
  };

  const filteredAndSortedRows = useMemo(() => {
    const rawRows = data?.rows || [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = q
      ? rawRows.filter(
          (r) =>
            r.roomName.toLowerCase().includes(q) ||
            r.slug.toLowerCase().includes(q),
        )
      : rawRows;

    const dirMultiplier = sortDir === "asc" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case "roomName":
          return a.roomName.localeCompare(b.roomName) * dirMultiplier;
        case "views":
          return (a.views - b.views) * dirMultiplier || b.visitors - a.visitors;
        case "avgDuration":
          return (
            (a.avgDurationSeconds - b.avgDurationSeconds) * dirMultiplier ||
            b.visitors - a.visitors
          );
        case "lastVisited":
          return ((a.lastVisitedAt || 0) - (b.lastVisitedAt || 0)) * dirMultiplier;
        case "visitors":
        default:
          return (
            (a.visitors - b.visitors) * dirMultiplier ||
            b.views - a.views ||
            a.roomName.localeCompare(b.roomName)
          );
      }
    });
  }, [data?.rows, searchQuery, sortField, sortDir]);

  const totalRowVisitorsSum = useMemo(
    () => (data?.rows || []).reduce((acc, r) => acc + r.visitors, 0),
    [data?.rows],
  );

  const yearDropdownOptions: SmoothDropdownOption[] = useMemo(() => {
    const overview = data?.yearlyOverview || [];
    const spanLabel =
      availableYears.length >= 2
        ? `${availableYears[availableYears.length - 1]} - ${availableYears[0]}`
        : "5-year window";
    const fiveYearViews = overview.reduce((acc, y) => acc + y.visitors, 0);

    const opts: SmoothDropdownOption[] = [
      {
        value: "all",
        label: "All 5 Years",
        sublabel: spanLabel,
        badge: fiveYearViews > 0 ? `${fiveYearViews.toLocaleString()}` : undefined,
      },
    ];

    for (const yr of overview) {
      opts.push({
        value: String(yr.year),
        label: String(yr.year),
        sublabel: `${yr.views.toLocaleString()} room views`,
        badge: `${yr.visitors.toLocaleString()} ${yr.visitors === 1 ? "visitor" : "visitors"}`,
      });
    }

    return opts;
  }, [data?.yearlyOverview, availableYears]);

  const monthDropdownOptions: SmoothDropdownOption[] = useMemo(
    () => [
      { value: "all", label: "All Months", sublabel: "Full year view" },
      ...MONTHS.map((m) => ({
        value: String(m.value),
        label: m.label,
      })),
    ],
    [],
  );

  const handleExportCsv = () => {
    if (filteredAndSortedRows.length === 0) return;
    const header = [
      "Room Name",
      "Visitors",
      "Total Views",
      "Sessions",
      "Avg Duration (sec)",
      "Last Visited Date",
      "Last Visited Time (LK)",
    ];
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = filteredAndSortedRows.map((row) =>
      [
        escape(row.roomName),
        row.visitors,
        row.views,
        row.sessions,
        row.avgDurationSeconds,
        escape(formatSriLankaDate(row.lastVisitedAt)),
        escape(formatSriLankaTime(row.lastVisitedAt)),
      ].join(","),
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const periodTag =
      selectedYear === "all"
        ? "5-years"
        : selectedMonth === "all"
          ? String(selectedYear)
          : `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
    a.href = url;
    a.download = `ocean-air-room-visitors-${periodTag}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === "desc" ? (
      <ArrowDown className="w-3.5 h-3.5 text-[#0B3D5E]" />
    ) : (
      <ArrowUp className="w-3.5 h-3.5 text-[#0B3D5E]" />
    );
  };

  const totals = data?.totals || {
    totalVisitors: 0,
    totalViews: 0,
    viewedRoomsCount: 0,
    totalRoomsCount: 0,
    topRoomName: null,
    topRoomVisitors: 0,
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[#0B3D5E] dark:text-white flex items-center gap-2">
            <BedDouble className="w-4 h-4 text-[#1A6B8A]" />
            <span>Rooms Visitors</span>
            {isFetching && !isLoading && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                <Loader2 className="w-3 h-3 animate-spin" />
                Updating
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track how many unique visitors view each room with monthly and yearly filtering.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredAndSortedRows.length === 0}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0B3D5E] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Clean Monthly & Yearly Filter Bar */}
      <div className="p-4 rounded-2xl bg-gradient-to-b from-slate-50/95 to-white dark:from-slate-800/50 dark:to-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-[0_6px_24px_rgba(11,61,94,0.04)] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Year Dropdown */}
          <div>
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              Year
            </label>
            <SmoothDropdown
              value={selectedYear === "all" ? "all" : String(selectedYear)}
              onChange={(val) => handleSelectYear(val === "all" ? "all" : Number(val))}
              options={yearDropdownOptions}
              leadingIcon={<Calendar className="w-4 h-4 text-[#0B3D5E]" />}
              ariaLabel="Filter room visitors by year"
            />
          </div>

          {/* Month Dropdown */}
          <div>
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              Month
            </label>
            <SmoothDropdown
              value={selectedMonth === "all" ? "all" : String(selectedMonth)}
              onChange={handleSelectMonth}
              options={monthDropdownOptions}
              leadingIcon={<CalendarDays className="w-4 h-4 text-[#1A6B8A]" />}
              ariaLabel="Filter room visitors by month"
            />
          </div>

          {/* Room Name Search */}
          <div>
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              Search Room
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by room name..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/95 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white placeholder:text-slate-400 placeholder:font-normal hover:border-[#1A6B8A]/60 focus:outline-none focus:ring-2 focus:ring-[#0B3D5E]/15 focus:border-[#0B3D5E] transition-all"
              />
            </div>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <Filter className="w-3.5 h-3.5 text-[#0B3D5E]" />
              <span className="font-bold">Active filters:</span>
              {selectedYear !== "all" && (
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                  Year: {selectedYear}
                </span>
              )}
              {selectedMonth !== "all" && (
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                  Month: {MONTHS.find((m) => m.value === selectedMonth)?.label}
                </span>
              )}
              {searchQuery.trim() && (
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                  Search: &ldquo;{searchQuery.trim()}&rdquo;
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0B3D5E] hover:text-[#1A6B8A] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </div>

      {/* 3 Compact Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Total Room Visitors</span>
            <Users className="w-3.5 h-3.5 text-[#0B3D5E]" />
          </div>
          <div className="text-xl font-serif font-black text-[#0B3D5E] dark:text-white mt-1 tabular-nums">
            {totals.totalVisitors.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {totals.totalViews.toLocaleString()} total room page views
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Most Viewed Room</span>
            <Award className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-sm font-extrabold text-[#0B3D5E] dark:text-white mt-1.5 truncate" title={totals.topRoomName || undefined}>
            {totals.topRoomName || "-"}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {totals.topRoomName
              ? `${totals.topRoomVisitors.toLocaleString()} ${
                  totals.topRoomVisitors === 1 ? "visitor" : "visitors"
                }`
              : "No room views recorded"}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Rooms Viewed</span>
            <Eye className="w-3.5 h-3.5 text-[#1A6B8A]" />
          </div>
          <div className="text-xl font-serif font-black text-[#0B3D5E] dark:text-white mt-1 tabular-nums">
            {totals.viewedRoomsCount} / {totals.totalRoomsCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Active rooms looked at in selection
          </div>
        </div>
      </div>

      {/* Room Visitors Table */}
      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl border border-rose-200 bg-rose-50/70 text-center space-y-2">
          <p className="text-sm font-bold text-rose-700">
            Unable to load Rooms Visitors analytics.
          </p>
          <p className="text-xs text-rose-600">{(error as Error).message}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B3D5E] text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : filteredAndSortedRows.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
          <BedDouble className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            No matching rooms found
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing your search or selecting another month or year.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B3D5E] text-white text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto overflow-y-auto max-h-[540px] scroll-smooth">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800">
                <tr className="text-[11px] uppercase tracking-wider font-extrabold text-slate-500">
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort("roomName")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer"
                    >
                      <span>Room Name</span>
                      {renderSortIcon("roomName")}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort("visitors")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer ml-auto"
                    >
                      <span>Visitors</span>
                      {renderSortIcon("visitors")}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort("views")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer ml-auto"
                    >
                      <span>Total Views</span>
                      {renderSortIcon("views")}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort("avgDuration")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer ml-auto"
                    >
                      <span>Avg. Time</span>
                      {renderSortIcon("avgDuration")}
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort("lastVisited")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer"
                    >
                      <span>Last Visited</span>
                      {renderSortIcon("lastVisited")}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right w-36">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredAndSortedRows.map((row, idx) => {
                  const sharePct =
                    totalRowVisitorsSum > 0
                      ? Math.round((row.visitors / totalRowVisitorsSum) * 100)
                      : 0;
                  const lastDate = formatSriLankaDate(row.lastVisitedAt);
                  const lastTime = formatSriLankaTime(row.lastVisitedAt);

                  return (
                    <tr
                      key={row.roomKey}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Rank */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-black tabular-nums ${
                            idx === 0 && row.visitors > 0
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </td>

                      {/* Room Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-[#0B3D5E]/8 dark:bg-slate-800 border border-[#0B3D5E]/12 dark:border-slate-700 text-[#0B3D5E] dark:text-slate-200 flex items-center justify-center shrink-0">
                            <BedDouble className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[13px] text-slate-900 dark:text-white leading-snug">
                              {row.roomName}
                            </div>
                            <a
                              href={`/rooms/${row.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-[#0B3D5E] transition-colors mt-0.5"
                            >
                              <span>/rooms/{row.slug}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Visitors */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center min-w-[2.5rem] px-2.5 py-1 rounded-lg font-serif font-black text-sm tabular-nums ${
                            row.visitors > 0
                              ? "bg-[#0B3D5E]/8 dark:bg-slate-800 text-[#0B3D5E] dark:text-white"
                              : "bg-slate-100/80 dark:bg-slate-800/50 text-slate-400"
                          }`}
                        >
                          {row.visitors.toLocaleString()}
                        </span>
                      </td>

                      {/* Total Views */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-semibold text-[13px] text-slate-700 dark:text-slate-300 tabular-nums">
                        {row.views.toLocaleString()}
                      </td>

                      {/* Avg Duration */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatDuration(row.avgDurationSeconds)}
                      </td>

                      {/* Last Visited */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          className={`text-xs font-bold ${
                            row.lastVisitedAt
                              ? "text-slate-800 dark:text-slate-200"
                              : "text-slate-400 font-medium"
                          }`}
                        >
                          {lastDate}
                        </div>
                        {lastTime && (
                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{lastTime}</span>
                          </div>
                        )}
                      </td>

                      {/* Share */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A]"
                              style={{
                                width:
                                  row.visitors > 0
                                    ? `${Math.max(4, Math.min(100, sharePct))}%`
                                    : "0%",
                              }}
                            />
                          </div>
                          <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 w-9 text-right tabular-nums">
                            {sharePct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useMemo, useEffect } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { SmoothDropdown, type SmoothDropdownOption } from "./SmoothDropdown";
import { getAdminToken } from "@/lib/adminSession";
import {
  Globe,
  Calendar,
  CalendarDays,
  Search,
  RotateCcw,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Users,
  Eye,
  Award,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  Clock,
} from "lucide-react";

export type CountryGranularity = "daily" | "weekly" | "monthly" | "yearly";

interface GuestCountryPeriodRow {
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  country: string;
  visitors: number;
  sessions: number;
  pageViews: number;
  firstVisitAt: number;
  lastVisitAt: number;
}

interface CountrySummaryOption {
  country: string;
  visitors: number;
  sessions: number;
  pageViews: number;
  lastVisitAt: number;
}

interface YearlyCountryOverviewRow {
  year: number;
  visitors: number;
  countriesCount: number;
  pageViews: number;
}

interface GuestCountriesAnalyticsDto {
  generatedAt: string;
  granularity: CountryGranularity;
  utcOffsetMinutes: number;
  availableYears: number[];
  appliedFilters: {
    year: number | "all";
    month: number | "all";
    country: string | "all";
    fromDate: string | null;
    toDate: string | null;
  };
  totals: {
    totalVisitors: number;
    totalSessions: number;
    totalPageViews: number;
    uniqueCountries: number;
    topCountry: string | null;
    topCountryVisitors: number;
  };
  yearlyOverview: YearlyCountryOverviewRow[];
  availableCountries: CountrySummaryOption[];
  rows: GuestCountryPeriodRow[];
}

type SortField = "period" | "country" | "visitors" | "sessions" | "pageViews" | "lastVisit";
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

function CountryFlag({
  code,
  name,
  size = "md",
}: {
  code: string;
  name: string;
  size?: "sm" | "md";
}) {
  const [failed, setFailed] = useState(false);
  const cleanCode = code.trim().toUpperCase();
  const lower = cleanCode.toLowerCase();

  useEffect(() => {
    setFailed(false);
  }, [lower]);

  const dims = size === "sm" ? "w-6 h-4" : "w-8 h-[22px]";

  if (failed || !/^[a-z]{2}$/.test(lower)) {
    return (
      <span
        className={`inline-flex items-center justify-center ${dims} rounded-[4px] bg-[#0B3D5E]/10 dark:bg-slate-800 border border-[#0B3D5E]/20 dark:border-slate-700 font-mono text-[10px] font-black text-[#0B3D5E] dark:text-slate-100 shrink-0`}
      >
        {cleanCode}
      </span>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w40/${lower}.png`}
      srcSet={`https://flagcdn.com/w80/${lower}.png 2x`}
      alt={`${name} flag`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${dims} object-cover rounded-[4px] border border-slate-200/90 dark:border-slate-700 shadow-[0_1px_3px_rgba(11,61,94,0.12)] shrink-0`}
    />
  );
}

let regionDisplayNames: Intl.DisplayNames | null = null;
function resolveCountryName(rawCode: string): { code: string; name: string } {
  const clean =
    !rawCode || rawCode.trim() === "" || rawCode.toUpperCase() === "UN" || rawCode.toUpperCase() === "UNKNOWN"
      ? "LK"
      : rawCode.trim().toUpperCase();
  try {
    if (!regionDisplayNames) {
      regionDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });
    }
    const resolved = regionDisplayNames.of(clean);
    return { code: clean, name: resolved || clean };
  } catch {
    return { code: clean, name: clean };
  }
}

function formatIsoDate(isoDate: string, includeYear = true): string {
  const parts = isoDate.split("-").map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

function formatIsoWeekday(isoDate: string): string {
  const parts = isoDate.split("-").map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return "";
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
}

function formatPeriodDisplay(
  row: GuestCountryPeriodRow,
  granularity: CountryGranularity,
): { primary: string; secondary: string } {
  if (granularity === "daily") {
    return {
      primary: formatIsoDate(row.periodStart, true),
      secondary: formatIsoWeekday(row.periodStart),
    };
  }
  if (granularity === "weekly") {
    const weekMatch = row.periodKey.match(/^(\d{4})-W(\d{2})$/);
    const primary = weekMatch
      ? `Week ${parseInt(weekMatch[2], 10)}, ${weekMatch[1]}`
      : row.periodKey;
    return {
      primary,
      secondary: `${formatIsoDate(row.periodStart, false)} - ${formatIsoDate(row.periodEnd, true)}`,
    };
  }
  if (granularity === "monthly") {
    const parts = row.periodStart.split("-").map((n) => parseInt(n, 10));
    if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
      const d = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
      const primary = d.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
      return {
        primary,
        secondary: `${formatIsoDate(row.periodStart, false)} - ${formatIsoDate(row.periodEnd, false)}`,
      };
    }
    return { primary: row.periodKey, secondary: `${row.periodStart} - ${row.periodEnd}` };
  }
  // yearly
  return {
    primary: row.periodKey,
    secondary: `${formatIsoDate(row.periodStart, false)} - ${formatIsoDate(row.periodEnd, true)}`,
  };
}

function formatSriLankaDate(epochMs: number): string {
  if (!epochMs) return "-";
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

function formatSriLankaTime(epochMs: number): string {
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

async function fetchGuestCountries(params: {
  granularity: CountryGranularity;
  year: number | "all";
  month: number | "all";
  country: string;
  fromDate: string;
  toDate: string;
}): Promise<GuestCountriesAnalyticsDto> {
  const token = getAdminToken();
  const qs = new URLSearchParams();
  qs.set("granularity", params.granularity);
  if (params.year !== "all") qs.set("year", String(params.year));
  if (params.year !== "all" && params.month !== "all") qs.set("month", String(params.month));
  if (params.country && params.country !== "all") qs.set("country", params.country);
  if (params.fromDate) qs.set("fromDate", params.fromDate);
  if (params.toDate) qs.set("toDate", params.toDate);

  const res = await fetch(`/api/v1/admin/visitors/countries?${qs.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to load guest countries data (${res.status})`);
  }
  return res.json();
}

export function GuestCountriesTab() {
  const granularity: CountryGranularity = "daily";
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");
  const [selectedMonth, setSelectedMonth] = useState<number | "all">("all");
  const [selectedCountry, setSelectedCountry] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortField, setSortField] = useState<SortField>("period");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      "admin-guest-countries",
      granularity,
      selectedYear,
      selectedMonth,
      selectedCountry,
      fromDate,
      toDate,
    ],
    queryFn: () =>
      fetchGuestCountries({
        granularity,
        year: selectedYear,
        month: selectedMonth,
        country: selectedCountry,
        fromDate,
        toDate,
      }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
    staleTime: 10_000,
  });

  // Reset to page 1 when filters or sorting change
  useEffect(() => {
    setPage(1);
  }, [granularity, selectedYear, selectedMonth, selectedCountry, fromDate, toDate, searchQuery, sortField, sortDir, pageSize]);

  const availableYears = data?.availableYears || [];
  const minBoundDate =
    availableYears.length > 0 ? `${availableYears[availableYears.length - 1]}-01-01` : undefined;
  const maxBoundDate =
    availableYears.length > 0 ? `${availableYears[0]}-12-31` : undefined;

  const hasActiveFilters =
    selectedYear !== "all" ||
    selectedMonth !== "all" ||
    selectedCountry !== "all" ||
    fromDate !== "" ||
    toDate !== "" ||
    searchQuery.trim() !== "";

  const handleResetFilters = () => {
    setSelectedYear("all");
    setSelectedMonth("all");
    setSelectedCountry("all");
    setFromDate("");
    setToDate("");
    setSearchQuery("");
  };

  const handleSelectYear = (yr: number | "all") => {
    setSelectedYear(yr);
    if (yr === "all") {
      setSelectedMonth("all");
    }
    setFromDate("");
    setToDate("");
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
    setFromDate("");
    setToDate("");
  };

  const handleFromDateChange = (val: string) => {
    setFromDate(val);
    if (val) {
      setSelectedYear("all");
      setSelectedMonth("all");
    }
  };

  const handleToDateChange = (val: string) => {
    setToDate(val);
    if (val) {
      setSelectedYear("all");
      setSelectedMonth("all");
    }
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDir(field === "country" ? "asc" : "desc");
    }
  };

  const filteredAndSortedRows = useMemo(() => {
    const rawRows = data?.rows || [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = q
      ? rawRows.filter((row) => {
          const { code, name } = resolveCountryName(row.country);
          const period = formatPeriodDisplay(row, granularity);
          const firstDate = formatSriLankaDate(row.firstVisitAt).toLowerCase();
          const lastDate = formatSriLankaDate(row.lastVisitAt).toLowerCase();
          return (
            name.toLowerCase().includes(q) ||
            code.toLowerCase().includes(q) ||
            row.periodKey.toLowerCase().includes(q) ||
            row.periodStart.toLowerCase().includes(q) ||
            period.primary.toLowerCase().includes(q) ||
            period.secondary.toLowerCase().includes(q) ||
            firstDate.includes(q) ||
            lastDate.includes(q)
          );
        })
      : rawRows;

    const dirMultiplier = sortDir === "asc" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case "country": {
          const nameA = resolveCountryName(a.country).name;
          const nameB = resolveCountryName(b.country).name;
          const cmp = nameA.localeCompare(nameB);
          return cmp !== 0 ? cmp * dirMultiplier : b.visitors - a.visitors;
        }
        case "visitors":
          return (a.visitors - b.visitors) * dirMultiplier || b.periodStart.localeCompare(a.periodStart);
        case "sessions":
          return (a.sessions - b.sessions) * dirMultiplier || b.periodStart.localeCompare(a.periodStart);
        case "pageViews":
          return (a.pageViews - b.pageViews) * dirMultiplier || b.periodStart.localeCompare(a.periodStart);
        case "lastVisit":
          return (a.lastVisitAt - b.lastVisitAt) * dirMultiplier;
        case "period":
        default: {
          const cmp = a.periodStart.localeCompare(b.periodStart);
          return cmp !== 0 ? cmp * dirMultiplier : b.visitors - a.visitors;
        }
      }
    });
  }, [data?.rows, searchQuery, granularity, sortField, sortDir]);

  // Compute period totals map so each row's Share % accurately reflects its share within its own date/week/month/year
  const periodVisitorTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of data?.rows || []) {
      map.set(r.periodKey, (map.get(r.periodKey) || 0) + r.visitors);
    }
    return map;
  }, [data?.rows]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSortedRows.slice(start, start + pageSize);
  }, [filteredAndSortedRows, safePage, pageSize]);

  const handleExportCsv = () => {
    if (filteredAndSortedRows.length === 0) return;
    const header = [
      "Period",
      "Period Start",
      "Period End",
      "Country",
      "Country Code",
      "Visitors",
      "Sessions",
      "Page Views",
      "First Visit Date",
      "Last Visit Date",
      "Last Visit Time (LK)",
    ];
    const lines = filteredAndSortedRows.map((row) => {
      const { code, name } = resolveCountryName(row.country);
      const period = formatPeriodDisplay(row, granularity);
      const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
      return [
        escape(period.primary),
        escape(row.periodStart),
        escape(row.periodEnd),
        escape(name),
        escape(code),
        row.visitors,
        row.sessions,
        row.pageViews,
        escape(formatSriLankaDate(row.firstVisitAt)),
        escape(formatSriLankaDate(row.lastVisitAt)),
        escape(formatSriLankaTime(row.lastVisitAt)),
      ].join(",");
    });
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ocean-air-guest-countries-${granularity}-${selectedYear}.csv`;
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
    totalSessions: 0,
    totalPageViews: 0,
    uniqueCountries: 0,
    topCountry: null,
    topCountryVisitors: 0,
  };

  const topCountryResolved = totals.topCountry ? resolveCountryName(totals.topCountry) : null;

  const yearDropdownOptions: SmoothDropdownOption[] = useMemo(() => {
    const overview = data?.yearlyOverview || [];
    const spanLabel =
      availableYears.length >= 2
        ? `${availableYears[availableYears.length - 1]} - ${availableYears[0]}`
        : "5-year window";
    const fiveYearTotalVisitors = overview.reduce((acc, y) => acc + y.visitors, 0);

    const opts: SmoothDropdownOption[] = [
      {
        value: "all",
        label: "All 5 Years",
        sublabel: spanLabel,
        badge: fiveYearTotalVisitors > 0 ? `${fiveYearTotalVisitors.toLocaleString()}` : undefined,
      },
    ];

    for (const yr of overview) {
      opts.push({
        value: String(yr.year),
        label: String(yr.year),
        sublabel: `${yr.countriesCount} ${yr.countriesCount === 1 ? "country" : "countries"} · ${yr.pageViews.toLocaleString()} views`,
        badge: `${yr.visitors.toLocaleString()} ${yr.visitors === 1 ? "guest" : "guests"}`,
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

  const countryDropdownOptions: SmoothDropdownOption[] = useMemo(() => {
    const list = data?.availableCountries || [];
    return [
      {
        value: "all",
        label: "All Countries",
        sublabel: `${list.length} ${list.length === 1 ? "country" : "countries"} recorded`,
        icon: <Globe className="w-4 h-4 text-emerald-600" />,
      },
      ...list.map((c) => {
        const { code, name } = resolveCountryName(c.country);
        return {
          value: code,
          label: name,
          sublabel: `ISO ${code} · ${c.pageViews.toLocaleString()} views`,
          badge: `${c.visitors.toLocaleString()}`,
          searchText: `${name} ${code}`,
          icon: <CountryFlag code={code} name={name} size="sm" />,
        };
      }),
    ];
  }, [data?.availableCountries]);

  const pageSizeDropdownOptions: SmoothDropdownOption[] = useMemo(
    () => [
      { value: "25", label: "25" },
      { value: "50", label: "50" },
      { value: "100", label: "100" },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[#0B3D5E] dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-600" />
            <span>Guest Countries</span>
            {isFetching && !isLoading && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                <Loader2 className="w-3 h-3 animate-spin" />
                Updating
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            5-year country analytics tracking visitor volume and exact visit dates across the website.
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

      {/* Unified Smooth Filter Panel */}
      <div className="p-4 rounded-2xl bg-gradient-to-b from-slate-50/95 to-white dark:from-slate-800/50 dark:to-slate-900 border border-slate-200/85 dark:border-slate-800 shadow-[0_6px_24px_rgba(11,61,94,0.04)] space-y-3.5">
        {/* Row 1: Attractive Custom Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* 5-Year Dropdown */}
          <div>
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              Year (5 Years)
            </label>
            <SmoothDropdown
              value={selectedYear === "all" ? "all" : String(selectedYear)}
              onChange={(val) => handleSelectYear(val === "all" ? "all" : Number(val))}
              options={yearDropdownOptions}
              leadingIcon={<Calendar className="w-4 h-4 text-[#0B3D5E]" />}
              ariaLabel="Select year from last 5 years"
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
              ariaLabel="Select month"
            />
          </div>

          {/* Country Dropdown (Searchable with Flags) */}
          <div>
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              Country
            </label>
            <SmoothDropdown
              value={selectedCountry}
              onChange={setSelectedCountry}
              options={countryDropdownOptions}
              searchable
              searchPlaceholder="Search country or ISO code..."
              ariaLabel="Filter by country"
            />
          </div>
        </div>

        {/* Row 2: Instant Search & Exact Date Range */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          {/* Search */}
          <div className="lg:col-span-6">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              Search Country or Visit Date
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Germany, DE, Dec 2026..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/95 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white placeholder:text-slate-400 placeholder:font-normal hover:border-[#1A6B8A]/60 focus:outline-none focus:ring-2 focus:ring-[#0B3D5E]/15 focus:border-[#0B3D5E] transition-all"
              />
            </div>
          </div>

          {/* From Date */}
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              min={minBoundDate}
              max={toDate || maxBoundDate}
              onChange={(e) => handleFromDateChange(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/95 dark:border-slate-700 text-xs font-bold text-[#0B3D5E] dark:text-white hover:border-[#1A6B8A]/60 focus:outline-none focus:ring-2 focus:ring-[#0B3D5E]/15 focus:border-[#0B3D5E] transition-all"
            />
          </div>

          {/* To Date */}
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              min={fromDate || minBoundDate}
              max={maxBoundDate}
              onChange={(e) => handleToDateChange(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/95 dark:border-slate-700 text-xs font-bold text-[#0B3D5E] dark:text-white hover:border-[#1A6B8A]/60 focus:outline-none focus:ring-2 focus:ring-[#0B3D5E]/15 focus:border-[#0B3D5E] transition-all"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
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
              {selectedCountry !== "all" && (
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                  Country: {resolveCountryName(selectedCountry).name} ({selectedCountry})
                </span>
              )}
              {(fromDate || toDate) && (
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                  Range: {fromDate || minBoundDate} to {toDate || maxBoundDate}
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

      {/* Filtered Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Unique Guests</span>
            <Users className="w-3.5 h-3.5 text-[#0B3D5E]" />
          </div>
          <div className="text-xl font-serif font-black text-[#0B3D5E] dark:text-white mt-1 tabular-nums">
            {totals.totalVisitors.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {totals.totalSessions.toLocaleString()} total sessions
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Countries</span>
            <Globe className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-xl font-serif font-black text-[#0B3D5E] dark:text-white mt-1 tabular-nums">
            {totals.uniqueCountries.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Distinct origins in selection
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Page Views</span>
            <Eye className="w-3.5 h-3.5 text-[#1A6B8A]" />
          </div>
          <div className="text-xl font-serif font-black text-[#0B3D5E] dark:text-white mt-1 tabular-nums">
            {totals.totalPageViews.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {filteredAndSortedRows.length.toLocaleString()} grouped records
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Top Country</span>
            <Award className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-base font-extrabold text-[#0B3D5E] dark:text-white mt-1 truncate">
            {topCountryResolved ? (
              <span className="inline-flex items-center gap-2">
                <CountryFlag
                  code={topCountryResolved.code}
                  name={topCountryResolved.name}
                  size="sm"
                />
                <span className="truncate">{topCountryResolved.name}</span>
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-[#0B3D5E]/10 text-[#0B3D5E] dark:bg-slate-800 dark:text-slate-200 shrink-0">
                  {topCountryResolved.code}
                </span>
              </span>
            ) : (
              "-"
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {topCountryResolved
              ? `${totals.topCountryVisitors.toLocaleString()} ${
                  totals.topCountryVisitors === 1 ? "visitor" : "visitors"
                }`
              : "No country data yet"}
          </div>
        </div>
      </div>

      {/* Main Data Table */}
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
            Unable to load Guest Countries analytics.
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
          <Globe className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            No country visit records found for this filter
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Try switching to another year, broadening your date range, or clearing active filters.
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
          <div className="overflow-x-auto overflow-y-auto max-h-[560px] scroll-smooth">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800">
                <tr className="text-[11px] uppercase tracking-wider font-extrabold text-slate-500">
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort("period")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer"
                    >
                      <span>
                        {granularity === "daily"
                          ? "Date"
                          : granularity === "weekly"
                            ? "Week"
                            : granularity === "monthly"
                              ? "Month"
                              : "Year"}
                      </span>
                      {renderSortIcon("period")}
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort("country")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer"
                    >
                      <span>Country</span>
                      {renderSortIcon("country")}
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
                      onClick={() => toggleSort("sessions")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer ml-auto"
                    >
                      <span>Sessions</span>
                      {renderSortIcon("sessions")}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort("pageViews")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer ml-auto"
                    >
                      <span>Page Views</span>
                      {renderSortIcon("pageViews")}
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort("lastVisit")}
                      className="inline-flex items-center gap-1.5 hover:text-[#0B3D5E] transition-colors cursor-pointer"
                    >
                      <span>Visited On</span>
                      {renderSortIcon("lastVisit")}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right w-36">Period Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {paginatedRows.map((row) => {
                  const { code, name } = resolveCountryName(row.country);
                  const period = formatPeriodDisplay(row, granularity);
                  const periodTotal = periodVisitorTotals.get(row.periodKey) || row.visitors || 1;
                  const sharePct = Math.round((row.visitors / periodTotal) * 100);
                  const firstVisitDate = formatSriLankaDate(row.firstVisitAt);
                  const lastVisitDate = formatSriLankaDate(row.lastVisitAt);
                  const lastVisitTime = formatSriLankaTime(row.lastVisitAt);
                  const sameDay = firstVisitDate === lastVisitDate;

                  return (
                    <tr
                      key={`${row.periodKey}-${row.country}`}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Period Column */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-bold text-[13px] text-[#0B3D5E] dark:text-white">
                          {period.primary}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {period.secondary}
                        </div>
                      </td>

                      {/* Country Column */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedCountry((prev) => (prev === code ? "all" : code))
                          }
                          title={`Filter by ${name}`}
                          className="inline-flex items-center gap-3 text-left group cursor-pointer"
                        >
                          <div className="p-1 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 group-hover:border-[#0B3D5E]/40 transition-colors shrink-0">
                            <CountryFlag code={code} name={name} size="md" />
                          </div>
                          <div>
                            <div className="font-bold text-[13px] text-slate-900 dark:text-white group-hover:text-[#0B3D5E] transition-colors flex items-center gap-1.5">
                              <span>{name}</span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-500 dark:text-slate-300 uppercase">
                                {code}
                              </span>
                            </div>
                          </div>
                        </button>
                      </td>

                      {/* Visitors Count */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center justify-center min-w-[2.25rem] px-2.5 py-1 rounded-lg bg-[#0B3D5E]/8 dark:bg-slate-800 text-[#0B3D5E] dark:text-white font-serif font-black text-sm tabular-nums">
                          {row.visitors.toLocaleString()}
                        </span>
                      </td>

                      {/* Sessions Count */}
                      <td className="py-3 px-4 text-right whitespace-nowrap font-semibold text-[13px] text-slate-700 dark:text-slate-300 tabular-nums">
                        {row.sessions.toLocaleString()}
                      </td>

                      {/* Page Views */}
                      <td className="py-3 px-4 text-right whitespace-nowrap font-semibold text-[13px] text-slate-700 dark:text-slate-300 tabular-nums">
                        {row.pageViews.toLocaleString()}
                      </td>

                      {/* Exact Visit Date & Time */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {sameDay ? lastVisitDate : `${firstVisitDate} - ${lastVisitDate}`}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>Latest: {lastVisitTime}</span>
                        </div>
                      </td>

                      {/* Period Share Bar */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#0B3D5E] to-[#1A6B8A]"
                              style={{ width: `${Math.max(4, Math.min(100, sharePct))}%` }}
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

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Showing{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {((safePage - 1) * pageSize + 1).toLocaleString()}
              </span>
              {" - "}
              <span className="font-bold text-slate-900 dark:text-white">
                {Math.min(safePage * pageSize, filteredAndSortedRows.length).toLocaleString()}
              </span>{" "}
              of{" "}
              <span className="font-bold text-slate-900 dark:text-white">
                {filteredAndSortedRows.length.toLocaleString()}
              </span>{" "}
              records
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold">Rows:</span>
                <SmoothDropdown
                  value={String(pageSize)}
                  onChange={(val) => setPageSize(Number(val))}
                  options={pageSizeDropdownOptions}
                  compact
                  menuPlacement="top"
                  ariaLabel="Rows per page"
                />
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

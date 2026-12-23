import type {
  AnalyticsQuery,
  CountryGranularity,
  TimeRange,
  YearlyCountryOverviewRow,
} from "../ports/AnalyticsQuery.js";
import type { Clock } from "../ports/Clock.js";
import type { GuestCountriesAnalyticsDto } from "../dto/GuestCountriesDto.js";

const VALID_GRANULARITIES = new Set<CountryGranularity>([
  "daily",
  "weekly",
  "monthly",
  "yearly",
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_COUNTRY_RE = /^[A-Z]{2}$/;
const YEARS_WINDOW = 5;

export interface GetGuestCountriesDeps {
  query: AnalyticsQuery;
  clock: Clock;
  utcOffsetMinutes: number;
}

export interface GetGuestCountriesInput {
  granularity?: string;
  year?: string | number;
  month?: string | number;
  country?: string;
  fromDate?: string;
  toDate?: string;
}

export function isCountryGranularity(value: unknown): value is CountryGranularity {
  return typeof value === "string" && VALID_GRANULARITIES.has(value as CountryGranularity);
}

/**
 * Converts a local calendar date (year, 1-indexed month, day) at 00:00:00
 * in the configured `utcOffsetMinutes` timezone into a UTC `Date`.
 */
function localMidnightToUtc(
  year: number,
  month1Based: number,
  day: number,
  utcOffsetMinutes: number,
): Date {
  const utcMs = Date.UTC(year, month1Based - 1, day, 0, 0, 0, 0);
  return new Date(utcMs - utcOffsetMinutes * 60_000);
}

function parseIsoDateParts(dateStr: string): [number, number, number] | null {
  if (!ISO_DATE_RE.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return [y, m, d];
}

export class GetGuestCountriesAnalytics {
  private readonly query: AnalyticsQuery;
  private readonly clock: Clock;
  private readonly utcOffsetMinutes: number;

  constructor(deps: GetGuestCountriesDeps) {
    this.query = deps.query;
    this.clock = deps.clock;
    this.utcOffsetMinutes = deps.utcOffsetMinutes;
  }

  async execute(input: GetGuestCountriesInput): Promise<GuestCountriesAnalyticsDto> {
    const now = this.clock.now();
    const localNow = new Date(now.getTime() + this.utcOffsetMinutes * 60_000);
    const currentYear = localNow.getUTCFullYear();

    // Always expose the latest 5 calendar years (descending: currentYear -> currentYear - 4)
    const availableYears: number[] = [];
    for (let i = 0; i < YEARS_WINDOW; i++) {
      availableYears.push(currentYear - i);
    }
    const minYear = availableYears[availableYears.length - 1];
    const maxYear = availableYears[0];

    const fiveYearRange: TimeRange = {
      from: localMidnightToUtc(minYear, 1, 1, this.utcOffsetMinutes),
      to: localMidnightToUtc(maxYear + 1, 1, 1, this.utcOffsetMinutes),
    };

    const granularity: CountryGranularity = isCountryGranularity(input.granularity)
      ? input.granularity
      : "daily";

    // Parse & validate country filter
    let countryFilter: string | null = null;
    if (typeof input.country === "string") {
      const candidate = input.country.trim().toUpperCase();
      if (candidate && candidate !== "ALL" && ISO_COUNTRY_RE.test(candidate)) {
        countryFilter = candidate;
      }
    }

    // Parse & validate year filter (must be inside the 5-year window)
    let appliedYear: number | "all" = "all";
    if (input.year !== undefined && input.year !== "" && String(input.year).toLowerCase() !== "all") {
      const parsedYear = Number(input.year);
      if (Number.isInteger(parsedYear) && parsedYear >= minYear && parsedYear <= maxYear) {
        appliedYear = parsedYear;
      }
    }

    // Parse & validate month filter (only meaningful when a specific year is selected)
    let appliedMonth: number | "all" = "all";
    if (
      appliedYear !== "all" &&
      input.month !== undefined &&
      input.month !== "" &&
      String(input.month).toLowerCase() !== "all"
    ) {
      const parsedMonth = Number(input.month);
      if (Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12) {
        appliedMonth = parsedMonth;
      }
    }

    // Parse optional explicit date range (YYYY-MM-DD), clamped inside the 5-year window
    let appliedFromDate: string | null = null;
    let appliedToDate: string | null = null;
    const fromParts =
      typeof input.fromDate === "string" ? parseIsoDateParts(input.fromDate.trim()) : null;
    const toParts =
      typeof input.toDate === "string" ? parseIsoDateParts(input.toDate.trim()) : null;

    let range: TimeRange;

    if (fromParts || toParts) {
      let rangeFrom = fromParts
        ? localMidnightToUtc(fromParts[0], fromParts[1], fromParts[2], this.utcOffsetMinutes)
        : fiveYearRange.from;

      let rangeTo = toParts
        ? new Date(
            localMidnightToUtc(toParts[0], toParts[1], toParts[2], this.utcOffsetMinutes).getTime() +
              86_400_000,
          )
        : fiveYearRange.to;

      // Clamp to 5-year window
      if (rangeFrom < fiveYearRange.from) rangeFrom = fiveYearRange.from;
      if (rangeTo > fiveYearRange.to) rangeTo = fiveYearRange.to;
      if (rangeFrom >= rangeTo) {
        rangeTo = new Date(rangeFrom.getTime() + 86_400_000);
      }

      range = { from: rangeFrom, to: rangeTo };
      if (fromParts) appliedFromDate = input.fromDate!.trim();
      if (toParts) appliedToDate = input.toDate!.trim();
      // When explicit date range is active, year/month selectors show "all" to avoid misleading UI
      appliedYear = "all";
      appliedMonth = "all";
    } else if (appliedYear !== "all" && appliedMonth !== "all") {
      const nextYear = appliedMonth === 12 ? appliedYear + 1 : appliedYear;
      const nextMonth = appliedMonth === 12 ? 1 : appliedMonth + 1;
      range = {
        from: localMidnightToUtc(appliedYear, appliedMonth, 1, this.utcOffsetMinutes),
        to: localMidnightToUtc(nextYear, nextMonth, 1, this.utcOffsetMinutes),
      };
    } else if (appliedYear !== "all") {
      range = {
        from: localMidnightToUtc(appliedYear, 1, 1, this.utcOffsetMinutes),
        to: localMidnightToUtc(appliedYear + 1, 1, 1, this.utcOffsetMinutes),
      };
    } else {
      range = fiveYearRange;
    }

    const result = await this.query.guestCountries({
      granularity,
      range,
      fiveYearRange,
      utcOffsetMinutes: this.utcOffsetMinutes,
      country: countryFilter,
    });

    // Hydrate 5-year overview so all 5 years always appear in descending order
    const yearMap = new Map<number, YearlyCountryOverviewRow>();
    for (const row of result.yearlyOverview) {
      yearMap.set(row.year, row);
    }
    const yearlyOverview: YearlyCountryOverviewRow[] = availableYears.map((yr) => {
      const existing = yearMap.get(yr);
      return (
        existing || {
          year: yr,
          visitors: 0,
          countriesCount: 0,
          pageViews: 0,
        }
      );
    });

    return {
      generatedAt: now.toISOString(),
      granularity,
      utcOffsetMinutes: this.utcOffsetMinutes,
      availableYears,
      appliedFilters: {
        year: appliedYear,
        month: appliedMonth,
        country: countryFilter || "all",
        fromDate: appliedFromDate,
        toDate: appliedToDate,
      },
      totals: result.totals,
      yearlyOverview,
      availableCountries: result.availableCountries,
      rows: result.rows,
    };
  }
}

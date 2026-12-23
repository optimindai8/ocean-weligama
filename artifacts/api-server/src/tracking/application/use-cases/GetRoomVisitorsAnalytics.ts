import type {
  AnalyticsQuery,
  RoomVisitorsYearlyOverviewRow,
  TimeRange,
} from "../ports/AnalyticsQuery.js";
import type { Clock } from "../ports/Clock.js";
import type { RoomVisitorsAnalyticsDto } from "../dto/RoomVisitorsDto.js";

const YEARS_WINDOW = 5;

export interface GetRoomVisitorsDeps {
  query: AnalyticsQuery;
  clock: Clock;
  utcOffsetMinutes: number;
}

export interface GetRoomVisitorsInput {
  year?: string | number;
  month?: string | number;
}

function localMidnightToUtc(
  year: number,
  month1Based: number,
  day: number,
  utcOffsetMinutes: number,
): Date {
  const utcMs = Date.UTC(year, month1Based - 1, day, 0, 0, 0, 0);
  return new Date(utcMs - utcOffsetMinutes * 60_000);
}

export class GetRoomVisitorsAnalytics {
  private readonly query: AnalyticsQuery;
  private readonly clock: Clock;
  private readonly utcOffsetMinutes: number;

  constructor(deps: GetRoomVisitorsDeps) {
    this.query = deps.query;
    this.clock = deps.clock;
    this.utcOffsetMinutes = deps.utcOffsetMinutes;
  }

  async execute(input: GetRoomVisitorsInput): Promise<RoomVisitorsAnalyticsDto> {
    const now = this.clock.now();
    const localNow = new Date(now.getTime() + this.utcOffsetMinutes * 60_000);
    const currentYear = localNow.getUTCFullYear();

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

    let appliedYear: number | "all" = "all";
    if (
      input.year !== undefined &&
      input.year !== "" &&
      String(input.year).toLowerCase() !== "all"
    ) {
      const parsedYear = Number(input.year);
      if (Number.isInteger(parsedYear) && parsedYear >= minYear && parsedYear <= maxYear) {
        appliedYear = parsedYear;
      }
    }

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

    let range: TimeRange;
    if (appliedYear !== "all" && appliedMonth !== "all") {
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

    const result = await this.query.roomVisitors({
      range,
      fiveYearRange,
      utcOffsetMinutes: this.utcOffsetMinutes,
    });

    // Ensure all 5 years always appear in descending order
    const yearMap = new Map<number, RoomVisitorsYearlyOverviewRow>();
    for (const row of result.yearlyOverview) {
      yearMap.set(row.year, row);
    }
    const yearlyOverview: RoomVisitorsYearlyOverviewRow[] = availableYears.map((yr) => {
      const existing = yearMap.get(yr);
      return existing || { year: yr, visitors: 0, views: 0 };
    });

    return {
      generatedAt: now.toISOString(),
      utcOffsetMinutes: this.utcOffsetMinutes,
      availableYears,
      appliedFilters: {
        year: appliedYear,
        month: appliedMonth,
      },
      totals: result.totals,
      yearlyOverview,
      rows: result.rows,
    };
  }
}

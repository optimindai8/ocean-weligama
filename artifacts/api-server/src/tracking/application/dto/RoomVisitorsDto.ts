import type {
  RoomVisitorRow,
  RoomVisitorsTotalsRow,
  RoomVisitorsYearlyOverviewRow,
} from "../ports/AnalyticsQuery.js";

export interface RoomVisitorsAnalyticsDto {
  generatedAt: string;
  utcOffsetMinutes: number;
  availableYears: number[];
  appliedFilters: {
    year: number | "all";
    month: number | "all";
  };
  totals: RoomVisitorsTotalsRow;
  yearlyOverview: RoomVisitorsYearlyOverviewRow[];
  rows: RoomVisitorRow[];
}

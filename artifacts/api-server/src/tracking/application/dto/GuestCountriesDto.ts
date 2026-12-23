import type {
  CountryGranularity,
  CountrySummaryOption,
  GuestCountryPeriodRow,
  GuestCountryTotalsRow,
  YearlyCountryOverviewRow,
} from "../ports/AnalyticsQuery.js";

export interface GuestCountriesAnalyticsDto {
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
  totals: GuestCountryTotalsRow;
  yearlyOverview: YearlyCountryOverviewRow[];
  availableCountries: CountrySummaryOption[];
  rows: GuestCountryPeriodRow[];
}

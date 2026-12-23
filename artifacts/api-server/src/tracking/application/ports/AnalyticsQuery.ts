/** Read side of storage (reporting). Kept separate from the write side on purpose. */

/** `from` is inclusive, `to` is exclusive. */
export interface TimeRange {
  from: Date;
  to: Date;
}

export interface SummaryRow {
  pageViews: number;
  visitors: number;
  sessions: number;
  returningVisitors: number;
  /** Total visible time of all engagement events, in milliseconds. */
  engagedMs: number;
  /** Number of distinct sessions that reported engagement time. */
  engagedSessions: number;
}

export interface DailyRow {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  visitors: number;
  pageViews: number;
}

export type BreakdownDimension = 'page' | 'medium' | 'source' | 'country' | 'deviceType' | 'browser' | 'os';

export interface RecentVisitDto {
  occurredAt: number;
  time: string;
  country?: string;
  deviceType?: string;
  browser?: string;
}

export interface BreakdownRow {
  label: string;
  title?: string;
  category?: string;
  visitors: number;
  views: number;
  avgDurationSeconds?: number;
  lastVisitedAt?: string | null;
  recentVisits?: RecentVisitDto[];
}

export interface CustomEventRow {
  name: string;
  count: number;
  visitors: number;
}

export interface VisitorSessionRow {
  id: number;
  sessionId: string;
  visitorId: string;
  ip: string;
  country: string;
  firstSeenAt: number;
  lastSeenAt: number;
  durationMs: number;
  pageViews: number;
  browser: string;
  os: string;
  deviceType: string;
  landingPage?: string;
}

export type CountryGranularity = "daily" | "weekly" | "monthly" | "yearly";

export interface GuestCountryPeriodRow {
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

export interface GuestCountryTotalsRow {
  totalVisitors: number;
  totalSessions: number;
  totalPageViews: number;
  uniqueCountries: number;
  topCountry: string | null;
  topCountryVisitors: number;
}

export interface CountrySummaryOption {
  country: string;
  visitors: number;
  sessions: number;
  pageViews: number;
  lastVisitAt: number;
}

export interface YearlyCountryOverviewRow {
  year: number;
  visitors: number;
  countriesCount: number;
  pageViews: number;
}

export interface GuestCountriesQueryParams {
  granularity: CountryGranularity;
  range: TimeRange;
  fiveYearRange: TimeRange;
  utcOffsetMinutes: number;
  country?: string | null;
}

export interface GuestCountriesQueryResult {
  rows: GuestCountryPeriodRow[];
  totals: GuestCountryTotalsRow;
  yearlyOverview: YearlyCountryOverviewRow[];
  availableCountries: CountrySummaryOption[];
}

export interface RoomVisitorRow {
  roomKey: string;
  slug: string;
  roomName: string;
  visitors: number;
  views: number;
  sessions: number;
  avgDurationSeconds: number;
  lastVisitedAt: number | null;
}

export interface RoomVisitorsTotalsRow {
  totalVisitors: number;
  totalViews: number;
  viewedRoomsCount: number;
  totalRoomsCount: number;
  topRoomName: string | null;
  topRoomVisitors: number;
}

export interface RoomVisitorsYearlyOverviewRow {
  year: number;
  visitors: number;
  views: number;
}

export interface RoomVisitorsQueryParams {
  range: TimeRange;
  fiveYearRange: TimeRange;
  utcOffsetMinutes: number;
}

export interface RoomVisitorsQueryResult {
  rows: RoomVisitorRow[];
  totals: RoomVisitorsTotalsRow;
  yearlyOverview: RoomVisitorsYearlyOverviewRow[];
}

export interface AnalyticsQuery {
  summary(range: TimeRange): Promise<SummaryRow>;
  daily(range: TimeRange, utcOffsetMinutes: number): Promise<DailyRow[]>;
  breakdown(dimension: BreakdownDimension, range: TimeRange, limit: number): Promise<BreakdownRow[]>;
  customEvents(range: TimeRange, limit: number): Promise<CustomEventRow[]>;
  /** Detailed visitor session entries */
  visitors(range: TimeRange, limit: number): Promise<VisitorSessionRow[]>;
  /** Distinct visitors with any activity at or after `since`. */
  activeVisitorsSince(since: Date): Promise<number>;
  /** 5-year Guest Countries analytics grouped day-wise, weekly, monthly, or yearly. */
  guestCountries(params: GuestCountriesQueryParams): Promise<GuestCountriesQueryResult>;
  /** Monthly and yearly Room Visitors analytics across the last 5 years. */
  roomVisitors(params: RoomVisitorsQueryParams): Promise<RoomVisitorsQueryResult>;
}

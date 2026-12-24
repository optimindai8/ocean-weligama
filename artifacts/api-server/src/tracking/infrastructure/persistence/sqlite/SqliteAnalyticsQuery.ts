import type { SqliteDatabase, SqliteStatement } from './openDatabase.js';
import type {
  AnalyticsQuery,
  BreakdownDimension,
  BreakdownRow,
  CountrySummaryOption,
  CustomEventRow,
  DailyRow,
  GuestCountriesQueryParams,
  GuestCountriesQueryResult,
  GuestCountryPeriodRow,
  RoomVisitorRow,
  RoomVisitorsQueryParams,
  RoomVisitorsQueryResult,
  RoomVisitorsYearlyOverviewRow,
  SummaryRow,
  TimeRange,
  VisitorSessionRow,
  YearlyCountryOverviewRow,
} from '../../../application/ports/AnalyticsQuery.js';
import { resolvePageTitle } from '../../../domain/services/PageTitleResolver.js';

/**
 * Column expression for each breakdown. This is a fixed whitelist: user input is never
 * concatenated into SQL, all values are passed as bound parameters.
 */
const DIMENSION_SQL: Record<BreakdownDimension, string> = {
  page: 'path',
  medium: 'medium',
  source: 'source',
  country: "CASE WHEN country IS NULL OR TRIM(country) = '' OR UPPER(TRIM(country)) IN ('UN', 'UNKNOWN') THEN 'LK' ELSE UPPER(TRIM(country)) END",
  deviceType: 'device_type',
  browser: 'browser',
  os: 'os',
};

export class SqliteAnalyticsQuery implements AnalyticsQuery {
  private readonly db: SqliteDatabase;
  private readonly summaryStmt: SqliteStatement;
  private readonly engagementStmt: SqliteStatement;
  private readonly dailyStmt: SqliteStatement;
  private readonly eventsStmt: SqliteStatement;
  private readonly activeStmt: SqliteStatement;
  private readonly breakdownStmts = new Map<BreakdownDimension, SqliteStatement>();

  constructor(db: SqliteDatabase) {
    this.db = db;
    this.summaryStmt = db.prepare(`
      SELECT COUNT(*)                                                     AS pageViews,
             COUNT(DISTINCT visitor_id)                                   AS visitors,
             COUNT(DISTINCT session_id)                                   AS sessions,
             COUNT(DISTINCT visitor_id)
               - COUNT(DISTINCT CASE WHEN is_returning = 0 THEN visitor_id END) AS returningVisitors
        FROM tracking_events
       WHERE type = 'pageview' AND occurred_at >= @from AND occurred_at < @to
         AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%'
    `);

    this.engagementStmt = db.prepare(`
      SELECT COALESCE(SUM(duration_ms), 0) AS engagedMs,
             COUNT(DISTINCT session_id)    AS engagedSessions
        FROM tracking_events
       WHERE type = 'engagement' AND occurred_at >= @from AND occurred_at < @to
         AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%'
    `);

    this.dailyStmt = db.prepare(`
      SELECT date(occurred_at / 1000 + @offsetSeconds, 'unixepoch') AS date,
             COUNT(DISTINCT visitor_id)                             AS visitors,
             COUNT(*)                                               AS pageViews
        FROM tracking_events
       WHERE type = 'pageview' AND occurred_at >= @from AND occurred_at < @to
         AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%'
       GROUP BY date
       ORDER BY date
    `);

    this.eventsStmt = db.prepare(`
      SELECT name, COUNT(*) AS count, COUNT(DISTINCT visitor_id) AS visitors
        FROM tracking_events
       WHERE type = 'custom'
         AND name NOT IN ('session_leave', 'session_ping')
         AND occurred_at >= @from AND occurred_at < @to
         AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%' AND path NOT LIKE '/manage%'
       GROUP BY name
       ORDER BY count DESC, name ASC
       LIMIT @limit
    `);

    this.activeStmt = db.prepare(`
      WITH latest_per_session AS (
        SELECT session_id, visitor_id, name, occurred_at,
               ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY occurred_at DESC) AS rn
          FROM tracking_events
         WHERE occurred_at >= ?
           AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%' AND path NOT LIKE '/manage%'
      )
      SELECT COUNT(DISTINCT visitor_id) AS active
        FROM latest_per_session
       WHERE rn = 1 AND COALESCE(name, '') <> 'session_leave'
    `);

    for (const [dimension, expression] of Object.entries(DIMENSION_SQL) as Array<[BreakdownDimension, string]>) {
      this.breakdownStmts.set(
        dimension,
        db.prepare(`
          SELECT ${expression}                AS label,
                 COUNT(DISTINCT visitor_id)   AS visitors,
                 COUNT(*)                     AS views
            FROM tracking_events
           WHERE type = 'pageview' AND occurred_at >= @from AND occurred_at < @to
             AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%'
           GROUP BY label
           ORDER BY visitors DESC, views DESC, label ASC
           LIMIT @limit
        `),
      );
    }
  }

  async summary(range: TimeRange): Promise<SummaryRow> {
    const params = bounds(range);
    const visits = this.summaryStmt.get(params) as Pick<
      SummaryRow,
      'pageViews' | 'visitors' | 'sessions' | 'returningVisitors'
    >;
    const engagement = this.engagementStmt.get(params) as Pick<SummaryRow, 'engagedMs' | 'engagedSessions'>;
    return { ...visits, ...engagement };
  }

  async daily(range: TimeRange, utcOffsetMinutes: number): Promise<DailyRow[]> {
    return this.dailyStmt.all({ ...bounds(range), offsetSeconds: utcOffsetMinutes * 60 }) as DailyRow[];
  }

  async breakdown(dimension: BreakdownDimension, range: TimeRange, limit: number): Promise<BreakdownRow[]> {
    if (dimension === "page") {
      const stmt = this.db.prepare(`
        SELECT ${DIMENSION_SQL.page} AS label,
               COUNT(DISTINCT visitor_id) AS visitors,
               COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS views,
               COALESCE(MAX(occurred_at), 0) AS maxOccurredAt,
               COALESCE(SUM(CASE WHEN type = 'engagement' THEN duration_ms ELSE 0 END), 0) AS totalEngagedMs,
               COUNT(DISTINCT CASE WHEN type = 'engagement' AND duration_ms > 0 THEN session_id END) AS engagedSessions
          FROM tracking_events
         WHERE occurred_at >= @from AND occurred_at < @to
           AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%'
         GROUP BY label
        HAVING COUNT(CASE WHEN type = 'pageview' THEN 1 END) > 0
         ORDER BY visitors DESC, views DESC, label ASC
         LIMIT @limit
      `);

      const rows = stmt.all({ ...bounds(range), limit }) as Array<{
        label: string;
        visitors: number;
        views: number;
        maxOccurredAt: number;
        totalEngagedMs: number;
        engagedSessions: number;
      }>;

      const recentStmt = this.db.prepare(`
        SELECT COALESCE(NULLIF(path, ''), '/') AS label,
               occurred_at AS occurredAt,
               country,
               device_type AS deviceType,
               browser
          FROM tracking_events
         WHERE type = 'pageview'
           AND occurred_at >= @from AND occurred_at < @to
           AND path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%'
         ORDER BY occurred_at DESC
         LIMIT 60
      `);

      const recentRows = recentStmt.all(bounds(range)) as Array<{
        label: string;
        occurredAt: number;
        country: string | null;
        deviceType: string | null;
        browser: string | null;
      }>;

      const recentMap = new Map<string, Array<{ occurredAt: number; time: string; country?: string; deviceType?: string; browser?: string }>>();
      for (const r of recentRows) {
        const list = recentMap.get(r.label) || [];
        if (list.length < 5) {
          list.push({
            occurredAt: r.occurredAt,
            time: new Date(r.occurredAt).toISOString(),
            country: r.country || "LK",
            deviceType: r.deviceType || "desktop",
            browser: r.browser || "Browser",
          });
          recentMap.set(r.label, list);
        }
      }

      return rows.map((row) => {
        const views = row.views || 0;
        const engagedSessions = row.engagedSessions || 0;
        const totalEngagedMs = row.totalEngagedMs || 0;
        const divisor = engagedSessions > 0 ? engagedSessions : views;
        const avgDurationSeconds = divisor > 0 ? Math.round(totalEngagedMs / divisor / 1000) : 0;
        const maxOccurredAt = row.maxOccurredAt || 0;
        const lastVisitedAt = maxOccurredAt > 0 ? new Date(maxOccurredAt).toISOString() : null;

        const path = row.label || "/";
        const { title, category } = resolvePageTitle(path);

        return {
          label: path,
          title,
          category,
          visitors: row.visitors || 0,
          views,
          avgDurationSeconds,
          lastVisitedAt,
          recentVisits: recentMap.get(row.label) || [],
        };
      });
    }

    const statement = this.breakdownStmts.get(dimension);
    if (!statement) throw new Error(`Unsupported breakdown dimension: ${dimension}`);
    return statement.all({ ...bounds(range), limit }) as BreakdownRow[];
  }

  async customEvents(range: TimeRange, limit: number): Promise<CustomEventRow[]> {
    return this.eventsStmt.all({ ...bounds(range), limit }) as CustomEventRow[];
  }

  async activeVisitorsSince(since: Date): Promise<number> {
    const row = this.activeStmt.get(since.getTime()) as { active: number };
    return row.active;
  }

  async visitors(range: TimeRange, limit: number): Promise<VisitorSessionRow[]> {
    const stmt = this.db.prepare(`
      WITH session_agg AS (
        SELECT 
          session_id AS sessionId,
          visitor_id AS visitorId,
          MIN(occurred_at) AS firstSeenAt,
          MAX(occurred_at) AS lastSeenAt,
          COALESCE(SUM(CASE WHEN type = 'engagement' THEN duration_ms ELSE 0 END), 0) AS durationMs,
          COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS pageViews,
          COALESCE(country, 'LK') AS country,
          COALESCE(browser, 'Other') AS browser,
          COALESCE(os, 'Other') AS os,
          COALESCE(device_type, 'desktop') AS deviceType,
          COALESCE(ip_hash, '') AS ip,
          COALESCE(path, '/') AS landingPage
        FROM tracking_events
        WHERE path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%'
        GROUP BY session_id, visitor_id
      ),
      numbered_sessions AS (
        SELECT 
          ROW_NUMBER() OVER (ORDER BY firstSeenAt ASC) AS visitorNumber,
          *
        FROM session_agg
      )
      SELECT * 
      FROM numbered_sessions
      WHERE firstSeenAt >= @from AND firstSeenAt < @to
      ORDER BY visitorNumber DESC
      LIMIT @limit
    `);
    const rows = stmt.all({ ...bounds(range), limit }) as any[];
    return rows.map((r, i) => ({
      id: Number(r.visitorNumber || i + 1),
      sessionId: r.sessionId,
      visitorId: r.visitorId,
      ip: r.ip || "",
      country: r.country || "LK",
      firstSeenAt: Number(r.firstSeenAt),
      lastSeenAt: Number(r.lastSeenAt),
      durationMs: Number(r.durationMs || 0),
      pageViews: Number(r.pageViews || 0),
      browser: r.browser || "Other",
      os: r.os || "Other",
      deviceType: r.deviceType || "desktop",
      landingPage: r.landingPage || "/",
    }));
  }

  async guestCountries(params: GuestCountriesQueryParams): Promise<GuestCountriesQueryResult> {
    const fromMs = params.range.from.getTime();
    const toMs = params.range.to.getTime();
    const fiveYearFromMs = params.fiveYearRange.from.getTime();
    const fiveYearToMs = params.fiveYearRange.to.getTime();
    const offsetSeconds = params.utcOffsetMinutes * 60;
    const countryFilter = params.country ? params.country.trim().toUpperCase() : null;

    const countryExpr = `CASE WHEN country IS NULL OR TRIM(country) = '' OR UPPER(TRIM(country)) IN ('UN', 'UNKNOWN') THEN 'LK' ELSE UPPER(TRIM(country)) END`;
    const publicPathFilter = `path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%' AND path NOT LIKE '/manage%'`;

    let periodKeyExpr: string;
    let periodStartExpr: string;
    let periodEndExpr: string;

    switch (params.granularity) {
      case "weekly":
        periodStartExpr = `date(occurred_at / 1000 + @offsetSeconds, 'unixepoch', 'weekday 0', '-6 days')`;
        periodEndExpr = `date(occurred_at / 1000 + @offsetSeconds, 'unixepoch', 'weekday 0')`;
        periodKeyExpr = periodStartExpr;
        break;
      case "monthly":
        periodKeyExpr = `strftime('%Y-%m', occurred_at / 1000 + @offsetSeconds, 'unixepoch')`;
        periodStartExpr = `date(occurred_at / 1000 + @offsetSeconds, 'unixepoch', 'start of month')`;
        periodEndExpr = `date(occurred_at / 1000 + @offsetSeconds, 'unixepoch', 'start of month', '+1 month', '-1 day')`;
        break;
      case "yearly":
        periodKeyExpr = `strftime('%Y', occurred_at / 1000 + @offsetSeconds, 'unixepoch')`;
        periodStartExpr = `date(occurred_at / 1000 + @offsetSeconds, 'unixepoch', 'start of year')`;
        periodEndExpr = `date(occurred_at / 1000 + @offsetSeconds, 'unixepoch', 'start of year', '+1 year', '-1 day')`;
        break;
      case "daily":
      default:
        periodKeyExpr = `date(occurred_at / 1000 + @offsetSeconds, 'unixepoch')`;
        periodStartExpr = periodKeyExpr;
        periodEndExpr = periodKeyExpr;
        break;
    }

    const rowsStmt = this.db.prepare(`
      WITH scoped AS (
        SELECT
          visitor_id,
          session_id,
          type,
          occurred_at,
          ${countryExpr} AS country_code
        FROM tracking_events
        WHERE occurred_at >= @from AND occurred_at < @to
          AND ${publicPathFilter}
      )
      SELECT
        ${periodKeyExpr} AS periodKey,
        ${periodStartExpr} AS periodStart,
        ${periodEndExpr} AS periodEnd,
        country_code AS country,
        COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(DISTINCT session_id) AS sessions,
        COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS pageViews,
        MIN(occurred_at) AS firstVisitAt,
        MAX(occurred_at) AS lastVisitAt
      FROM scoped
      WHERE (@country IS NULL OR country_code = @country)
      GROUP BY periodKey, periodStart, periodEnd, country_code
      ORDER BY periodStart DESC, visitors DESC, pageViews DESC, country_code ASC
      LIMIT 5000
    `);

    const totalsStmt = this.db.prepare(`
      WITH scoped AS (
        SELECT
          visitor_id,
          session_id,
          type,
          ${countryExpr} AS country_code
        FROM tracking_events
        WHERE occurred_at >= @from AND occurred_at < @to
          AND ${publicPathFilter}
      )
      SELECT
        COUNT(DISTINCT visitor_id) AS totalVisitors,
        COUNT(DISTINCT session_id) AS totalSessions,
        COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS totalPageViews,
        COUNT(DISTINCT country_code) AS uniqueCountries
      FROM scoped
      WHERE (@country IS NULL OR country_code = @country)
    `);

    const topCountryStmt = this.db.prepare(`
      WITH scoped AS (
        SELECT
          visitor_id,
          type,
          ${countryExpr} AS country_code
        FROM tracking_events
        WHERE occurred_at >= @from AND occurred_at < @to
          AND ${publicPathFilter}
      )
      SELECT
        country_code AS country,
        COUNT(DISTINCT visitor_id) AS visitors
      FROM scoped
      WHERE (@country IS NULL OR country_code = @country)
      GROUP BY country_code
      ORDER BY visitors DESC, COUNT(CASE WHEN type = 'pageview' THEN 1 END) DESC, country_code ASC
      LIMIT 1
    `);

    const yearlyStmt = this.db.prepare(`
      WITH scoped AS (
        SELECT
          visitor_id,
          type,
          occurred_at,
          ${countryExpr} AS country_code
        FROM tracking_events
        WHERE occurred_at >= @fiveYearFrom AND occurred_at < @fiveYearTo
          AND ${publicPathFilter}
      )
      SELECT
        CAST(strftime('%Y', occurred_at / 1000 + @offsetSeconds, 'unixepoch') AS INTEGER) AS year,
        COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(DISTINCT country_code) AS countriesCount,
        COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS pageViews
      FROM scoped
      WHERE (@country IS NULL OR country_code = @country)
      GROUP BY year
      ORDER BY year DESC
    `);

    const availableCountriesStmt = this.db.prepare(`
      SELECT
        ${countryExpr} AS country,
        COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(DISTINCT session_id) AS sessions,
        COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS pageViews,
        MAX(occurred_at) AS lastVisitAt
      FROM tracking_events
      WHERE occurred_at >= @fiveYearFrom AND occurred_at < @fiveYearTo
        AND ${publicPathFilter}
      GROUP BY country
      ORDER BY visitors DESC, pageViews DESC, country ASC
    `);

    const rawRows = rowsStmt.all({
      from: fromMs,
      to: toMs,
      offsetSeconds,
      country: countryFilter,
    }) as Array<any>;

    const totalsRow = totalsStmt.get({
      from: fromMs,
      to: toMs,
      country: countryFilter,
    }) as any;

    const topRow = topCountryStmt.get({
      from: fromMs,
      to: toMs,
      country: countryFilter,
    }) as any;

    const yearlyRows = yearlyStmt.all({
      fiveYearFrom: fiveYearFromMs,
      fiveYearTo: fiveYearToMs,
      offsetSeconds,
      country: countryFilter,
    }) as Array<any>;

    const availableCountryRows = availableCountriesStmt.all({
      fiveYearFrom: fiveYearFromMs,
      fiveYearTo: fiveYearToMs,
    }) as Array<any>;

    const rows: GuestCountryPeriodRow[] = rawRows.map((r) => ({
      periodKey:
        params.granularity === "weekly"
          ? isoWeekKeyFromMonday(String(r.periodStart))
          : String(r.periodKey),
      periodStart: String(r.periodStart),
      periodEnd: String(r.periodEnd),
      country: String(r.country || "LK"),
      visitors: Number(r.visitors || 0),
      sessions: Number(r.sessions || 0),
      pageViews: Number(r.pageViews || 0),
      firstVisitAt: Number(r.firstVisitAt || 0),
      lastVisitAt: Number(r.lastVisitAt || 0),
    }));

    const yearlyOverview: YearlyCountryOverviewRow[] = yearlyRows.map((r) => ({
      year: Number(r.year),
      visitors: Number(r.visitors || 0),
      countriesCount: Number(r.countriesCount || 0),
      pageViews: Number(r.pageViews || 0),
    }));

    const availableCountries: CountrySummaryOption[] = availableCountryRows.map((r) => ({
      country: String(r.country || "LK"),
      visitors: Number(r.visitors || 0),
      sessions: Number(r.sessions || 0),
      pageViews: Number(r.pageViews || 0),
      lastVisitAt: Number(r.lastVisitAt || 0),
    }));

    return {
      rows,
      totals: {
        totalVisitors: Number(totalsRow?.totalVisitors || 0),
        totalSessions: Number(totalsRow?.totalSessions || 0),
        totalPageViews: Number(totalsRow?.totalPageViews || 0),
        uniqueCountries: Number(totalsRow?.uniqueCountries || 0),
        topCountry: topRow?.country ? String(topRow.country) : null,
        topCountryVisitors: Number(topRow?.visitors || 0),
      },
      yearlyOverview,
      availableCountries,
    };
  }

  async roomVisitors(params: RoomVisitorsQueryParams): Promise<RoomVisitorsQueryResult> {
    const fromMs = params.range.from.getTime();
    const toMs = params.range.to.getTime();
    const fiveYearFromMs = params.fiveYearRange.from.getTime();
    const fiveYearToMs = params.fiveYearRange.to.getTime();
    const offsetSeconds = params.utcOffsetMinutes * 60;

    const publicPathFilter = `path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%' AND path NOT LIKE '/manage%'`;
    // Normalize SQLite path: strip ?query, #hash, trim leading/trailing '/'
    const stripQuery = `CASE WHEN INSTR(path, '?') > 0 THEN SUBSTR(path, 1, INSTR(path, '?') - 1) ELSE path END`;
    const stripHash = `CASE WHEN INSTR(${stripQuery}, '#') > 0 THEN SUBSTR(${stripQuery}, 1, INSTR(${stripQuery}, '#') - 1) ELSE ${stripQuery} END`;
    const cleanPathExpr = `LOWER(TRIM(${stripHash}, '/'))`;
    const afterRoomsExpr = `SUBSTR(${cleanPathExpr}, 7)`;
    const roomSegExpr = `CASE WHEN INSTR(${afterRoomsExpr}, '/') > 0 THEN SUBSTR(${afterRoomsExpr}, 1, INSTR(${afterRoomsExpr}, '/') - 1) ELSE ${afterRoomsExpr} END`;

    const statsStmt = this.db.prepare(`
      WITH room_events AS (
        SELECT
          visitor_id,
          session_id,
          type,
          duration_ms,
          occurred_at,
          ${roomSegExpr} AS room_seg
        FROM tracking_events
        WHERE occurred_at >= @from AND occurred_at < @to
          AND ${publicPathFilter}
          AND ${cleanPathExpr} LIKE 'rooms/%'
      )
      SELECT
        room_seg AS roomKey,
        room_seg AS slug,
        COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS views,
        COUNT(DISTINCT session_id) AS sessions,
        COALESCE(SUM(CASE WHEN type = 'engagement' THEN duration_ms ELSE 0 END), 0) AS totalEngagedMs,
        COUNT(DISTINCT CASE WHEN type = 'engagement' AND duration_ms > 0 THEN session_id END) AS engagedSessions,
        MAX(occurred_at) AS lastVisitedAt
      FROM room_events
      WHERE room_seg <> ''
      GROUP BY room_seg
      HAVING COUNT(CASE WHEN type = 'pageview' THEN 1 END) > 0 OR COUNT(DISTINCT visitor_id) > 0
    `);

    const totalsStmt = this.db.prepare(`
      WITH room_events AS (
        SELECT
          visitor_id,
          type,
          ${roomSegExpr} AS room_seg
        FROM tracking_events
        WHERE occurred_at >= @from AND occurred_at < @to
          AND ${publicPathFilter}
          AND ${cleanPathExpr} LIKE 'rooms/%'
      )
      SELECT
        COUNT(DISTINCT visitor_id) AS totalVisitors,
        COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS totalViews
      FROM room_events
      WHERE room_seg <> ''
    `);

    const yearlyStmt = this.db.prepare(`
      WITH room_events AS (
        SELECT
          visitor_id,
          type,
          occurred_at,
          ${roomSegExpr} AS room_seg
        FROM tracking_events
        WHERE occurred_at >= @fiveYearFrom AND occurred_at < @fiveYearTo
          AND ${publicPathFilter}
          AND ${cleanPathExpr} LIKE 'rooms/%'
      )
      SELECT
        CAST(strftime('%Y', occurred_at / 1000 + @offsetSeconds, 'unixepoch') AS INTEGER) AS year,
        COUNT(DISTINCT visitor_id) AS visitors,
        COUNT(CASE WHEN type = 'pageview' THEN 1 END) AS views
      FROM room_events
      WHERE room_seg <> ''
      GROUP BY year
      ORDER BY year DESC
    `);

    const rawRows = statsStmt.all({ from: fromMs, to: toMs }) as Array<any>;
    const totalsRow = totalsStmt.get({ from: fromMs, to: toMs }) as any;
    const yearlyRows = yearlyStmt.all({
      fiveYearFrom: fiveYearFromMs,
      fiveYearTo: fiveYearToMs,
      offsetSeconds,
    }) as Array<any>;

    const rows: RoomVisitorRow[] = rawRows
      .map((s) => {
        const visitors = Number(s.visitors || 0);
        const views = Number(s.views || 0);
        const sessions = Number(s.sessions || 0);
        const totalEngagedMs = Number(s.totalEngagedMs || 0);
        const engagedSessions = Number(s.engagedSessions || 0);
        const divisor = engagedSessions > 0 ? engagedSessions : views;
        const avgDurationSeconds = divisor > 0 ? Math.round(totalEngagedMs / divisor / 1000) : 0;
        const slug = String(s.slug || "");

        return {
          roomKey: String(s.roomKey || slug),
          slug,
          roomName: resolvePageTitle(`/rooms/${slug}`).title,
          visitors,
          views,
          sessions,
          avgDurationSeconds,
          lastVisitedAt: s.lastVisitedAt ? Number(s.lastVisitedAt) : null,
        };
      })
      .sort(
        (a, b) =>
          b.visitors - a.visitors ||
          b.views - a.views ||
          a.roomName.localeCompare(b.roomName),
      );

    const viewedRoomsCount = rows.filter((r) => r.visitors > 0).length;
    const topRoom = rows.length > 0 && rows[0].visitors > 0 ? rows[0] : null;

    const yearlyOverview: RoomVisitorsYearlyOverviewRow[] = yearlyRows.map((r) => ({
      year: Number(r.year),
      visitors: Number(r.visitors || 0),
      views: Number(r.views || 0),
    }));

    return {
      rows,
      totals: {
        totalVisitors: Number(totalsRow?.totalVisitors || 0),
        totalViews: Number(totalsRow?.totalViews || 0),
        viewedRoomsCount,
        totalRoomsCount: rows.length,
        topRoomName: topRoom?.roomName || null,
        topRoomVisitors: topRoom?.visitors || 0,
      },
      yearlyOverview,
    };
  }
}

function isoWeekKeyFromMonday(mondayIso: string): string {
  const parts = mondayIso.split("-").map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return mondayIso;
  const thursday = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 3));
  const isoYear = thursday.getUTCFullYear();
  const jan1 = Date.UTC(isoYear, 0, 1);
  const weekNum = Math.floor((thursday.getTime() - jan1) / 86_400_000 / 7) + 1;
  return `${isoYear}-W${String(weekNum).padStart(2, "0")}`;
}

function bounds(range: TimeRange): { from: number; to: number } {
  return { from: range.from.getTime(), to: range.to.getTime() };
}

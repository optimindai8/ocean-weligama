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
} from "../../../application/ports/AnalyticsQuery.js";
import type { PgQueryExecutor } from "./PostgresEventRepository.js";
import { resolvePageTitle } from "../../../domain/services/PageTitleResolver.js";

const DIMENSION_SQL: Record<BreakdownDimension, string> = {
  page: "COALESCE(NULLIF(path, ''), '/')",
  medium: "COALESCE(NULLIF(medium, ''), 'none')",
  source: "COALESCE(NULLIF(source, ''), 'direct')",
  country: "CASE WHEN country IS NULL OR TRIM(country) = '' OR UPPER(TRIM(country)) IN ('UN', 'UNKNOWN') THEN 'LK' ELSE UPPER(TRIM(country)) END",
  deviceType: "COALESCE(NULLIF(device_type, ''), 'desktop')",
  browser: "COALESCE(NULLIF(browser, ''), 'Other')",
  os: "COALESCE(NULLIF(os, ''), 'Other')",
};

export class PostgresAnalyticsQuery implements AnalyticsQuery {
  constructor(private readonly pool: PgQueryExecutor) {}

  async summary(range: TimeRange): Promise<SummaryRow> {
    const fromMs = range.from.getTime();
    const toMs = range.to.getTime();

    const visitsRes = await this.pool.query<{
      pageViews: number | string;
      visitors: number | string;
      sessions: number | string;
      returningVisitors: number | string;
    }>(
      `
      SELECT 
        COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "pageViews",
        COUNT(DISTINCT visitor_id)::int AS "visitors",
        COUNT(DISTINCT session_id)::int AS "sessions",
        (COUNT(DISTINCT visitor_id) - COUNT(DISTINCT CASE WHEN is_returning = 0 THEN visitor_id END))::int AS "returningVisitors"
      FROM tracking_events
      WHERE occurred_at >= $1 AND occurred_at < $2
        AND path NOT LIKE '/ow-admin%' 
        AND path NOT LIKE '/admin%' 
        AND path NOT LIKE '%/admin%'
      `,
      [fromMs, toMs]
    );

    const engRes = await this.pool.query<{
      engagedMs: number | string;
      engagedSessions: number | string;
    }>(
      `
      SELECT 
        COALESCE(SUM(duration_ms), 0)::bigint AS "engagedMs",
        COUNT(DISTINCT session_id)::int AS "engagedSessions"
      FROM tracking_events
      WHERE type = 'engagement' AND occurred_at >= $1 AND occurred_at < $2
        AND path NOT LIKE '/ow-admin%' 
        AND path NOT LIKE '/admin%' 
        AND path NOT LIKE '%/admin%'
      `,
      [fromMs, toMs]
    );

    const visits = visitsRes.rows[0] || {
      pageViews: 0,
      visitors: 0,
      sessions: 0,
      returningVisitors: 0,
    };

    const eng = engRes.rows[0] || {
      engagedMs: 0,
      engagedSessions: 0,
    };

    return {
      pageViews: Number(visits.pageViews || 0),
      visitors: Number(visits.visitors || 0),
      sessions: Number(visits.sessions || 0),
      returningVisitors: Number(visits.returningVisitors || 0),
      engagedMs: Number(eng.engagedMs || 0),
      engagedSessions: Number(eng.engagedSessions || 0),
    };
  }

  async daily(range: TimeRange, utcOffsetMinutes: number): Promise<DailyRow[]> {
    const fromMs = range.from.getTime();
    const toMs = range.to.getTime();
    const isHourly = (toMs - fromMs) <= 86400000;
    const formatStr = isHourly ? 'HH24:00' : 'YYYY-MM-DD';

    const res = await this.pool.query<{
      date: string;
      visitors: number | string;
      pageViews: number | string;
    }>(
      `
      SELECT 
        TO_CHAR((TO_TIMESTAMP(occurred_at / 1000.0) AT TIME ZONE 'UTC') + ($3 || ' minutes')::interval, '${formatStr}') AS date,
        COUNT(DISTINCT visitor_id)::int AS "visitors",
        COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "pageViews"
      FROM tracking_events
      WHERE occurred_at >= $1 AND occurred_at < $2
        AND path NOT LIKE '/ow-admin%' 
        AND path NOT LIKE '/admin%' 
        AND path NOT LIKE '%/admin%'
      GROUP BY date
      ORDER BY date ASC
      `,
      [fromMs, toMs, utcOffsetMinutes]
    );

    return res.rows.map((row: { date: string; visitors: number | string; pageViews: number | string }) => ({
      date: row.date,
      visitors: Number(row.visitors || 0),
      pageViews: Number(row.pageViews || 0),
    }));
  }

  async breakdown(dimension: BreakdownDimension, range: TimeRange, limit: number): Promise<BreakdownRow[]> {
    const expression = DIMENSION_SQL[dimension];
    if (!expression) throw new Error(`Unsupported breakdown dimension: ${dimension}`);

    const fromMs = range.from.getTime();
    const toMs = range.to.getTime();

    if (dimension === "page") {
      const roomMap = new Map<string, string>();
      const serviceMap = new Map<string, string>();
      const serviceCategoryMap = new Map<string, string>();
      const blogMap = new Map<string, string>();
      try {
        const [roomRes, serviceRes, blogRes] = await Promise.all([
          this.pool.query<{ id: string; slug: string; name: string }>(
            `SELECT r.id::text AS id, r.slug, COALESCE(NULLIF(t.name, ''), r.slug) AS name 
             FROM rooms r 
             LEFT JOIN room_translations t ON r.id = t.room_id AND (t.locale = 'en' OR t.locale IS NULL)
             WHERE r.deleted_at IS NULL`
          ),
          this.pool.query<{ id: string; slug: string; category: string; type: string; name: string }>(
            `SELECT s.id::text AS id, s.slug, s.category, s.type, COALESCE(NULLIF(t.name, ''), s.slug) AS name 
             FROM services s 
             LEFT JOIN service_translations t ON s.id = t.service_id AND (t.locale = 'en' OR t.locale IS NULL)`
          ),
          this.pool.query<{ id: string; title: string }>(
            `SELECT id::text AS id, title 
             FROM blogs 
             WHERE deleted_at IS NULL`
          ),
        ]);
        for (const r of roomRes.rows) {
          const cleanName = (r.name || "").trim();
          if (r.slug) roomMap.set(r.slug.toLowerCase().trim(), cleanName);
          if (r.id) roomMap.set(r.id.toLowerCase().trim(), cleanName);
        }
        for (const s of serviceRes.rows) {
          const cleanName = (s.name || "").trim();
          const cat = (s.category || s.type || "").trim();
          if (s.slug) {
            serviceMap.set(s.slug.toLowerCase().trim(), cleanName);
            serviceCategoryMap.set(s.slug.toLowerCase().trim(), cat);
          }
          if (s.id) {
            serviceMap.set(s.id.toLowerCase().trim(), cleanName);
            serviceCategoryMap.set(s.id.toLowerCase().trim(), cat);
          }
        }
        for (const b of blogRes.rows) {
          const cleanTitle = (b.title || "").trim();
          if (b.id) blogMap.set(b.id.toLowerCase().trim(), cleanTitle);
          const titleSlug = cleanTitle.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
          if (titleSlug) {
            blogMap.set(titleSlug, cleanTitle);
          }
        }
      } catch {
        // Fallback to static resolution
      }

      const res = await this.pool.query<{
        label: string;
        visitors: number | string;
        views: number | string;
        maxOccurredAt: number | string;
        totalEngagedMs: number | string;
        engagedSessions: number | string;
      }>(
        `
        SELECT 
          ${expression} AS label,
          COUNT(DISTINCT visitor_id)::int AS "visitors",
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "views",
          COALESCE(MAX(occurred_at), 0)::bigint AS "maxOccurredAt",
          COALESCE(SUM(CASE WHEN type = 'engagement' THEN duration_ms ELSE 0 END), 0)::bigint AS "totalEngagedMs",
          COUNT(DISTINCT CASE WHEN type = 'engagement' AND duration_ms > 0 THEN session_id END)::int AS "engagedSessions"
        FROM tracking_events
        WHERE occurred_at >= $1 AND occurred_at < $2
          AND path NOT LIKE '/ow-admin%' 
          AND path NOT LIKE '/admin%' 
          AND path NOT LIKE '%/admin%'
        GROUP BY label
        HAVING COUNT(CASE WHEN type = 'pageview' THEN 1 END) > 0
        ORDER BY "visitors" DESC, "views" DESC, label ASC
        LIMIT $3
        `,
        [fromMs, toMs, limit]
      );

      const labels = res.rows.map((r) => r.label);
      const recentMap = new Map<string, Array<{ occurredAt: number; time: string; country?: string; deviceType?: string; browser?: string }>>();

      if (labels.length > 0) {
        try {
          const recentRes = await this.pool.query<{
            label: string;
            occurredAt: number | string;
            country: string | null;
            deviceType: string | null;
            browser: string | null;
          }>(
            `
            SELECT 
              COALESCE(NULLIF(path, ''), '/') AS label,
              occurred_at AS "occurredAt",
              country,
              device_type AS "deviceType",
              browser
            FROM tracking_events
            WHERE type = 'pageview'
              AND occurred_at >= $1 AND occurred_at < $2
              AND COALESCE(NULLIF(path, ''), '/') = ANY($3)
              AND path NOT LIKE '/ow-admin%' 
              AND path NOT LIKE '/admin%' 
              AND path NOT LIKE '%/admin%'
            ORDER BY occurred_at DESC
            LIMIT 50
            `,
            [fromMs, toMs, labels]
          );

          for (const r of recentRes.rows) {
            const list = recentMap.get(r.label) || [];
            if (list.length < 5) {
              const occMs = Number(r.occurredAt);
              list.push({
                occurredAt: occMs,
                time: new Date(occMs).toISOString(),
                country: r.country || "LK",
                deviceType: r.deviceType || "desktop",
                browser: r.browser || "Browser",
              });
              recentMap.set(r.label, list);
            }
          }
        } catch {
          // Fallback if recent query encounters any issue
        }
      }

      return res.rows.map((row) => {
        const views = Number(row.views || 0);
        const engagedSessions = Number(row.engagedSessions || 0);
        const totalEngagedMs = Number(row.totalEngagedMs || 0);
        const divisor = engagedSessions > 0 ? engagedSessions : views;
        const avgDurationSeconds = divisor > 0 ? Math.round(totalEngagedMs / divisor / 1000) : 0;
        const maxOccurredAt = Number(row.maxOccurredAt || 0);
        const lastVisitedAt = maxOccurredAt > 0 ? new Date(maxOccurredAt).toISOString() : null;

        const path = row.label || "/";
        const { title, category } = resolvePageTitle(path, roomMap, serviceMap, blogMap, serviceCategoryMap);

        return {
          label: path,
          title,
          category,
          visitors: Number(row.visitors || 0),
          views,
          avgDurationSeconds,
          lastVisitedAt,
          recentVisits: recentMap.get(row.label) || [],
        };
      });
    }

    const res = await this.pool.query<{
      label: string;
      visitors: number | string;
      views: number | string;
    }>(
      `
      SELECT 
        ${expression} AS label,
        COUNT(DISTINCT visitor_id)::int AS "visitors",
        COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "views"
      FROM tracking_events
      WHERE occurred_at >= $1 AND occurred_at < $2
        AND path NOT LIKE '/ow-admin%' 
        AND path NOT LIKE '/admin%' 
        AND path NOT LIKE '%/admin%'
      GROUP BY label
      ORDER BY "visitors" DESC, "views" DESC, label ASC
      LIMIT $3
      `,
      [fromMs, toMs, limit]
    );

    return res.rows.map((row: { label: string; visitors: number | string; views: number | string }) => ({
      label: row.label || "LK",
      visitors: Number(row.visitors || 0),
      views: Number(row.views || 0),
    }));
  }

  async customEvents(range: TimeRange, limit: number): Promise<CustomEventRow[]> {
    const fromMs = range.from.getTime();
    const toMs = range.to.getTime();

    const res = await this.pool.query<{
      name: string;
      count: number | string;
      visitors: number | string;
    }>(
      `
      SELECT 
        name, 
        COUNT(*)::int AS "count", 
        COUNT(DISTINCT visitor_id)::int AS "visitors"
      FROM tracking_events
      WHERE type = 'custom' AND name IS NOT NULL
        AND name NOT IN ('session_leave', 'session_ping')
        AND occurred_at >= $1 AND occurred_at < $2
        AND path NOT LIKE '/ow-admin%' 
        AND path NOT LIKE '/admin%' 
        AND path NOT LIKE '%/admin%'
        AND path NOT LIKE '/manage%'
      GROUP BY name
      ORDER BY "count" DESC, name ASC
      LIMIT $3
      `,
      [fromMs, toMs, limit]
    );

    return res.rows.map((row: { name: string; count: number | string; visitors: number | string }) => ({
      name: row.name || "Unknown",
      count: Number(row.count || 0),
      visitors: Number(row.visitors || 0),
    }));
  }

  async activeVisitorsSince(since: Date): Promise<number> {
    const res = await this.pool.query<{ active: number | string }>(
      `
      WITH latest_per_session AS (
        SELECT DISTINCT ON (session_id)
          session_id,
          visitor_id,
          name,
          path,
          occurred_at
        FROM tracking_events
        WHERE occurred_at >= $1
          AND path NOT LIKE '/ow-admin%'
          AND path NOT LIKE '/admin%'
          AND path NOT LIKE '%/admin%'
          AND path NOT LIKE '/manage%'
        ORDER BY session_id, occurred_at DESC, CASE WHEN name = 'session_leave' THEN 0 ELSE 1 END ASC
      )
      SELECT COUNT(DISTINCT visitor_id)::int AS active
      FROM latest_per_session
      WHERE COALESCE(name, '') <> 'session_leave'
      `,
      [since.getTime()]
    );

    return Number(res.rows[0]?.active || 0);
  }

  async visitors(range: TimeRange, limit: number): Promise<VisitorSessionRow[]> {
    const fromMs = range.from.getTime();
    const toMs = range.to.getTime();

    const res = await this.pool.query<{
      visitorNumber: number | string;
      sessionId: string;
      visitorId: string;
      firstSeenAt: number | string;
      lastSeenAt: number | string;
      durationMs: number | string;
      pageViews: number | string;
      country: string | null;
      browser: string | null;
      os: string | null;
      deviceType: string | null;
      ip: string | null;
      landingPage: string | null;
    }>(
      `
      WITH session_agg AS (
        SELECT 
          session_id AS "sessionId",
          visitor_id AS "visitorId",
          MIN(occurred_at)::bigint AS "firstSeenAt",
          MAX(occurred_at)::bigint AS "lastSeenAt",
          COALESCE(SUM(CASE WHEN type = 'engagement' THEN duration_ms ELSE 0 END), 0)::bigint AS "durationMs",
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "pageViews",
          COALESCE(NULLIF(MAX(country), ''), 'LK') AS country,
          COALESCE(NULLIF(MAX(browser), ''), 'Other') AS browser,
          COALESCE(NULLIF(MAX(os), ''), 'Other') AS os,
          COALESCE(NULLIF(MAX(device_type), ''), 'desktop') AS "deviceType",
          COALESCE(NULLIF(MAX(ip), ''), NULLIF(MAX(ip_hash), ''), '') AS ip,
          COALESCE(NULLIF(MIN(CASE WHEN type = 'pageview' THEN path END), ''), '/') AS "landingPage"
        FROM tracking_events
        WHERE path NOT LIKE '/ow-admin%' 
          AND path NOT LIKE '/admin%' 
          AND path NOT LIKE '%/admin%'
        GROUP BY session_id, visitor_id
      ),
      numbered_sessions AS (
        SELECT 
          ROW_NUMBER() OVER (ORDER BY "firstSeenAt" ASC)::int AS "visitorNumber",
          *
        FROM session_agg
      )
      SELECT * 
      FROM numbered_sessions
      WHERE "firstSeenAt" >= $1 AND "firstSeenAt" < $2
      ORDER BY "visitorNumber" DESC
      LIMIT $3
      `,
      [fromMs, toMs, limit]
    );

    return res.rows.map((row) => {
      const firstSeenAt = Number(row.firstSeenAt);
      const lastSeenAt = Number(row.lastSeenAt);
      let durationMs = Number(row.durationMs || 0);
      if (durationMs === 0 && lastSeenAt > firstSeenAt) {
        durationMs = lastSeenAt - firstSeenAt;
      }

      return {
        id: Number(row.visitorNumber),
        sessionId: row.sessionId,
        visitorId: row.visitorId,
        ip: row.ip || "",
        country: row.country || "LK",
        firstSeenAt,
        lastSeenAt,
        durationMs,
        pageViews: Number(row.pageViews || 0),
        browser: row.browser || "Other",
        os: row.os || "Other",
        deviceType: row.deviceType || "desktop",
        landingPage: row.landingPage || "/",
      };
    });
  }

  async guestCountries(params: GuestCountriesQueryParams): Promise<GuestCountriesQueryResult> {
    const fromMs = params.range.from.getTime();
    const toMs = params.range.to.getTime();
    const fiveYearFromMs = params.fiveYearRange.from.getTime();
    const fiveYearToMs = params.fiveYearRange.to.getTime();
    const offsetMinutes = params.utcOffsetMinutes;
    const countryFilter = params.country ? params.country.trim().toUpperCase() : null;

    const countryExpr = `CASE WHEN country IS NULL OR TRIM(country) = '' OR UPPER(TRIM(country)) IN ('UN', 'UNKNOWN') THEN 'LK' ELSE UPPER(TRIM(country)) END`;
    const publicPathFilter = `path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%' AND path NOT LIKE '/manage%'`;

    let periodKeyExpr: string;
    let periodStartExpr: string;
    let periodEndExpr: string;

    switch (params.granularity) {
      case "weekly":
        periodKeyExpr = `TO_CHAR(local_ts, 'IYYY-"W"IW')`;
        periodStartExpr = `TO_CHAR(DATE_TRUNC('week', local_ts), 'YYYY-MM-DD')`;
        periodEndExpr = `TO_CHAR(DATE_TRUNC('week', local_ts) + INTERVAL '6 days', 'YYYY-MM-DD')`;
        break;
      case "monthly":
        periodKeyExpr = `TO_CHAR(local_ts, 'YYYY-MM')`;
        periodStartExpr = `TO_CHAR(DATE_TRUNC('month', local_ts), 'YYYY-MM-DD')`;
        periodEndExpr = `TO_CHAR(DATE_TRUNC('month', local_ts) + INTERVAL '1 month' - INTERVAL '1 day', 'YYYY-MM-DD')`;
        break;
      case "yearly":
        periodKeyExpr = `TO_CHAR(local_ts, 'YYYY')`;
        periodStartExpr = `TO_CHAR(DATE_TRUNC('year', local_ts), 'YYYY-MM-DD')`;
        periodEndExpr = `TO_CHAR(DATE_TRUNC('year', local_ts) + INTERVAL '1 year' - INTERVAL '1 day', 'YYYY-MM-DD')`;
        break;
      case "daily":
      default:
        periodKeyExpr = `TO_CHAR(local_ts, 'YYYY-MM-DD')`;
        periodStartExpr = `TO_CHAR(local_ts, 'YYYY-MM-DD')`;
        periodEndExpr = `TO_CHAR(local_ts, 'YYYY-MM-DD')`;
        break;
    }

    const [rowsRes, totalsRes, topCountryRes, yearlyRes, availableCountriesRes] = await Promise.all([
      this.pool.query<{
        periodKey: string;
        periodStart: string;
        periodEnd: string;
        country: string;
        visitors: number | string;
        sessions: number | string;
        pageViews: number | string;
        firstVisitAt: number | string;
        lastVisitAt: number | string;
      }>(
        `
        WITH scoped AS (
          SELECT
            visitor_id,
            session_id,
            type,
            occurred_at,
            ${countryExpr} AS country_code,
            ((TO_TIMESTAMP(occurred_at / 1000.0) AT TIME ZONE 'UTC') + ($3 || ' minutes')::interval) AS local_ts
          FROM tracking_events
          WHERE occurred_at >= $1 AND occurred_at < $2
            AND ${publicPathFilter}
        )
        SELECT
          ${periodKeyExpr} AS "periodKey",
          ${periodStartExpr} AS "periodStart",
          ${periodEndExpr} AS "periodEnd",
          country_code AS country,
          COUNT(DISTINCT visitor_id)::int AS visitors,
          COUNT(DISTINCT session_id)::int AS sessions,
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "pageViews",
          MIN(occurred_at)::bigint AS "firstVisitAt",
          MAX(occurred_at)::bigint AS "lastVisitAt"
        FROM scoped
        WHERE ($4::text IS NULL OR country_code = $4)
        GROUP BY "periodKey", "periodStart", "periodEnd", country_code
        ORDER BY "periodStart" DESC, visitors DESC, "pageViews" DESC, country_code ASC
        LIMIT 5000
        `,
        [fromMs, toMs, offsetMinutes, countryFilter]
      ),

      this.pool.query<{
        totalVisitors: number | string;
        totalSessions: number | string;
        totalPageViews: number | string;
        uniqueCountries: number | string;
      }>(
        `
        WITH scoped AS (
          SELECT
            visitor_id,
            session_id,
            type,
            ${countryExpr} AS country_code
          FROM tracking_events
          WHERE occurred_at >= $1 AND occurred_at < $2
            AND ${publicPathFilter}
        )
        SELECT
          COUNT(DISTINCT visitor_id)::int AS "totalVisitors",
          COUNT(DISTINCT session_id)::int AS "totalSessions",
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "totalPageViews",
          COUNT(DISTINCT country_code)::int AS "uniqueCountries"
        FROM scoped
        WHERE ($3::text IS NULL OR country_code = $3)
        `,
        [fromMs, toMs, countryFilter]
      ),

      this.pool.query<{
        country: string;
        visitors: number | string;
      }>(
        `
        WITH scoped AS (
          SELECT
            visitor_id,
            type,
            ${countryExpr} AS country_code
          FROM tracking_events
          WHERE occurred_at >= $1 AND occurred_at < $2
            AND ${publicPathFilter}
        )
        SELECT
          country_code AS country,
          COUNT(DISTINCT visitor_id)::int AS visitors
        FROM scoped
        WHERE ($3::text IS NULL OR country_code = $3)
        GROUP BY country_code
        ORDER BY visitors DESC, COUNT(CASE WHEN type = 'pageview' THEN 1 END) DESC, country_code ASC
        LIMIT 1
        `,
        [fromMs, toMs, countryFilter]
      ),

      this.pool.query<{
        year: number | string;
        visitors: number | string;
        countriesCount: number | string;
        pageViews: number | string;
      }>(
        `
        WITH scoped AS (
          SELECT
            visitor_id,
            type,
            ${countryExpr} AS country_code,
            ((TO_TIMESTAMP(occurred_at / 1000.0) AT TIME ZONE 'UTC') + ($3 || ' minutes')::interval) AS local_ts
          FROM tracking_events
          WHERE occurred_at >= $1 AND occurred_at < $2
            AND ${publicPathFilter}
        )
        SELECT
          EXTRACT(YEAR FROM local_ts)::int AS year,
          COUNT(DISTINCT visitor_id)::int AS visitors,
          COUNT(DISTINCT country_code)::int AS "countriesCount",
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "pageViews"
        FROM scoped
        WHERE ($4::text IS NULL OR country_code = $4)
        GROUP BY year
        ORDER BY year DESC
        `,
        [fiveYearFromMs, fiveYearToMs, offsetMinutes, countryFilter]
      ),

      this.pool.query<{
        country: string;
        visitors: number | string;
        sessions: number | string;
        pageViews: number | string;
        lastVisitAt: number | string;
      }>(
        `
        SELECT
          ${countryExpr} AS country,
          COUNT(DISTINCT visitor_id)::int AS visitors,
          COUNT(DISTINCT session_id)::int AS sessions,
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "pageViews",
          MAX(occurred_at)::bigint AS "lastVisitAt"
        FROM tracking_events
        WHERE occurred_at >= $1 AND occurred_at < $2
          AND ${publicPathFilter}
        GROUP BY country
        ORDER BY visitors DESC, "pageViews" DESC, country ASC
        `,
        [fiveYearFromMs, fiveYearToMs]
      ),
    ]);

    const rows: GuestCountryPeriodRow[] = rowsRes.rows.map((r) => ({
      periodKey: r.periodKey,
      periodStart: r.periodStart,
      periodEnd: r.periodEnd,
      country: r.country || "LK",
      visitors: Number(r.visitors || 0),
      sessions: Number(r.sessions || 0),
      pageViews: Number(r.pageViews || 0),
      firstVisitAt: Number(r.firstVisitAt || 0),
      lastVisitAt: Number(r.lastVisitAt || 0),
    }));

    const totalsRow = totalsRes.rows[0];
    const topRow = topCountryRes.rows[0];

    const yearlyOverview: YearlyCountryOverviewRow[] = yearlyRes.rows.map((r) => ({
      year: Number(r.year),
      visitors: Number(r.visitors || 0),
      countriesCount: Number(r.countriesCount || 0),
      pageViews: Number(r.pageViews || 0),
    }));

    const availableCountries: CountrySummaryOption[] = availableCountriesRes.rows.map((r) => ({
      country: r.country || "LK",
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
        topCountry: topRow?.country || null,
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
    const offsetMinutes = params.utcOffsetMinutes;

    const publicPathFilter = `path NOT LIKE '/ow-admin%' AND path NOT LIKE '/admin%' AND path NOT LIKE '%/admin%' AND path NOT LIKE '/manage%'`;
    const cleanPathExpr = `LOWER(TRIM(BOTH '/' FROM SPLIT_PART(SPLIT_PART(path, '?', 1), '#', 1)))`;
    const roomSegExpr = `SPLIT_PART(SUBSTRING(${cleanPathExpr} FROM 7), '/', 1)`;

    const activeRoomsCte = `
      active_rooms AS (
        SELECT DISTINCT ON (r.id)
          r.id::text AS id,
          r.slug,
          COALESCE(NULLIF(TRIM(t.name), ''), r.slug) AS name
        FROM rooms r
        LEFT JOIN room_translations t ON r.id = t.room_id
        WHERE r.deleted_at IS NULL
        ORDER BY r.id, CASE WHEN t.locale = 'en' THEN 0 WHEN t.locale IS NULL THEN 1 ELSE 2 END
      )
    `;

    const [activeRoomsRes, statsRes, totalsRes, yearlyRes] = await Promise.all([
      this.pool.query<{ id: string; slug: string; name: string }>(
        `
        WITH ${activeRoomsCte}
        SELECT id, slug, name FROM active_rooms ORDER BY name ASC
        `
      ).catch(() => ({ rows: [] as Array<{ id: string; slug: string; name: string }> })),

      this.pool.query<{
        roomKey: string;
        slug: string;
        roomName: string | null;
        visitors: number | string;
        views: number | string;
        sessions: number | string;
        totalEngagedMs: number | string;
        engagedSessions: number | string;
        lastVisitedAt: number | string | null;
      }>(
        `
        WITH ${activeRoomsCte},
        room_events AS (
          SELECT
            visitor_id,
            session_id,
            type,
            duration_ms,
            occurred_at,
            ${roomSegExpr} AS room_seg
          FROM tracking_events
          WHERE occurred_at >= $1 AND occurred_at < $2
            AND ${publicPathFilter}
            AND ${cleanPathExpr} LIKE 'rooms/%'
        ),
        matched_events AS (
          SELECT
            re.visitor_id,
            re.session_id,
            re.type,
            re.duration_ms,
            re.occurred_at,
            COALESCE(ar.id, re.room_seg) AS room_key,
            COALESCE(ar.slug, re.room_seg) AS room_slug,
            ar.name AS room_name
          FROM room_events re
          LEFT JOIN active_rooms ar
            ON LOWER(ar.slug) = re.room_seg OR LOWER(ar.id) = re.room_seg
          WHERE re.room_seg <> ''
        )
        SELECT
          room_key AS "roomKey",
          MAX(room_slug) AS slug,
          MAX(room_name) AS "roomName",
          COUNT(DISTINCT visitor_id)::int AS visitors,
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS views,
          COUNT(DISTINCT session_id)::int AS sessions,
          COALESCE(SUM(CASE WHEN type = 'engagement' THEN duration_ms ELSE 0 END), 0)::bigint AS "totalEngagedMs",
          COUNT(DISTINCT CASE WHEN type = 'engagement' AND duration_ms > 0 THEN session_id END)::int AS "engagedSessions",
          MAX(occurred_at)::bigint AS "lastVisitedAt"
        FROM matched_events
        GROUP BY room_key
        HAVING COUNT(CASE WHEN type = 'pageview' THEN 1 END) > 0 OR COUNT(DISTINCT visitor_id) > 0
        `,
        [fromMs, toMs]
      ),

      this.pool.query<{
        totalVisitors: number | string;
        totalViews: number | string;
      }>(
        `
        WITH room_events AS (
          SELECT
            visitor_id,
            type,
            ${roomSegExpr} AS room_seg
          FROM tracking_events
          WHERE occurred_at >= $1 AND occurred_at < $2
            AND ${publicPathFilter}
            AND ${cleanPathExpr} LIKE 'rooms/%'
        )
        SELECT
          COUNT(DISTINCT visitor_id)::int AS "totalVisitors",
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS "totalViews"
        FROM room_events
        WHERE room_seg <> ''
        `,
        [fromMs, toMs]
      ),

      this.pool.query<{
        year: number | string;
        visitors: number | string;
        views: number | string;
      }>(
        `
        WITH room_events AS (
          SELECT
            visitor_id,
            type,
            ${roomSegExpr} AS room_seg,
            ((TO_TIMESTAMP(occurred_at / 1000.0) AT TIME ZONE 'UTC') + ($3 || ' minutes')::interval) AS local_ts
          FROM tracking_events
          WHERE occurred_at >= $1 AND occurred_at < $2
            AND ${publicPathFilter}
            AND ${cleanPathExpr} LIKE 'rooms/%'
        )
        SELECT
          EXTRACT(YEAR FROM local_ts)::int AS year,
          COUNT(DISTINCT visitor_id)::int AS visitors,
          COUNT(CASE WHEN type = 'pageview' THEN 1 END)::int AS views
        FROM room_events
        WHERE room_seg <> ''
        GROUP BY year
        ORDER BY year DESC
        `,
        [fiveYearFromMs, fiveYearToMs, offsetMinutes]
      ),
    ]);

    const roomMap = new Map<string, string>();
    for (const r of activeRoomsRes.rows) {
      const cleanName = (r.name || "").trim();
      if (r.slug) roomMap.set(r.slug.toLowerCase().trim(), cleanName);
      if (r.id) roomMap.set(r.id.toLowerCase().trim(), cleanName);
    }

    const rowByKey = new Map<string, RoomVisitorRow>();

    // Seed all active hotel rooms so rooms with 0 views in the selected period are also visible
    for (const r of activeRoomsRes.rows) {
      rowByKey.set(r.id, {
        roomKey: r.id,
        slug: r.slug,
        roomName: (r.name || r.slug).trim(),
        visitors: 0,
        views: 0,
        sessions: 0,
        avgDurationSeconds: 0,
        lastVisitedAt: null,
      });
    }

    // Merge real visit statistics
    for (const s of statsRes.rows) {
      const visitors = Number(s.visitors || 0);
      const views = Number(s.views || 0);
      const sessions = Number(s.sessions || 0);
      const totalEngagedMs = Number(s.totalEngagedMs || 0);
      const engagedSessions = Number(s.engagedSessions || 0);
      const divisor = engagedSessions > 0 ? engagedSessions : views;
      const avgDurationSeconds = divisor > 0 ? Math.round(totalEngagedMs / divisor / 1000) : 0;
      const lastVisitedAt = s.lastVisitedAt ? Number(s.lastVisitedAt) : null;

      const existing = rowByKey.get(s.roomKey);
      const resolvedName =
        existing?.roomName ||
        (s.roomName ? s.roomName.trim() : null) ||
        resolvePageTitle(`/rooms/${s.slug}`, roomMap).title;

      rowByKey.set(s.roomKey, {
        roomKey: s.roomKey,
        slug: existing?.slug || s.slug,
        roomName: resolvedName,
        visitors,
        views,
        sessions,
        avgDurationSeconds,
        lastVisitedAt,
      });
    }

    const rows = Array.from(rowByKey.values()).sort(
      (a, b) =>
        b.visitors - a.visitors ||
        b.views - a.views ||
        a.roomName.localeCompare(b.roomName),
    );

    const viewedRoomsCount = rows.filter((r) => r.visitors > 0).length;
    const topRoom = rows.length > 0 && rows[0].visitors > 0 ? rows[0] : null;
    const totalsRow = totalsRes.rows[0];

    const yearlyOverview: RoomVisitorsYearlyOverviewRow[] = yearlyRes.rows.map((r) => ({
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

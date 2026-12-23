const SESSION_TOKEN_KEY = "ow-admin-token";
const SESSION_ACTIVITY_KEY = "ow-admin-last-activity";
const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes of inactivity
const ACTIVITY_THROTTLE_MS = 15 * 1000; // Throttle writes to once per 15s

let lastTouchWriteMs = 0;

/**
 * Removes any legacy admin token previously persisted in localStorage so old
 * browser sessions can never bypass the strict tab-scoped session policy.
 */
export function purgeLegacyAdminToken(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function parseJwtExpMs(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function clearAdminSession(): void {
  if (typeof window === "undefined") return;
  purgeLegacyAdminToken();
  try {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_ACTIVITY_KEY);
  } catch {
    // Ignore storage access errors
  }
  lastTouchWriteMs = 0;
}

export function setAdminSession(token: string): void {
  if (typeof window === "undefined") return;
  purgeLegacyAdminToken();
  try {
    const now = Date.now();
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(now));
    lastTouchWriteMs = now;
  } catch {
    // Ignore storage access errors
  }
}

export type SessionCheckResult =
  | { valid: true; token: string }
  | { valid: false; reason: "missing" | "expired" | "idle" };

/**
 * Validates the current tab-scoped admin session against both the JWT `exp`
 * timestamp and the sliding idle-inactivity window. Automatically clears any
 * expired or idle session.
 */
export function checkAdminSession(): SessionCheckResult {
  if (typeof window === "undefined") {
    return { valid: false, reason: "missing" };
  }

  purgeLegacyAdminToken();

  let token: string | null = null;
  let lastActivityRaw: string | null = null;
  try {
    token = sessionStorage.getItem(SESSION_TOKEN_KEY);
    lastActivityRaw = sessionStorage.getItem(SESSION_ACTIVITY_KEY);
  } catch {
    return { valid: false, reason: "missing" };
  }

  if (!token) {
    return { valid: false, reason: "missing" };
  }

  const now = Date.now();
  const expMs = parseJwtExpMs(token);
  if (!expMs || now >= expMs - 10_000) {
    clearAdminSession();
    return { valid: false, reason: "expired" };
  }

  const lastActivityMs = lastActivityRaw ? Number(lastActivityRaw) : 0;
  if (!lastActivityMs || Number.isNaN(lastActivityMs) || now - lastActivityMs > ADMIN_IDLE_TIMEOUT_MS) {
    clearAdminSession();
    return { valid: false, reason: "idle" };
  }

  return { valid: true, token };
}

/**
 * Returns the active, valid admin Bearer token for API calls, or `null` if the
 * tab was closed, the session idled out, or the JWT expired.
 */
export function getAdminToken(): string | null {
  const status = checkAdminSession();
  return status.valid ? status.token : null;
}

/**
 * Extends the sliding idle-inactivity timer while the admin is actively using
 * the dashboard. Throttled for zero UI overhead.
 */
export function touchAdminActivity(): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (now - lastTouchWriteMs < ACTIVITY_THROTTLE_MS) return;

  const status = checkAdminSession();
  if (!status.valid) return;

  try {
    sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(now));
    lastTouchWriteMs = now;
  } catch {
    // Ignore storage access errors
  }
}

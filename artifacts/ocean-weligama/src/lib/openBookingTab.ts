import type { MouseEvent } from "react";

/**
 * Opens a same-origin /book URL in a new browser tab while preserving the
 * same-origin `window.opener` relationship so the booking navbar's Back button
 * can cleanly close the booking tab and return focus to the previous main
 * website tab.
 */
export function openBookingTab(url: string): void {
  if (typeof window === "undefined") return;
  const win = window.open(url, "_blank");
  if (!win) {
    window.location.href = url;
  }
}

/**
 * Click handler for <a> booking links. Respects modifier/middle clicks while
 * opening normal clicks via `window.open(url, "_blank")` so `window.close()`
 * and `window.opener.focus()` work reliably across Chrome, Safari, Firefox,
 * and Edge.
 */
export function handleBookingLinkClick(
  e: MouseEvent<HTMLAnchorElement>,
  url: string,
  beforeOpen?: () => void,
): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    beforeOpen?.();
    return;
  }
  e.preventDefault();
  beforeOpen?.();
  openBookingTab(url);
}

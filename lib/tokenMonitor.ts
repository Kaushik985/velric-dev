/**
 * Token refresh monitoring for development and debugging.
 * Logs refresh events when NODE_ENV === 'development'.
 */

export type TokenRefreshEvent =
  | "REFRESH_STARTED"
  | "REFRESH_SUCCESS"
  | "REFRESH_FAILED"
  | "PROACTIVE_REFRESH";

export function logTokenRefresh(
  event: TokenRefreshEvent,
  details: Record<string, unknown> = {}
): void {
  if (typeof process !== "undefined" && process.env.NODE_ENV === "development") {
    console.log(`[Token Monitor] ${event}`, {
      timestamp: new Date().toISOString(),
      ...details,
    });
  }
}

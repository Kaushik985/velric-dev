"use strict";
/**
 * Token refresh monitoring for development and debugging.
 * Logs refresh events when NODE_ENV === 'development'.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.logTokenRefresh = logTokenRefresh;
function logTokenRefresh(event, details = {}) {
    if (typeof process !== "undefined" && process.env.NODE_ENV === "development") {
        console.log(`[Token Monitor] ${event}`, {
            timestamp: new Date().toISOString(),
            ...details,
        });
    }
}

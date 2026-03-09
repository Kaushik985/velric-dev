"use strict";
/**
 * Timer utility functions for mission timing
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseTimeEstimate = parseTimeEstimate;
exports.formatTimeRemaining = formatTimeRemaining;
exports.calculateTimeRemaining = calculateTimeRemaining;
exports.isTimerExpired = isTimerExpired;
exports.getTimerStatus = getTimerStatus;
/**
 * Parse time estimate string to milliseconds
 * Handles formats like:
 * - "2 hours" → 7200000ms
 * - "1 hour 30 minutes" → 5400000ms
 * - "90 minutes" → 5400000ms
 * - "2h" → 7200000ms
 * - "120 min" → 7200000ms
 */
function parseTimeEstimate(timeEstimate) {
    if (!timeEstimate)
        return 0;
    const normalized = timeEstimate.toLowerCase().trim();
    let totalMs = 0;
    // Extract hours
    const hourMatch = normalized.match(/(\d+)\s*(?:hour|hours|h|hr|hrs)/);
    if (hourMatch) {
        const hours = parseInt(hourMatch[1], 10);
        totalMs += hours * 60 * 60 * 1000;
    }
    // Extract minutes
    const minuteMatch = normalized.match(/(\d+)\s*(?:minute|minutes|min|mins|m)/);
    if (minuteMatch) {
        const minutes = parseInt(minuteMatch[1], 10);
        totalMs += minutes * 60 * 1000;
    }
    // Extract days (for longer missions)
    const dayMatch = normalized.match(/(\d+)\s*(?:day|days|d)/);
    if (dayMatch) {
        const days = parseInt(dayMatch[1], 10);
        totalMs += days * 24 * 60 * 60 * 1000;
    }
    // If no matches found, try to parse as a single number (assume minutes)
    // Since timeEstimate is now generated as integer minutes only (e.g., 45, 60, 90)
    if (totalMs === 0) {
        const numberMatch = normalized.match(/^(\d+)$/);
        if (numberMatch) {
            const num = parseInt(numberMatch[1], 10);
            // Numeric-only values are in minutes
            totalMs = num * 60 * 1000;
        }
    }
    return totalMs;
}
/**
 * Format remaining time as "HH:MM:SS" or "MM:SS"
 */
function formatTimeRemaining(ms) {
    if (ms <= 0) {
        return '00:00:00';
    }
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    else {
        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
}
/**
 * Calculate remaining time in milliseconds
 * @param startTime - Start timestamp (ISO string or number)
 * @param durationMs - Total duration in milliseconds
 * @returns Remaining time in milliseconds (0 if expired)
 */
function calculateTimeRemaining(startTime, durationMs) {
    const start = typeof startTime === 'string' ? new Date(startTime).getTime() : startTime;
    const now = Date.now();
    const elapsed = now - start;
    const remaining = durationMs - elapsed;
    return Math.max(0, remaining);
}
/**
 * Check if timer is expired
 */
function isTimerExpired(startTime, durationMs) {
    return calculateTimeRemaining(startTime, durationMs) === 0;
}
/**
 * Get timer status (running, low, expired)
 */
function getTimerStatus(startTime, durationMs) {
    if (isTimerExpired(startTime, durationMs)) {
        return 'expired';
    }
    const remaining = calculateTimeRemaining(startTime, durationMs);
    const percentage = (remaining / durationMs) * 100;
    if (percentage < 10) {
        return 'low';
    }
    return 'running';
}

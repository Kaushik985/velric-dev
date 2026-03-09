"use strict";
// Velric Wrapped - Utility Functions
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatDate = formatDate;
exports.formatMonth = formatMonth;
exports.daysSince = daysSince;
exports.monthsSince = monthsSince;
exports.formatDuration = formatDuration;
exports.getDayName = getDayName;
exports.getTimePeriod = getTimePeriod;
exports.formatHourRange = formatHourRange;
exports.calculatePercentage = calculatePercentage;
exports.roundToDecimal = roundToDecimal;
exports.getLetterGrade = getLetterGrade;
exports.getTopPercentageGroup = getTopPercentageGroup;
exports.minutesToHours = minutesToHours;
exports.getOrdinalSuffix = getOrdinalSuffix;
exports.safeDivide = safeDivide;
exports.calculateAverage = calculateAverage;
exports.findMostFrequent = findMostFrequent;
exports.groupAndCount = groupAndCount;
exports.sortByValueDesc = sortByValueDesc;
const date_fns_1 = require("date-fns");
/**
 * Format date to readable string
 */
function formatDate(date) {
    const dateObj = typeof date === 'string' ? (0, date_fns_1.parseISO)(date) : date;
    return (0, date_fns_1.format)(dateObj, 'MMMM d, yyyy');
}
/**
 * Format month for display
 */
function formatMonth(date) {
    const dateObj = typeof date === 'string' ? (0, date_fns_1.parseISO)(date) : date;
    return (0, date_fns_1.format)(dateObj, 'MMMM yyyy');
}
/**
 * Calculate days since a date
 */
function daysSince(date) {
    const dateObj = typeof date === 'string' ? (0, date_fns_1.parseISO)(date) : date;
    return (0, date_fns_1.differenceInDays)(new Date(), dateObj);
}
/**
 * Calculate months since a date
 */
function monthsSince(date) {
    const dateObj = typeof date === 'string' ? (0, date_fns_1.parseISO)(date) : date;
    return (0, date_fns_1.differenceInMonths)(new Date(), dateObj);
}
/**
 * Format duration in minutes to readable string
 */
function formatDuration(minutes) {
    if (minutes < 60) {
        return `${Math.round(minutes)} minutes`;
    }
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    if (mins === 0) {
        return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
    }
    return `${hours}h ${mins}m`;
}
/**
 * Get day name from day of week number (0 = Sunday, 6 = Saturday)
 */
function getDayName(dayOfWeek) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[dayOfWeek] || 'Unknown';
}
/**
 * Get time period name from hour (0-23)
 */
function getTimePeriod(hour) {
    if (hour >= 6 && hour < 12)
        return 'morning';
    if (hour >= 12 && hour < 18)
        return 'afternoon';
    if (hour >= 18 && hour < 22)
        return 'evening';
    return 'night';
}
/**
 * Format hour range for display
 */
function formatHourRange(startHour, endHour) {
    const formatHour = (h) => {
        if (h === 0)
            return '12am';
        if (h === 12)
            return '12pm';
        if (h < 12)
            return `${h}am`;
        return `${h - 12}pm`;
    };
    return `${formatHour(startHour)} - ${formatHour(endHour)}`;
}
/**
 * Calculate percentage
 */
function calculatePercentage(value, total) {
    if (total === 0)
        return 0;
    return Math.round((value / total) * 100);
}
/**
 * Round to decimal places
 */
function roundToDecimal(value, decimals = 1) {
    return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
}
/**
 * Get grade letter from numeric grade (0-100)
 */
function getLetterGrade(grade) {
    if (grade >= 97)
        return 'A+';
    if (grade >= 93)
        return 'A';
    if (grade >= 90)
        return 'A-';
    if (grade >= 87)
        return 'B+';
    if (grade >= 83)
        return 'B';
    if (grade >= 80)
        return 'B-';
    if (grade >= 77)
        return 'C+';
    if (grade >= 73)
        return 'C';
    if (grade >= 70)
        return 'C-';
    if (grade >= 67)
        return 'D+';
    if (grade >= 63)
        return 'D';
    if (grade >= 60)
        return 'D-';
    return 'F';
}
/**
 * Get top percentage group label
 */
function getTopPercentageGroup(percentile) {
    if (percentile <= 1)
        return 'Top 1%';
    if (percentile <= 5)
        return 'Top 5%';
    if (percentile <= 10)
        return 'Top 10%';
    if (percentile <= 25)
        return 'Top 25%';
    if (percentile <= 50)
        return 'Top 50%';
    return 'Active User';
}
/**
 * Convert minutes to hours
 */
function minutesToHours(minutes) {
    return roundToDecimal(minutes / 60, 1);
}
/**
 * Get ordinal suffix for numbers (1st, 2nd, 3rd, etc.)
 */
function getOrdinalSuffix(num) {
    const j = num % 10;
    const k = num % 100;
    if (j === 1 && k !== 11)
        return `${num}st`;
    if (j === 2 && k !== 12)
        return `${num}nd`;
    if (j === 3 && k !== 13)
        return `${num}rd`;
    return `${num}th`;
}
/**
 * Safely divide with fallback
 */
function safeDivide(numerator, denominator, fallback = 0) {
    if (denominator === 0)
        return fallback;
    return numerator / denominator;
}
/**
 * Calculate average
 */
function calculateAverage(values) {
    if (values.length === 0)
        return 0;
    const sum = values.reduce((acc, val) => acc + val, 0);
    return roundToDecimal(sum / values.length, 1);
}
/**
 * Find most frequent item in array
 */
function findMostFrequent(items) {
    if (items.length === 0)
        return null;
    const frequency = new Map();
    items.forEach((item) => {
        frequency.set(item, (frequency.get(item) || 0) + 1);
    });
    let maxCount = 0;
    let mostFrequent = null;
    frequency.forEach((count, item) => {
        if (count > maxCount) {
            maxCount = count;
            mostFrequent = item;
        }
    });
    return mostFrequent;
}
/**
 * Group items by key and count
 */
function groupAndCount(items, keyFn) {
    const grouped = {};
    items.forEach((item) => {
        const key = keyFn(item);
        grouped[key] = (grouped[key] || 0) + 1;
    });
    return grouped;
}
/**
 * Sort object entries by value (descending)
 */
function sortByValueDesc(obj) {
    return Object.entries(obj).sort(([, a], [, b]) => b - a);
}

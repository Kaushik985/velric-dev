// Velric Wrapped - Utility Functions

import { format, differenceInDays, differenceInMonths, parseISO } from 'date-fns';

/**
 * Format date to readable string
 */
export function formatDate(date: Date | string): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  return format(dateObj, 'MMMM d, yyyy');
}

/**
 * Format month for display
 */
export function formatMonth(date: Date | string): string {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  return format(dateObj, 'MMMM yyyy');
}

/**
 * Calculate days since a date
 */
export function daysSince(date: Date | string): number {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  return differenceInDays(new Date(), dateObj);
}

/**
 * Calculate months since a date
 */
export function monthsSince(date: Date | string): number {
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  return differenceInMonths(new Date(), dateObj);
}

/**
 * Format duration in minutes to readable string
 */
export function formatDuration(minutes: number): string {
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
export function getDayName(dayOfWeek: number): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[dayOfWeek] || 'Unknown';
}

/**
 * Get time period name from hour (0-23)
 */
export function getTimePeriod(hour: number): string {
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 22) return 'evening';
  return 'night';
}

/**
 * Format hour range for display
 */
export function formatHourRange(startHour: number, endHour: number): string {
  const formatHour = (h: number) => {
    if (h === 0) return '12am';
    if (h === 12) return '12pm';
    if (h < 12) return `${h}am`;
    return `${h - 12}pm`;
  };
  return `${formatHour(startHour)} - ${formatHour(endHour)}`;
}

/**
 * Calculate percentage
 */
export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((value / total) * 100);
}

/**
 * Round to decimal places
 */
export function roundToDecimal(value: number, decimals: number = 1): number {
  return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

/**
 * Get grade letter from numeric grade (0-100)
 */
export function getLetterGrade(grade: number): string {
  if (grade >= 97) return 'A+';
  if (grade >= 93) return 'A';
  if (grade >= 90) return 'A-';
  if (grade >= 87) return 'B+';
  if (grade >= 83) return 'B';
  if (grade >= 80) return 'B-';
  if (grade >= 77) return 'C+';
  if (grade >= 73) return 'C';
  if (grade >= 70) return 'C-';
  if (grade >= 67) return 'D+';
  if (grade >= 63) return 'D';
  if (grade >= 60) return 'D-';
  return 'F';
}

/**
 * Get top percentage group label
 */
export function getTopPercentageGroup(percentile: number): string {
  if (percentile <= 1) return 'Top 1%';
  if (percentile <= 5) return 'Top 5%';
  if (percentile <= 10) return 'Top 10%';
  if (percentile <= 25) return 'Top 25%';
  if (percentile <= 50) return 'Top 50%';
  return 'Active User';
}

/**
 * Convert minutes to hours
 */
export function minutesToHours(minutes: number): number {
  return roundToDecimal(minutes / 60, 1);
}

/**
 * Get ordinal suffix for numbers (1st, 2nd, 3rd, etc.)
 */
export function getOrdinalSuffix(num: number): string {
  const j = num % 10;
  const k = num % 100;
  if (j === 1 && k !== 11) return `${num}st`;
  if (j === 2 && k !== 12) return `${num}nd`;
  if (j === 3 && k !== 13) return `${num}rd`;
  return `${num}th`;
}

/**
 * Safely divide with fallback
 */
export function safeDivide(numerator: number, denominator: number, fallback: number = 0): number {
  if (denominator === 0) return fallback;
  return numerator / denominator;
}

/**
 * Calculate average
 */
export function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, val) => acc + val, 0);
  return roundToDecimal(sum / values.length, 1);
}

/**
 * Find most frequent item in array
 */
export function findMostFrequent<T>(items: T[]): T | null {
  if (items.length === 0) return null;

  const frequency = new Map<T, number>();
  items.forEach((item) => {
    frequency.set(item, (frequency.get(item) || 0) + 1);
  });

  let maxCount = 0;
  let mostFrequent: T | null = null;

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
export function groupAndCount<T>(
  items: T[],
  keyFn: (item: T) => string
): Record<string, number> {
  const grouped: Record<string, number> = {};

  items.forEach((item) => {
    const key = keyFn(item);
    grouped[key] = (grouped[key] || 0) + 1;
  });

  return grouped;
}

/**
 * Sort object entries by value (descending)
 */
export function sortByValueDesc<K extends string>(
  obj: Record<K, number>
): Array<[K, number]> {
  return Object.entries(obj).sort(([, a], [, b]) => (b as number) - (a as number)) as Array<
    [K, number]
  >;
}

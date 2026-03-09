/**
 * Utility functions for handling company codes
 */

/**
 * Generate a unique 6-digit company code
 * Format: 6 random digits (000000 - 999999)
 */
export function generateCompanyCode(): string {
  // Generate 6 random digits
  const code = Math.floor(Math.random() * 1000000)
    .toString()
    .padStart(6, '0');
  
  return code;
}

/**
 * Validate if a string is a valid company code format
 */
export function isValidCompanyCode(code: string): boolean {
  if (!code || typeof code !== 'string') return false;
  return /^\d{6}$/.test(code.trim());
}

/**
 * Format company code for display (e.g., "123456" -> "123-456")
 */
export function formatCompanyCode(code: string): string {
  if (!isValidCompanyCode(code)) return code;
  const clean = code.trim();
  return `${clean.substring(0, 3)}-${clean.substring(3)}`;
}

/**
 * Parse company code from formatted string (e.g., "123-456" -> "123456")
 */
export function parseCompanyCode(formatted: string): string {
  return formatted.replace(/[^0-9]/g, '');
}

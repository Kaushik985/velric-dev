/**
 * Domain Verification Utilities
 *
 * These functions verify that a recruiter's work email domain matches
 * their company website domain, helping validate recruiter legitimacy.
 */

export interface DomainVerificationResult {
  verified: boolean;
  status: 'verified' | 'failed' | 'override';
  emailDomain: string;
  websiteDomain: string;
  reason?: string;
}

/**
 * Extract domain from email addres
 * @param email - Email address (e.g., "john@google.com")
 * @returns Domain part (e.g., "google.com")
 */
export function extractEmailDomain(email: string): string {
  if (!email || !email.includes('@')) {
    throw new Error('Invalid email format');
  }
  const parts = email.split('@');
  return parts[1].toLowerCase().trim();
}

/**
 * Extract domain from URL
 * @param url - Website URL (e.g., "https://www.google.com/about")
 * @returns Hostname (e.g., "www.google.com")
 */
export function extractUrlDomain(url: string): string {
  try {
    // Ensure URL has protocol
    let fullUrl = url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      fullUrl = 'https://' + url;
    }

    const urlObj = new URL(fullUrl);
    return urlObj.hostname.toLowerCase().trim();
  } catch (error) {
    throw new Error('Invalid URL format');
  }
}

/**
 * Normalize domain by removing www prefix
 * @param domain - Domain to normalize (e.g., "www.google.com")
 * @returns Normalized domain (e.g., "google.com")
 */
export function normalizeDomain(domain: string): string {
  let normalized = domain.toLowerCase().trim();
  if (normalized.startsWith('www.')) {
    normalized = normalized.slice(4);
  }
  return normalized;
}

/**
 * Get root domain by removing subdomains
 * Handles edge cases like .co.uk domains
 * @param domain - Full domain (e.g., "careers.google.com")
 * @returns Root domain (e.g., "google.com")
 */
export function getRootDomain(domain: string): string {
  const parts = domain.split('.');

  // Handle edge cases for country code TLDs
  // e.g., "example.co.uk" → should keep "example.co.uk"
  const countryCodeTLDs = ['co.uk', 'co.jp', 'com.au', 'co.za', 'co.nz', 'com.br'];

  // Check if domain ends with a known country code TLD
  const lastTwoParts = parts.slice(-2).join('.');
  if (countryCodeTLDs.includes(lastTwoParts) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }

  // Standard case: just get last two parts
  if (parts.length <= 2) {
    return domain;
  }

  return parts.slice(-2).join('.');
}

/**
 * Main domain verification function
 * Compares work email domain with company website domain
 *
 * @param workEmail - Recruiter's work email
 * @param companyWebsite - Company website URL
 * @returns Verification result with status and details
 */
export function verifyEmailDomain(
  workEmail: string,
  companyWebsite: string
): DomainVerificationResult {
  try {
    // Extract domains
    const emailDomain = extractEmailDomain(workEmail);
    const websiteDomain = extractUrlDomain(companyWebsite);

    // Normalize both domains
    const normalizedEmail = normalizeDomain(emailDomain);
    const normalizedWebsite = normalizeDomain(websiteDomain);

    // Get root domains
    const emailRoot = getRootDomain(normalizedEmail);
    const websiteRoot = getRootDomain(normalizedWebsite);

    // Compare root domains
    if (emailRoot === websiteRoot) {
      return {
        verified: true,
        status: 'verified',
        emailDomain,
        websiteDomain
      };
    }

    // Domains don't match
    return {
      verified: false,
      status: 'failed',
      emailDomain,
      websiteDomain,
      reason: `Email domain (${emailRoot}) doesn't match website domain (${websiteRoot})`
    };
  } catch (error) {
    return {
      verified: false,
      status: 'failed',
      emailDomain: '',
      websiteDomain: '',
      reason: error instanceof Error ? error.message : 'Unknown error during verification'
    };
  }
}

/**
 * Check if an email domain is likely a personal/free email provider
 * These should generally fail verification as they're not corporate emails
 */
export function isPersonalEmailDomain(email: string): boolean {
  const personalDomains = [
    'gmail.com',
    'yahoo.com',
    'hotmail.com',
    'outlook.com',
    'aol.com',
    'icloud.com',
    'protonmail.com',
    'mail.com',
    'yandex.com',
    'zoho.com'
  ];

  try {
    const domain = extractEmailDomain(email);
    const normalizedDomain = normalizeDomain(domain);
    return personalDomains.includes(normalizedDomain);
  } catch {
    return false;
  }
}

/**
 * Validate that an email is in valid format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$/;
  return emailRegex.test(email);
}

/**
 * Validate that a URL is in valid format
 */
export function isValidUrl(url: string): boolean {
  try {
    // Try to parse with and without protocol
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

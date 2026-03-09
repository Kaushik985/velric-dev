/**
 * Constants for Recruiter Survey
 *
 * Dropdown options and enums used throughout the recruiter survey flow
 */

export const COMPANY_SIZES = [
  { value: '1-10', label: '1-10 employees' },
  { value: '11-50', label: '11-50 employees' },
  { value: '51-200', label: '51-200 employees' },
  { value: '201-500', label: '201-500 employees' },
  { value: '501-1000', label: '501-1,000 employees' },
  { value: '1001-5000', label: '1,001-5,000 employees' },
  { value: '5000+', label: '5,000+ employees' }
] as const;

export const YEARS_OF_EXPERIENCE = [
  { value: '0-2', label: '0-2 years' },
  { value: '3-5', label: '3-5 years' },
  { value: '6-10', label: '6-10 years' },
  { value: '11-15', label: '11-15 years' },
  { value: '16-20', label: '16-20 years' },
  { value: '20+', label: '20+ years' }
] as const;

// Reuse industries from user survey if they exist, or define here
export const INDUSTRIES = [
  { value: 'Technology', label: 'Technology' },
  { value: 'Finance', label: 'Finance & Banking' },
  { value: 'Healthcare', label: 'Healthcare' },
  { value: 'Education', label: 'Education' },
  { value: 'Retail', label: 'Retail & E-commerce' },
  { value: 'Manufacturing', label: 'Manufacturing' },
  { value: 'Consulting', label: 'Consulting' },
  { value: 'Marketing', label: 'Marketing & Advertising' },
  { value: 'Real Estate', label: 'Real Estate' },
  { value: 'Legal', label: 'Legal Services' },
  { value: 'Hospitality', label: 'Hospitality & Tourism' },
  { value: 'Energy', label: 'Energy & Utilities' },
  { value: 'Transportation', label: 'Transportation & Logistics' },
  { value: 'Media', label: 'Media & Entertainment' },
  { value: 'Telecommunications', label: 'Telecommunications' },
  { value: 'Nonprofit', label: 'Nonprofit' },
  { value: 'Government', label: 'Government & Public Sector' },
  { value: 'Other', label: 'Other' }
] as const;

export const DOMAIN_VERIFICATION_STATUSES = {
  PENDING: 'pending',
  VERIFIED: 'verified',
  FAILED: 'failed',
  OVERRIDE: 'override'
} as const;

export type CompanySizeValue = typeof COMPANY_SIZES[number]['value'];
export type YearsOfExperienceValue = typeof YEARS_OF_EXPERIENCE[number]['value'];
export type IndustryValue = typeof INDUSTRIES[number]['value'];
export type DomainVerificationStatus = typeof DOMAIN_VERIFICATION_STATUSES[keyof typeof DOMAIN_VERIFICATION_STATUSES];

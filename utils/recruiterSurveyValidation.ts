/**
 * Recruiter Survey Validation Rules
 *
 * Client-side and server-side validation functions for recruiter survey fields
 */

import { isValidEmail, isValidUrl, isPersonalEmailDomain } from './domainVerification';

// Constants for validation
export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1001-5000', '5000+'] as const;
export const YEARS_OF_EXPERIENCE = ['0-2', '3-5', '6-10', '11-15', '16-20', '20+'] as const;

export type CompanySize = typeof COMPANY_SIZES[number];
export type YearsOfExperience = typeof YEARS_OF_EXPERIENCE[number];

/**
 * Validate work email
 */
export function validateWorkEmail(email: string): string | null {
  if (!email || email.trim().length === 0) {
    return 'Work email is required';
  }

  const trimmedEmail = email.trim();

  if (!isValidEmail(trimmedEmail)) {
    return 'Please enter a valid email address';
  }

  if (isPersonalEmailDomain(trimmedEmail)) {
    return 'Please use your work email address, not a personal email';
  }

  if (trimmedEmail.length > 255) {
    return 'Email address is too long';
  }

  return null;
}

/**
 * Validate verification code (6 digits)
 */
export function validateVerificationCode(code: string): string | null {
  if (!code || code.trim().length === 0) {
    return 'Verification code is required';
  }

  const trimmedCode = code.trim();

  if (!/^\d{6}$/.test(trimmedCode)) {
    return 'Verification code must be 6 digits';
  }

  return null;
}

/**
 * Validate full name
 */
export function validateFullName(name: string): string | null {
  if (!name || name.trim().length === 0) {
    return 'Full name is required';
  }

  const trimmedName = name.trim();

  if (trimmedName.length < 2) {
    return 'Name must be at least 2 characters';
  }

  if (trimmedName.length > 100) {
    return 'Name is too long (max 100 characters)';
  }

  // Allow letters, spaces, hyphens, apostrophes
  if (!/^[a-zA-Z\s\-']+$/.test(trimmedName)) {
    return 'Name can only contain letters, spaces, hyphens, and apostrophes';
  }

  return null;
}

/**
 * Validate phone number (optional, international format)
 */
export function validatePhone(phone: string): string | null {
  if (!phone || phone.trim().length === 0) {
    return null; // Optional field
  }

  const trimmedPhone = phone.trim();

  // International phone number regex (flexible)
  // Allows: +1234567890, +1-234-567-8900, +1 (234) 567-8900, etc.
  const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;

  if (!phoneRegex.test(trimmedPhone)) {
    return 'Please enter a valid phone number';
  }

  if (trimmedPhone.length > 20) {
    return 'Phone number is too long';
  }

  return null;
}

/**
 * Validate company name
 */
export function validateCompanyName(name: string): string | null {
  if (!name || name.trim().length === 0) {
    return 'Company name is required';
  }

  const trimmedName = name.trim();

  if (trimmedName.length < 2) {
    return 'Company name must be at least 2 characters';
  }

  if (trimmedName.length > 200) {
    return 'Company name is too long (max 200 characters)';
  }

  return null;
}

/**
 * Validate company website
 */
export function validateCompanyWebsite(url: string): string | null {
  if (!url || url.trim().length === 0) {
    return 'Company website is required';
  }

  const trimmedUrl = url.trim();

  if (!isValidUrl(trimmedUrl)) {
    return 'Please enter a valid website URL';
  }

  // Ensure it has a proper protocol
  if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
    return 'Website URL must start with http:// or https://';
  }

  return null;
}

/**
 * Validate company size
 */
export function validateCompanySize(size: string): string | null {
  if (!size || size.trim().length === 0) {
    return 'Company size is required';
  }

  if (!COMPANY_SIZES.includes(size as CompanySize)) {
    return 'Please select a valid company size';
  }

  return null;
}

/**
 * Validate industry
 */
export function validateIndustry(industry: string): string | null {
  if (!industry || industry.trim().length === 0) {
    return 'Industry is required';
  }

  const trimmedIndustry = industry.trim();

  if (trimmedIndustry.length < 2) {
    return 'Industry must be at least 2 characters';
  }

  if (trimmedIndustry.length > 100) {
    return 'Industry is too long (max 100 characters)';
  }

  return null;
}

/**
 * Validate company location
 */
export function validateCompanyLocation(location: string): string | null {
  if (!location || location.trim().length === 0) {
    return 'Company location is required';
  }

  const trimmedLocation = location.trim();

  if (trimmedLocation.length < 2) {
    return 'Location must be at least 2 characters';
  }

  if (trimmedLocation.length > 200) {
    return 'Location is too long (max 200 characters)';
  }

  // Expect format like "City, State, Country" or "City, Country"
  if (!trimmedLocation.includes(',')) {
    return 'Please use format: City, State, Country';
  }

  return null;
}

/**
 * Validate LinkedIn URL (company or profile)
 */
export function validateLinkedInUrl(url: string, required: boolean = false): string | null {
  if (!url || url.trim().length === 0) {
    return required ? 'LinkedIn URL is required' : null;
  }

  let trimmedUrl = url.trim();

  // Auto-prepend https:// if URL starts with www.
  if (trimmedUrl.startsWith('www.')) {
    trimmedUrl = 'https://' + trimmedUrl;
  }

  // LinkedIn URLs must match pattern: http(s)://linkedin.com/in/... or http(s)://linkedin.com/company/...
  // Allow both http:// and https:// protocols
  const linkedInRegex = /^https?:\/\/(www\.)?linkedin\.com\/(in|company)\/.+/i;

  if (!linkedInRegex.test(trimmedUrl)) {
    return 'Please enter a valid LinkedIn URL (e.g., https://linkedin.com/in/yourname or https://linkedin.com/company/companyname)';
  }

  return null;
}

/**
 * Validate job title
 */
export function validateJobTitle(title: string): string | null {
  if (!title || title.trim().length === 0) {
    return 'Job title is required';
  }

  const trimmedTitle = title.trim();

  if (trimmedTitle.length < 2) {
    return 'Job title must be at least 2 characters';
  }

  if (trimmedTitle.length > 100) {
    return 'Job title is too long (max 100 characters)';
  }

  return null;
}

/**
 * Validate years of experience
 */
export function validateYearsOfExperience(years: string): string | null {
  if (!years || years.trim().length === 0) {
    return 'Years of experience is required';
  }

  if (!YEARS_OF_EXPERIENCE.includes(years as YearsOfExperience)) {
    return 'Please select a valid experience range';
  }

  return null;
}

/**
 * Validate authorization declaration checkbox
 */
export function validateAuthorizationDeclaration(checked: boolean): string | null {
  if (!checked) {
    return 'You must confirm that you are authorized to recruit for this company';
  }

  return null;
}

/**
 * Validate all survey fields at once (for final submission)
 */
export interface SurveyData {
  workEmail: string;
  workEmailVerified: boolean;
  fullName: string;
  phone?: string;
  companyName: string;
  companyWebsite: string;
  companySize: string;
  industry: string;
  companyLocation: string;
  companyLinkedinUrl?: string;
  jobTitle: string;
  linkedinProfileUrl: string;
  yearsOfExperience: string;
  authorizationDeclaration: boolean;
}

export interface ValidationErrors {
  [key: string]: string;
}

export function validateSurveyData(data: SurveyData): ValidationErrors {
  const errors: ValidationErrors = {};

  // Step 1: Email verification
  const emailError = validateWorkEmail(data.workEmail);
  if (emailError) errors.workEmail = emailError;

  if (!data.workEmailVerified) {
    errors.workEmailVerified = 'Work email must be verified';
  }

  // Step 2: Basic Identity
  const nameError = validateFullName(data.fullName);
  if (nameError) errors.fullName = nameError;

  if (data.phone) {
    const phoneError = validatePhone(data.phone);
    if (phoneError) errors.phone = phoneError;
  }

  // Step 3: Company Information
  const companyNameError = validateCompanyName(data.companyName);
  if (companyNameError) errors.companyName = companyNameError;

  const websiteError = validateCompanyWebsite(data.companyWebsite);
  if (websiteError) errors.companyWebsite = websiteError;

  const sizeError = validateCompanySize(data.companySize);
  if (sizeError) errors.companySize = sizeError;

  const industryError = validateIndustry(data.industry);
  if (industryError) errors.industry = industryError;

  const locationError = validateCompanyLocation(data.companyLocation);
  if (locationError) errors.companyLocation = locationError;

  if (data.companyLinkedinUrl) {
    const companyLinkedInError = validateLinkedInUrl(data.companyLinkedinUrl, false);
    if (companyLinkedInError) errors.companyLinkedinUrl = companyLinkedInError;
  }

  // Step 5: Credibility
  const titleError = validateJobTitle(data.jobTitle);
  if (titleError) errors.jobTitle = titleError;

  const linkedInError = validateLinkedInUrl(data.linkedinProfileUrl, true);
  if (linkedInError) errors.linkedinProfileUrl = linkedInError;

  const experienceError = validateYearsOfExperience(data.yearsOfExperience);
  if (experienceError) errors.yearsOfExperience = experienceError;

  const authError = validateAuthorizationDeclaration(data.authorizationDeclaration);
  if (authError) errors.authorizationDeclaration = authError;

  return errors;
}

/**
 * Check if there are any validation errors
 */
export function hasValidationErrors(errors: ValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

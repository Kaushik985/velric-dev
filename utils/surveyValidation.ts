// Custom Error Classes
import { EDUCATION_LEVELS, INDUSTRIES, VALID_STRENGTHS, STRENGTH_AREAS_BY_TYPE } from '@/data/surveyConstants';

export class AppError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

export class AuthError extends AppError {
  constructor(message: string) {
    super(message, 'AUTH_ERROR');
    this.name = 'AuthError';
  }
}

export class HttpError extends AppError {
  constructor(message: string, public status: number, public data?: any) {
    super(message, 'HTTP_ERROR');
    this.name = 'HttpError';
  }
}

export class TimeoutError extends AppError {
  constructor(message: string) {
    super(message, 'TIMEOUT_ERROR');
    this.name = 'TimeoutError';
  }
}

export class ServerError extends AppError {
  constructor(message: string) {
    super(message, 'SERVER_ERROR');
    this.name = 'ServerError';
  }
}

// Field Validation Functions
// Note: EDUCATION_LEVELS, INDUSTRIES, and VALID_STRENGTHS are imported at the top
export const validateFullName = (value: string): string | null => {
  if (!value) return 'Name is required';
  if (typeof value !== 'string') return 'Invalid input';
  
  const trimmed = value.trim();
  if (trimmed.length < 2) return 'Name must be at least 2 characters';
  if (trimmed.length > 50) return 'Name must be under 50 characters';
  if (!/^[a-zA-Z\s'-]+$/.test(trimmed)) return 'Name contains invalid characters';
  
  return null;
};

export const validateEducationLevel = (value: string): string | null => {
  if (!value) return 'Education level is required';
  if (!EDUCATION_LEVELS.includes(value)) return 'Invalid education level';
  
  return null;
};

export const validateIndustry = (value: string): string | null => {
  if (!value) return 'Industry is required';
  if (!INDUSTRIES.includes(value)) return 'Invalid industry';
  
  return null;
};

export const validateMissionFocus = (value: string[], industry: string, type?: string): string | null => {
  if (!Array.isArray(value)) return 'Invalid selection';
  if (value.length === 0) return 'Please select at least 1 option';

  // Validate options based on industry and type
  const industryOptions = getIndustryOptions(industry, type);
  const invalidOptions = value.filter(option => !industryOptions.includes(option));

  if (invalidOptions.length > 0) {
    return 'Invalid options selected';
  }

  return null;
};

export const validateStrengthAreas = (
  value: string[],
  industry?: string,
  type?: string
): string | null => {
  if (!Array.isArray(value)) return 'Invalid selection';
  if (value.length < 3) return 'Please select at least 3 strengths';
  if (value.length > 9) return 'Please select no more than 9 strengths';

  // Use industry/type-specific strengths if available, otherwise fall back to VALID_STRENGTHS
  const strengthOptions = STRENGTH_AREAS_BY_TYPE[industry || 'Technology']?.[(type as 'technical' | 'non-technical') || 'technical'];
  const validNames = strengthOptions
    ? strengthOptions.map((s) => s.name)
    : VALID_STRENGTHS;

  const invalidStrengths = value.filter((strength) => !validNames.includes(strength));
  if (invalidStrengths.length > 0) {
    return 'Invalid strengths selected';
  }

  return null;
};

export const validateLearningPreference = (value: string): string | null => {
  const validPreferences = ['trial-error', 'reading', 'both'];
  
  if (!value) return 'Please select a learning preference';
  if (!validPreferences.includes(value)) return 'Invalid learning preference';
  
  return null;
};

export const validatePortfolioUrl = (value: string): string | null => {
  if (!value) return null; // Optional field
  
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) {
      return 'URL must use HTTP or HTTPS';
    }
    return null;
  } catch {
    return 'Please enter a valid URL';
  }
};

export const validatePortfolioFile = (file: File | null): string | null => {
  if (!file) return null; // Optional field
  
  const maxSize = 10 * 1024 * 1024; // 10MB
  const allowedTypes = [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  const allowedExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.doc', '.docx'];
  
  if (file.size > maxSize) {
    return `File too large. Maximum size is 10MB, but you uploaded ${(file.size / 1024 / 1024).toFixed(2)}MB`;
  }
  
  if (!allowedTypes.includes(file.type)) {
    return `File type not allowed. Supported types: ${allowedExtensions.join(', ')}`;
  }
  
  const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
  if (!allowedExtensions.includes(extension)) {
    return `File extension not allowed: ${extension}`;
  }
  
  return null;
};

// Input Sanitization
export const sanitizeInput = (value: string): string => {
  if (typeof value !== 'string') return '';
  
  return value
    .trim()
    .slice(0, 50)
    .replace(/[<>]/g, ''); // Basic XSS prevention
};

export const sanitizeName = (value: string): string => {
  if (typeof value !== 'string') return '';
  
  return value
    .slice(0, 50)
    .replace(/[^a-zA-Z\s'-]/g, '');
};

// Step Validation
export interface ValidationResult {
  isValid: boolean;
  errors: { [key: string]: string };
}

export const validateStep = (step: number, formData: any): ValidationResult => {
  const errors: { [key: string]: string } = {};
  
  switch (step) {
    case 1: // Basic Info
      const nameError = validateFullName(formData.fullName?.value || '');
      if (nameError) errors.fullName = nameError;

      const educationError = validateEducationLevel(formData.educationLevel?.value || '');
      if (educationError) errors.educationLevel = educationError;

      const industryError = validateIndustry(formData.industry?.value || '');
      if (industryError) errors.industry = industryError;
      break;
      
    case 2: // Logistics & Work Eligibility
      const lp = formData.logisticsPreferences;
      if (!lp?.currentCountry?.value?.trim()) {
        errors.logisticsPreferences = 'Please select your country';
      } else if (!lp?.currentState?.value?.trim()) {
        errors.logisticsPreferences = 'Please select your state/province';
      } else if (!lp?.currentCity?.value?.trim()) {
        errors.logisticsPreferences = 'Please select your city';
      } else if (!lp?.legalAuthorizedWork?.value) {
        errors.logisticsPreferences = 'Please answer if you are legally authorized to work in your country';
      } else if (!lp?.requiresSponsorship?.value) {
        errors.logisticsPreferences = 'Please answer the sponsorship question';
      } else if (!lp?.relocationOpenness?.value) {
        errors.logisticsPreferences = 'Please select your relocation preference';
      } else if (!lp?.workPreference?.value) {
        errors.logisticsPreferences = 'Please select your work type preference';
      }
      break;

    case 3: // Type Selection (Technical or Non-Technical)
      if (!formData.type?.value) {
        errors.type = 'Please select a type';
      }
      break;
      
    case 4: // Mission Questions
      const missionError = validateMissionFocus(
        formData.missionFocus?.value || [],
        formData.industry?.value || '',
        formData.type?.value || ''
      );
      if (missionError) errors.missionFocus = missionError;
      break;

    case 5: // Sub-Areas
      if (!formData.subAreas?.value || formData.subAreas.value.length === 0) {
        errors.subAreas = 'Please select at least one sub-area';
      }
      break;

    case 6: // Programming Languages (for technical users only)
      // Only validate if user is technical
      if (formData.type?.value === 'technical') {
        if (!formData.programmingLanguages?.value || formData.programmingLanguages.value.length === 0) {
          errors.programmingLanguages = 'Please select at least one programming language';
        }
      }
      break;

    case 7: // Candidate Level
      if (!formData.level?.value) {
        errors.level = 'Please select your level';
      }
      break;

    case 8: // Portfolio (Required - Resume Upload)
      const hasFile = formData.portfolio?.uploadedUrl || formData.portfolio?.uploadStatus === 'success';
      const hasUrl = formData.portfolio?.url;

      if (!hasFile && !hasUrl) {
        errors.portfolio = 'Please upload your resume or provide a portfolio URL';
      }

      if (formData.portfolio?.url) {
        const urlError = validatePortfolioUrl(formData.portfolio.url);
        if (urlError) errors.portfolioUrl = urlError;
      }

      if (formData.portfolio?.file) {
        const fileError = validatePortfolioFile(formData.portfolio.file);
        if (fileError) errors.portfolioFile = fileError;
      }
      break;

    case 9: // Experience Summary
      if (!formData.experienceSummary?.value?.trim()) {
        errors.experienceSummary = 'Experience summary is required';
      }
      break;

    case 10: // Completion/Review
      break;

    default:
      break;
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

// Helper function to get industry-specific options based on type
import { MISSION_FOCUS_OPTIONS } from '@/data/surveyConstants';

export const getIndustryOptions = (industry: string, type?: string): string[] => {
  const industryOptions = MISSION_FOCUS_OPTIONS[industry];

  if (!industryOptions) {
    return [];
  }

  // If type is specified, return type-specific options
  if (type === 'technical') {
    return industryOptions.technical || [];
  } else if (type === 'non-technical') {
    return industryOptions['non-technical'] || [];
  }

  // Fallback: return all options (for backward compatibility)
  return [...(industryOptions.technical || []), ...(industryOptions['non-technical'] || [])];
};

/**
 * Get the industry that contains a specific skill
 * @param skill - The skill to find the industry for
 * @returns The industry name, or null if skill not found
 */
export const getIndustryForSkill = (skill: string): string | null => {
  const industryOptionsMap: { [key: string]: string[] } = {
    'Technology': [
      'Web Development (Frontend / Backend)',
      'Mobile App Development',
      'Artificial Intelligence & Machine Learning',
      'Data Science & Analytics',
      'Cloud Computing & DevOps',
      'Cybersecurity',
      'Software Architecture & System Design',
      'Blockchain & Web3',
      'Internet of Things (IoT)'
    ],
    'Finance': [
      'Financial Analysis & Modeling',
      'Investment Banking',
      'Corporate Finance',
      'Risk Management',
      'Accounting & Auditing',
      'Private Equity',
      'Wealth Management',
      'Compliance & Regulatory Affairs',
      'Consulting'
    ],
    'Marketing': [
      'Digital Marketing',
      'Content Marketing & Copywriting',
      'Social Media Marketing',
      'Growth Marketing',
      'Brand Management',
      'SEO & SEM',
      'Performance Marketing (Ads & Funnels)',
      'Market Research & Consumer Insights',
      'Influencer & Community Marketing'
    ],
    'Product Management': [
      'Product Strategy & Vision',
      'User Research & Customer Discovery',
      'Roadmapping & Prioritization',
      'Agile & Scrum Methodologies',
      'UX/UI Collaboration',
      'Product Analytics',
      'Go-To-Market Strategy',
      'Stakeholder Management',
      'Product Growth & Scaling'
    ],
    'Education': [
      'Teaching & Instructional Design',
      'Curriculum Development',
      'Educational Technology (EdTech)',
      'Assessment & Evaluation',
      'Student Engagement Strategies',
      'Online & Blended Learning',
      'Academic Research',
      'Training & Corporate Learning',
      'Mentoring & Coaching'
    ],
    'Healthcare': [
      'Healthcare Operations',
      'Health Data & Analytics',
      'Medical Research (Non-clinical)',
      'Healthcare Compliance & Policy',
      'HealthTech Product & Implementation',
      'Medical Sales & Partnerships'
    ]
  };
  
  for (const [industry, skills] of Object.entries(industryOptionsMap)) {
    if (skills.includes(skill)) {
      return industry;
    }
  }
  
  return null;
};

/*
// Generate CSRF token for OAuth
export const generateRandomToken = (): string => {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
};
*/

export const generateRandomToken = (): string => {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const array = new Uint8Array(32);
    window.crypto.getRandomValues(array);
    return Array.from(array, b => b.toString(16).padStart(2, "0")).join("");
  } else {
    // Fallback for SSR (Node)
    const nodeCrypto = require("crypto");
    return nodeCrypto.randomBytes(32).toString("hex");
  }
};

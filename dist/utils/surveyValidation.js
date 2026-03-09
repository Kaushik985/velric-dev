"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateRandomToken = exports.getIndustryForSkill = exports.getIndustryOptions = exports.validateStep = exports.sanitizeName = exports.sanitizeInput = exports.validatePortfolioFile = exports.validatePortfolioUrl = exports.validateLearningPreference = exports.validateStrengthAreas = exports.validateMissionFocus = exports.validateIndustry = exports.validateEducationLevel = exports.validateFullName = exports.ServerError = exports.TimeoutError = exports.HttpError = exports.AuthError = exports.ValidationError = exports.AppError = void 0;
// Custom Error Classes
const surveyConstants_1 = require("@/data/surveyConstants");
class AppError extends Error {
    constructor(message, code) {
        super(message);
        this.code = code;
        this.name = 'AppError';
    }
}
exports.AppError = AppError;
class ValidationError extends AppError {
    constructor(message) {
        super(message, 'VALIDATION_ERROR');
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
class AuthError extends AppError {
    constructor(message) {
        super(message, 'AUTH_ERROR');
        this.name = 'AuthError';
    }
}
exports.AuthError = AuthError;
class HttpError extends AppError {
    constructor(message, status, data) {
        super(message, 'HTTP_ERROR');
        this.status = status;
        this.data = data;
        this.name = 'HttpError';
    }
}
exports.HttpError = HttpError;
class TimeoutError extends AppError {
    constructor(message) {
        super(message, 'TIMEOUT_ERROR');
        this.name = 'TimeoutError';
    }
}
exports.TimeoutError = TimeoutError;
class ServerError extends AppError {
    constructor(message) {
        super(message, 'SERVER_ERROR');
        this.name = 'ServerError';
    }
}
exports.ServerError = ServerError;
// Field Validation Functions
// Note: EDUCATION_LEVELS, INDUSTRIES, and VALID_STRENGTHS are imported at the top
const validateFullName = (value) => {
    if (!value)
        return 'Name is required';
    if (typeof value !== 'string')
        return 'Invalid input';
    const trimmed = value.trim();
    if (trimmed.length < 2)
        return 'Name must be at least 2 characters';
    if (trimmed.length > 50)
        return 'Name must be under 50 characters';
    if (!/^[a-zA-Z\s'-]+$/.test(trimmed))
        return 'Name contains invalid characters';
    return null;
};
exports.validateFullName = validateFullName;
const validateEducationLevel = (value) => {
    if (!value)
        return 'Education level is required';
    if (!surveyConstants_1.EDUCATION_LEVELS.includes(value))
        return 'Invalid education level';
    return null;
};
exports.validateEducationLevel = validateEducationLevel;
const validateIndustry = (value) => {
    if (!value)
        return 'Industry is required';
    if (!surveyConstants_1.INDUSTRIES.includes(value))
        return 'Invalid industry';
    return null;
};
exports.validateIndustry = validateIndustry;
const validateMissionFocus = (value, industry) => {
    if (!Array.isArray(value))
        return 'Invalid selection';
    if (value.length === 0)
        return 'Please select at least 1 option';
    // Validate options based on industry
    const industryOptions = (0, exports.getIndustryOptions)(industry);
    const invalidOptions = value.filter(option => !industryOptions.includes(option));
    if (invalidOptions.length > 0) {
        return 'Invalid options selected';
    }
    return null;
};
exports.validateMissionFocus = validateMissionFocus;
const validateStrengthAreas = (value) => {
    if (!Array.isArray(value))
        return 'Invalid selection';
    if (value.length < 3)
        return 'Please select at least 3 strengths';
    if (value.length > 9)
        return 'Please select no more than 9 strengths';
    const invalidStrengths = value.filter(strength => !surveyConstants_1.VALID_STRENGTHS.includes(strength));
    if (invalidStrengths.length > 0) {
        return 'Invalid strengths selected';
    }
    return null;
};
exports.validateStrengthAreas = validateStrengthAreas;
const validateLearningPreference = (value) => {
    const validPreferences = ['trial-error', 'reading', 'both'];
    if (!value)
        return 'Please select a learning preference';
    if (!validPreferences.includes(value))
        return 'Invalid learning preference';
    return null;
};
exports.validateLearningPreference = validateLearningPreference;
const validatePortfolioUrl = (value) => {
    if (!value)
        return null; // Optional field
    try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol)) {
            return 'URL must use HTTP or HTTPS';
        }
        return null;
    }
    catch {
        return 'Please enter a valid URL';
    }
};
exports.validatePortfolioUrl = validatePortfolioUrl;
const validatePortfolioFile = (file) => {
    if (!file)
        return null; // Optional field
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
exports.validatePortfolioFile = validatePortfolioFile;
// Input Sanitization
const sanitizeInput = (value) => {
    if (typeof value !== 'string')
        return '';
    return value
        .trim()
        .slice(0, 50)
        .replace(/[<>]/g, ''); // Basic XSS prevention
};
exports.sanitizeInput = sanitizeInput;
const sanitizeName = (value) => {
    if (typeof value !== 'string')
        return '';
    return value
        .slice(0, 50)
        .replace(/[^a-zA-Z\s'-]/g, '');
};
exports.sanitizeName = sanitizeName;
const validateStep = (step, formData) => {
    const errors = {};
    switch (step) {
        case 1: // Basic Info
            const nameError = (0, exports.validateFullName)(formData.fullName?.value || '');
            if (nameError)
                errors.fullName = nameError;
            const educationError = (0, exports.validateEducationLevel)(formData.educationLevel?.value || '');
            if (educationError)
                errors.educationLevel = educationError;
            const industryError = (0, exports.validateIndustry)(formData.industry?.value || '');
            if (industryError)
                errors.industry = industryError;
            break;
        case 2: // Type Selection (Technical or Non-Technical)
            if (!formData.type?.value) {
                errors.type = 'Please select a type';
            }
            break;
        case 3: // Mission Questions
            const missionError = (0, exports.validateMissionFocus)(formData.missionFocus?.value || [], formData.industry?.value || '');
            if (missionError)
                errors.missionFocus = missionError;
            break;
        case 4: // Sub-Areas
            if (!formData.subAreas?.value || formData.subAreas.value.length === 0) {
                errors.subAreas = 'Please select at least one sub-area';
            }
            break;
        case 5: // Candidate Level
            if (!formData.level?.value) {
                errors.level = 'Please select your level';
            }
            break;
        case 6: // Strength Areas
            const strengthError = (0, exports.validateStrengthAreas)(formData.strengthAreas?.value || []);
            if (strengthError)
                errors.strengthAreas = strengthError;
            break;
        case 7: // Learning Preference
            const learningError = (0, exports.validateLearningPreference)(formData.learningPreference?.value || '');
            if (learningError)
                errors.learningPreference = learningError;
            break;
        case 8: // Portfolio (Required - Resume Upload)
            // Require either file upload or URL
            const hasFile = formData.portfolio?.uploadedUrl || formData.portfolio?.uploadStatus === 'success';
            const hasUrl = formData.portfolio?.url;
            if (!hasFile && !hasUrl) {
                errors.portfolio = 'Please upload your resume or provide a portfolio URL';
            }
            if (formData.portfolio?.url) {
                const urlError = (0, exports.validatePortfolioUrl)(formData.portfolio.url);
                if (urlError)
                    errors.portfolioUrl = urlError;
            }
            if (formData.portfolio?.file) {
                const fileError = (0, exports.validatePortfolioFile)(formData.portfolio.file);
                if (fileError)
                    errors.portfolioFile = fileError;
            }
            break;
        case 9: // Experience Summary
            if (!formData.experienceSummary?.value?.trim()) {
                errors.experienceSummary = 'Experience summary is required';
            }
            break;
        case 10: // Logistics & Interview Preferences (country, state, city required)
            const lp = formData.logisticsPreferences;
            if (!lp?.currentCountry?.value?.trim()) {
                errors.logisticsPreferences = 'Please select your country';
            }
            else if (!lp?.currentState?.value?.trim()) {
                errors.logisticsPreferences = 'Please select your state/province';
            }
            else if (!lp?.currentCity?.value?.trim()) {
                errors.logisticsPreferences = 'Please select your city';
            }
            break;
        case 11: // Completion/Review
            // No validation needed for completion step
            break;
        default:
            break;
    }
    return {
        isValid: Object.keys(errors).length === 0,
        errors
    };
};
exports.validateStep = validateStep;
// Helper function to get industry-specific options
const getIndustryOptions = (industry) => {
    const industryOptionsMap = {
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
        ]
    };
    return industryOptionsMap[industry] || [];
};
exports.getIndustryOptions = getIndustryOptions;
/**
 * Get the industry that contains a specific skill
 * @param skill - The skill to find the industry for
 * @returns The industry name, or null if skill not found
 */
const getIndustryForSkill = (skill) => {
    const industryOptionsMap = {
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
        ]
    };
    for (const [industry, skills] of Object.entries(industryOptionsMap)) {
        if (skills.includes(skill)) {
            return industry;
        }
    }
    return null;
};
exports.getIndustryForSkill = getIndustryForSkill;
/*
// Generate CSRF token for OAuth
export const generateRandomToken = (): string => {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
};
*/
const generateRandomToken = () => {
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
        const array = new Uint8Array(32);
        window.crypto.getRandomValues(array);
        return Array.from(array, b => b.toString(16).padStart(2, "0")).join("");
    }
    else {
        // Fallback for SSR (Node)
        const nodeCrypto = require("crypto");
        return nodeCrypto.randomBytes(32).toString("hex");
    }
};
exports.generateRandomToken = generateRandomToken;

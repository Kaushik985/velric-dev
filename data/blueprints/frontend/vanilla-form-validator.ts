import { Blueprint } from '@/types/blueprint';

export const vanillaFormValidator: Blueprint = {
  id: 'bp_form_validator_001',
  name: 'Vanilla JS Form Validator',
  slug: 'vanilla-form-validator',
  description: 'A collection of pure JavaScript validation functions for common form fields like email, password, and phone number with clear error messages.',

  category: 'frontend',
  subcategory: 'validation',
  language: 'javascript',
  framework: undefined,
  difficulty: 'beginner',

  code: `/**
 * Form validation utilities
 * Pure JavaScript validation functions with error messages
 */

/**
 * Validate email format
 * @param {string} email - The email to validate
 * @returns {Object} - { isValid: boolean, error: string | null }
 */
function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return { isValid: false, error: 'Email is required' };
  }

  const trimmedEmail = email.trim();

  if (trimmedEmail.length === 0) {
    return { isValid: false, error: 'Email is required' };
  }

  // Basic email regex pattern
  const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

  if (!emailRegex.test(trimmedEmail)) {
    return { isValid: false, error: 'Please enter a valid email address' };
  }

  return { isValid: true, error: null };
}

/**
 * Validate password strength
 * @param {string} password - The password to validate
 * @returns {Object} - { isValid: boolean, error: string | null, strength: string }
 */
function validatePassword(password) {
  if (!password || typeof password !== 'string') {
    return { isValid: false, error: 'Password is required', strength: 'none' };
  }

  if (password.length < 8) {
    return { isValid: false, error: 'Password must be at least 8 characters', strength: 'weak' };
  }

  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  const strengthScore = [hasUppercase, hasLowercase, hasNumber, hasSpecial].filter(Boolean).length;

  if (strengthScore < 2) {
    return {
      isValid: false,
      error: 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
      strength: 'weak'
    };
  }

  const strength = strengthScore === 4 ? 'strong' : strengthScore === 3 ? 'medium' : 'weak';

  return { isValid: true, error: null, strength };
}

/**
 * Validate phone number (US format)
 * @param {string} phone - The phone number to validate
 * @returns {Object} - { isValid: boolean, error: string | null, formatted: string | null }
 */
function validatePhone(phone) {
  if (!phone || typeof phone !== 'string') {
    return { isValid: false, error: 'Phone number is required', formatted: null };
  }

  // Remove all non-digit characters
  const digits = phone.replace(/\\D/g, '');

  if (digits.length === 0) {
    return { isValid: false, error: 'Phone number is required', formatted: null };
  }

  if (digits.length !== 10 && digits.length !== 11) {
    return { isValid: false, error: 'Phone number must be 10 digits', formatted: null };
  }

  // Handle 11 digits (with country code 1)
  const normalizedDigits = digits.length === 11 && digits[0] === '1'
    ? digits.slice(1)
    : digits;

  if (normalizedDigits.length !== 10) {
    return { isValid: false, error: 'Invalid phone number format', formatted: null };
  }

  // Format as (XXX) XXX-XXXX
  const formatted = \`(\${normalizedDigits.slice(0, 3)}) \${normalizedDigits.slice(3, 6)}-\${normalizedDigits.slice(6)}\`;

  return { isValid: true, error: null, formatted };
}

/**
 * Validate that two passwords match
 * @param {string} password - The original password
 * @param {string} confirmPassword - The confirmation password
 * @returns {Object} - { isValid: boolean, error: string | null }
 */
function validatePasswordMatch(password, confirmPassword) {
  if (!confirmPassword) {
    return { isValid: false, error: 'Please confirm your password' };
  }

  if (password !== confirmPassword) {
    return { isValid: false, error: 'Passwords do not match' };
  }

  return { isValid: true, error: null };
}

module.exports = {
  validateEmail,
  validatePassword,
  validatePhone,
  validatePasswordMatch
};`,

  codeFilename: 'formValidator.js',

  testCode: `const {
  validateEmail,
  validatePassword,
  validatePhone,
  validatePasswordMatch
} = require('./formValidator');

describe('Form Validator', () => {
  describe('validateEmail', () => {
    test('should accept valid email addresses', () => {
      expect(validateEmail('user@example.com').isValid).toBe(true);
      expect(validateEmail('test.user@domain.org').isValid).toBe(true);
      expect(validateEmail('user+tag@example.co.uk').isValid).toBe(true);
    });

    test('should reject invalid email addresses', () => {
      expect(validateEmail('invalid').isValid).toBe(false);
      expect(validateEmail('no-at-sign.com').isValid).toBe(false);
      expect(validateEmail('@nodomain.com').isValid).toBe(false);
      expect(validateEmail('spaces in@email.com').isValid).toBe(false);
    });

    test('should reject empty or missing email', () => {
      expect(validateEmail('').isValid).toBe(false);
      expect(validateEmail(null).isValid).toBe(false);
      expect(validateEmail(undefined).isValid).toBe(false);
      expect(validateEmail('   ').isValid).toBe(false);
    });
  });

  describe('validatePassword', () => {
    test('should accept strong passwords', () => {
      const result = validatePassword('SecurePass123!');
      expect(result.isValid).toBe(true);
      expect(result.strength).toBe('strong');
    });

    test('should accept medium passwords', () => {
      const result = validatePassword('SecurePass1');
      expect(result.isValid).toBe(true);
      expect(result.strength).toBe('medium');
    });

    test('should reject short passwords', () => {
      const result = validatePassword('Short1');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('8 characters');
    });

    test('should reject weak passwords', () => {
      const result = validatePassword('alllowercase');
      expect(result.isValid).toBe(false);
    });
  });

  describe('validatePhone', () => {
    test('should accept valid phone numbers', () => {
      expect(validatePhone('5551234567').isValid).toBe(true);
      expect(validatePhone('(555) 123-4567').isValid).toBe(true);
      expect(validatePhone('555-123-4567').isValid).toBe(true);
      expect(validatePhone('1-555-123-4567').isValid).toBe(true);
    });

    test('should format phone numbers correctly', () => {
      expect(validatePhone('5551234567').formatted).toBe('(555) 123-4567');
    });

    test('should reject invalid phone numbers', () => {
      expect(validatePhone('123').isValid).toBe(false);
      expect(validatePhone('abcdefghij').isValid).toBe(false);
      expect(validatePhone('').isValid).toBe(false);
    });
  });

  describe('validatePasswordMatch', () => {
    test('should accept matching passwords', () => {
      expect(validatePasswordMatch('password123', 'password123').isValid).toBe(true);
    });

    test('should reject non-matching passwords', () => {
      const result = validatePasswordMatch('password123', 'different');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Passwords do not match');
    });

    test('should reject empty confirmation', () => {
      expect(validatePasswordMatch('password123', '').isValid).toBe(false);
    });
  });
});`,

  testFilename: 'formValidator.test.js',
  testFramework: 'jest',
  expectedTestCount: 12,
  testDependencies: {}, // No additional dependencies needed

  targetFunctions: [
    {
      name: 'validateEmail',
      startLine: 10,
      endLine: 28,
      sabotageIdeas: [
        'Use wrong regex pattern (missing @ check)',
        'Return isValid: true instead of false for invalid emails',
        'Forget to trim the email before validation'
      ]
    },
    {
      name: 'validatePassword',
      startLine: 35,
      endLine: 62,
      sabotageIdeas: [
        'Use wrong length check (< 6 instead of < 8)',
        'Invert the strength calculation',
        'Return wrong strength level'
      ]
    },
    {
      name: 'validatePhone',
      startLine: 70,
      endLine: 96,
      sabotageIdeas: [
        'Wrong digit count check',
        'Incorrect slice indices for formatting',
        'Not handling 11-digit numbers with country code'
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the form validation bug in {{companyName}}'s {{formType}}",
    descriptionTemplate: "{{companyName}}'s signup form is accepting invalid data or rejecting valid data. The validation logic has a bug that needs to be fixed.",
    contextTemplate: `You're a frontend developer at {{companyName}}, a {{industry}} company.

Your team's {{formType}} has been receiving complaints:
- Users with valid emails can't sign up
- Invalid phone numbers are being accepted
- Password requirements aren't being enforced correctly

The bug is in the form validation utilities. Your task is to find and fix it.

The validators should properly check email format, password strength, and phone number format.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        options: ['FormFlow', 'SignupPro', 'AuthUI', 'ValidateJS', 'InputMaster']
      },
      {
        name: 'formType',
        type: 'domain',
        options: ['registration form', 'checkout form', 'contact form', 'profile editor']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['e-commerce', 'SaaS', 'fintech', 'healthcare']
      }
    ]
  },

  skills: ['JavaScript', 'Regex', 'Form Validation', 'Input Handling'],
  industries: ['Technology', 'E-commerce', 'Fintech'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

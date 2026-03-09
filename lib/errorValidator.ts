/**
 * Error Validation System for V2 Error-Driven Mission Generation
 *
 * Validates that broken code produces the expected target error by:
 * 1. Regex pattern matching (fast, primary method)
 * 2. AI validation (optional, for ambiguous cases)
 */

import Anthropic from '@anthropic-ai/sdk';
import { buildErrorValidatorPrompt } from './v2Prompts';

// ============================================
// TYPES
// ============================================

export interface ErrorValidationResult {
  patternMatched: boolean;
  errorFound: string | null;
  matchedLine: string | null;
  confidence: 'high' | 'medium' | 'low';
  method: 'regex' | 'ai' | 'hybrid';
}

export interface AIValidationResponse {
  errorFound: boolean;
  confidence: 'high' | 'medium' | 'low';
  explanation: string;
  actualError: string | null;
}

// ============================================
// COMMON ERROR PATTERNS
// ============================================

/**
 * Pre-defined regex patterns for common error types
 * Can be used as fallback if blueprint doesn't specify errorPattern
 */
export const ERROR_PATTERNS: Record<string, RegExp> = {
  // JavaScript/Node.js errors
  'UnhandledPromiseRejection': /UnhandledPromiseRejection|Unhandled promise rejection/i,
  'TypeError': /TypeError:/i,
  'ReferenceError': /ReferenceError:/i,
  'SyntaxError': /SyntaxError:/i,
  'RangeError': /RangeError:/i,

  // Async/Promise errors
  'Promise rejection': /UnhandledPromiseRejection|Promise.*reject/i,
  'Async error': /async.*error|await.*error/i,

  // Test assertion errors
  'AssertionError': /AssertionError|Expected.*to/i,
  'Expected value': /Expected.*but got|received/i,
  'toBe assertion': /Expected.*toBe|expect.*toBe/i,

  // Python errors
  'NameError': /NameError:/i,
  'IndexError': /IndexError:/i,
  'KeyError': /KeyError:/i,
  'AttributeError': /AttributeError:/i,
  'ValueError': /ValueError:/i,
  'TypeError (Python)': /TypeError:.*object/i,

  // Null/undefined errors
  'NullPointerException': /NullPointerException|TypeError.*null|Cannot read.*null|Cannot read properties of null/i,
  'Undefined error': /TypeError.*undefined|Cannot read.*undefined|Cannot read properties of undefined/i,

  // Array/Index errors
  'Index out of bounds': /IndexError|out of bounds|array index/i,

  // Timeout errors
  'Timeout': /Timeout|ETIMEDOUT|timed out/i,

  // Generic fallback
  'Error': /Error:|Exception:/i,
};

// ============================================
// VALIDATION FUNCTIONS
// ============================================

/**
 * Validate that target error appears in execution output
 *
 * @param output - Combined stdout/stderr from test execution
 * @param targetError - The error string we're looking for (e.g., "TypeError")
 * @param errorPattern - Custom regex pattern (optional, falls back to ERROR_PATTERNS)
 * @param useAI - Whether to use AI validation as fallback (default: false)
 * @returns ErrorValidationResult with match status and details
 */
export async function validateTargetError(
  output: string,
  targetError: string,
  errorPattern?: string,
  useAI: boolean = false
): Promise<ErrorValidationResult> {
  // Step 1: Regex validation (fast, primary method)
  const regexResult = validateWithRegex(output, targetError, errorPattern);

  // If regex matched with high confidence, we're done
  if (regexResult.patternMatched && regexResult.confidence === 'high') {
    return regexResult;
  }

  // Step 2: AI validation (optional, for ambiguous cases)
  if (useAI) {
    const aiResult = await validateWithAI(output, targetError);

    // If AI validation succeeds, return hybrid result
    if (aiResult.errorFound) {
      return {
        patternMatched: true,
        errorFound: aiResult.actualError || targetError,
        matchedLine: null,
        confidence: aiResult.confidence,
        method: 'ai'
      };
    }
  }

  // Return regex result (might be negative)
  return regexResult;
}

/**
 * Validate error using regex pattern matching
 * Improved to support both full output (multi-line) and line-by-line matching
 *
 * @param output - Test execution output
 * @param targetError - Expected error string
 * @param errorPattern - Custom regex pattern (optional)
 * @returns ErrorValidationResult
 */
export function validateWithRegex(
  output: string,
  targetError: string,
  errorPattern?: string
): ErrorValidationResult {
  // Build regex from pattern or use default
  let regex: RegExp;
  let regexFlags = 'im'; // case-insensitive + multiline

  if (errorPattern) {
    try {
      // Try with multiline flag first (supports multi-line errors)
      regex = new RegExp(errorPattern, regexFlags);
    } catch (e) {
      // Invalid regex pattern, fall back to literal match
      console.warn(`[ErrorValidator] Invalid error pattern: ${errorPattern}. Using literal match.`);
      regex = new RegExp(escapeRegex(targetError), regexFlags);
    }
  } else {
    // Try to find matching pattern in ERROR_PATTERNS
    const patternSource = ERROR_PATTERNS[targetError]?.source || escapeRegex(targetError);
    regex = new RegExp(patternSource, regexFlags);
  }

  // Strategy 1: Try full output matching (supports multi-line errors)
  const fullMatch = regex.test(output);
  if (fullMatch) {
    // Extract the matched line(s) for reporting
    const lines = output.split('\n');
    const matchedLine = lines.find(line => {
      // Create a simpler regex for line-by-line extraction
      let lineRegex: RegExp;
      if (errorPattern) {
        try {
          lineRegex = new RegExp(errorPattern, 'i');
        } catch {
          lineRegex = new RegExp(escapeRegex(targetError), 'i');
        }
      } else {
        const patternSource = ERROR_PATTERNS[targetError]?.source || escapeRegex(targetError);
        lineRegex = new RegExp(patternSource, 'i');
      }
      return lineRegex.test(line);
    });

    return {
      patternMatched: true,
      errorFound: matchedLine?.trim() || targetError,
      matchedLine: matchedLine?.trim() || null,
      confidence: 'high',
      method: 'regex'
    };
  }

  // Strategy 2: Fallback to line-by-line matching (for single-line patterns)
  const lines = output.split('\n');
  const matchedLine = lines.find(line => regex.test(line));

  if (matchedLine) {
    return {
      patternMatched: true,
      errorFound: matchedLine.trim(),
      matchedLine: matchedLine.trim(),
      confidence: 'high',
      method: 'regex'
    };
  }

  // Strategy 3: Try case-insensitive literal match as final fallback
  const literalRegex = new RegExp(escapeRegex(targetError), 'i');
  const literalMatch = literalRegex.test(output);
  if (literalMatch) {
    const matchedLiteralLine = lines.find(line => literalRegex.test(line));
    return {
      patternMatched: true,
      errorFound: matchedLiteralLine?.trim() || targetError,
      matchedLine: matchedLiteralLine?.trim() || null,
      confidence: 'medium', // Lower confidence for literal fallback
      method: 'regex'
    };
  }

  // No match found
  return {
    patternMatched: false,
    errorFound: null,
    matchedLine: null,
    confidence: 'low',
    method: 'regex'
  };
}

/**
 * Validate error using AI (Claude)
 *
 * @param output - Test execution output
 * @param targetError - Expected error string
 * @returns AIValidationResponse
 */
export async function validateWithAI(
  output: string,
  targetError: string
): Promise<AIValidationResponse> {
  try {
    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });

    const prompt = buildErrorValidatorPrompt(targetError, output);

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929', // Fast and cost-effective for validation
      max_tokens: 500,
      temperature: 0, // Deterministic for validation
      messages: [{
        role: 'user',
        content: prompt
      }]
    });

    const responseText = message.content[0].type === 'text'
      ? message.content[0].text
      : '';

    // Parse JSON response
    const aiResult: AIValidationResponse = JSON.parse(responseText);

    return aiResult;

  } catch (error) {
    console.error('AI validation failed:', error);

    // Return negative result on error
    return {
      errorFound: false,
      confidence: 'low',
      explanation: 'AI validation failed due to error',
      actualError: null
    };
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Escape special regex characters for literal matching
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Check if error pattern is likely to match target error
 * Used for validation during blueprint creation
 *
 * @param pattern - Regex pattern string
 * @param sampleError - Sample error message
 * @returns Whether the pattern matches the sample
 */
export function testErrorPattern(pattern: string, sampleError: string): boolean {
  try {
    const regex = new RegExp(pattern, 'i');
    return regex.test(sampleError);
  } catch (e) {
    return false;
  }
}

/**
 * Suggest error pattern for a given target error
 * Helper for blueprint creators
 *
 * @param targetError - The error name
 * @returns Suggested regex pattern
 */
export function suggestErrorPattern(targetError: string): string {
  // Check if we have a pre-defined pattern
  if (ERROR_PATTERNS[targetError]) {
    return ERROR_PATTERNS[targetError].source;
  }

  // Generate simple pattern
  return escapeRegex(targetError);
}

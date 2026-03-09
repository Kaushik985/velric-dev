/**
 * Claude/Anthropic Client
 * Centralized client for Anthropic API calls
 */

import Anthropic from '@anthropic-ai/sdk';

let claudeInstance: Anthropic | null = null;

/**
 * Get or create Anthropic client instance (singleton pattern)
 * Uses lazy initialization for better performance
 */
export function getClaudeClient(): Anthropic | null {
  if (claudeInstance) {
    return claudeInstance;
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn(
      '[Claude Client] ANTHROPIC_API_KEY not configured. Claude API calls will fail.'
    );
    return null;
  }

  try {
    claudeInstance = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
    console.log('[Claude Client] Anthropic client initialized successfully');
    return claudeInstance;
  } catch (error) {
    console.error('[Claude Client] Failed to initialize Anthropic client:', error);
    return null;
  }
}

/**
 * Check if Claude client is available
 */
export function isClaudeAvailable(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

/**
 * Default models for V2 mission generation
 * Updated to latest Claude models as of December 2025
 * - Opus 4.5 (Nov 2025): Most powerful, best for code sabotage
 * - Sonnet 4.5 (Sep 2025): Balanced performance/cost for other tasks
 */
export const CLAUDE_MODEL_OPUS = 'claude-opus-4-5-20251101'; // Latest, most powerful
export const CLAUDE_MODEL_SONNET = 'claude-sonnet-4-5-20250929'; // Balanced

/**
 * Model configuration constants
 */
export const CLAUDE_CONFIG = {
  // For story personalization - balanced creativity (use Sonnet for cost efficiency)
  personalization: {
    model: CLAUDE_MODEL_SONNET,
    maxTokens: 1024,
    temperature: 0.7,
  },
  // For code sabotage - use Opus (latest, most powerful) for best results
  sabotage: {
    model: CLAUDE_MODEL_OPUS,
    maxTokens: 4096,
    temperature: 0.7,
  },
  // For code grading - consistent evaluation (use Sonnet for cost efficiency)
  grading: {
    model: CLAUDE_MODEL_SONNET,
    maxTokens: 1024,
    temperature: 0.3,
  },
};

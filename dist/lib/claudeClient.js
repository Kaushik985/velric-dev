"use strict";
/**
 * Claude/Anthropic Client
 * Centralized client for Anthropic API calls
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLAUDE_CONFIG = exports.CLAUDE_MODEL_SONNET = exports.CLAUDE_MODEL_OPUS = void 0;
exports.getClaudeClient = getClaudeClient;
exports.isClaudeAvailable = isClaudeAvailable;
const sdk_1 = __importDefault(require("@anthropic-ai/sdk"));
let claudeInstance = null;
/**
 * Get or create Anthropic client instance (singleton pattern)
 * Uses lazy initialization for better performance
 */
function getClaudeClient() {
    if (claudeInstance) {
        return claudeInstance;
    }
    if (!process.env.ANTHROPIC_API_KEY) {
        console.warn('[Claude Client] ANTHROPIC_API_KEY not configured. Claude API calls will fail.');
        return null;
    }
    try {
        claudeInstance = new sdk_1.default({
            apiKey: process.env.ANTHROPIC_API_KEY,
        });
        console.log('[Claude Client] Anthropic client initialized successfully');
        return claudeInstance;
    }
    catch (error) {
        console.error('[Claude Client] Failed to initialize Anthropic client:', error);
        return null;
    }
}
/**
 * Check if Claude client is available
 */
function isClaudeAvailable() {
    return !!process.env.ANTHROPIC_API_KEY;
}
/**
 * Default models for V2 mission generation
 * Updated to latest Claude models as of December 2025
 * - Opus 4.5 (Nov 2025): Most powerful, best for code sabotage
 * - Sonnet 4.5 (Sep 2025): Balanced performance/cost for other tasks
 */
exports.CLAUDE_MODEL_OPUS = 'claude-opus-4-5-20251101'; // Latest, most powerful
exports.CLAUDE_MODEL_SONNET = 'claude-sonnet-4-5-20250929'; // Balanced
/**
 * Model configuration constants
 */
exports.CLAUDE_CONFIG = {
    // For story personalization - balanced creativity (use Sonnet for cost efficiency)
    personalization: {
        model: exports.CLAUDE_MODEL_SONNET,
        maxTokens: 1024,
        temperature: 0.7,
    },
    // For code sabotage - use Opus (latest, most powerful) for best results
    sabotage: {
        model: exports.CLAUDE_MODEL_OPUS,
        maxTokens: 4096,
        temperature: 0.7,
    },
    // For code grading - consistent evaluation (use Sonnet for cost efficiency)
    grading: {
        model: exports.CLAUDE_MODEL_SONNET,
        maxTokens: 1024,
        temperature: 0.3,
    },
};

/**
 * Centralized OpenAI Client
 * Single instance used throughout the application
 * This ensures efficient resource management and consistent API key usage
 */

import OpenAI from "openai";

let openaiInstance: OpenAI | null = null;

/**
 * Initialize and return the OpenAI client
 * Creates instance only once on first call (lazy initialization)
 * Safe to call multiple times - returns same instance
 */
export function getOpenAIClient(): OpenAI | null {
  if (openaiInstance) {
    return openaiInstance;
  }

  if (!process.env.OPENAI_API_KEY) {
    console.warn(
      "[OpenAI Client] ⚠️ OPENAI_API_KEY not configured. API calls will fail."
    );
    return null;
  }

  try {
    openaiInstance = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    console.log("[OpenAI Client] ✅ OpenAI client initialized successfully");
    return openaiInstance;
  } catch (error) {
    console.error("[OpenAI Client] ❌ Failed to initialize OpenAI client:", error);
    return null;
  }
}

/**
 * Check if OpenAI client is available
 * Useful for conditional logic without initializing
 */
export function isOpenAIAvailable(): boolean {
  return getOpenAIClient() !== null;
}

/**
 * Reset the OpenAI client (mainly for testing)
 */
export function resetOpenAIClient(): void {
  openaiInstance = null;
  console.log("[OpenAI Client] Client reset");
}

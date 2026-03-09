"use strict";
/**
 * Centralized OpenAI Client
 * Single instance used throughout the application
 * This ensures efficient resource management and consistent API key usage
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOpenAIClient = getOpenAIClient;
exports.isOpenAIAvailable = isOpenAIAvailable;
exports.resetOpenAIClient = resetOpenAIClient;
const openai_1 = __importDefault(require("openai"));
let openaiInstance = null;
/**
 * Initialize and return the OpenAI client
 * Creates instance only once on first call (lazy initialization)
 * Safe to call multiple times - returns same instance
 */
function getOpenAIClient() {
    if (openaiInstance) {
        return openaiInstance;
    }
    if (!process.env.OPENAI_API_KEY) {
        console.warn("[OpenAI Client] ⚠️ OPENAI_API_KEY not configured. API calls will fail.");
        return null;
    }
    try {
        openaiInstance = new openai_1.default({
            apiKey: process.env.OPENAI_API_KEY,
        });
        console.log("[OpenAI Client] ✅ OpenAI client initialized successfully");
        return openaiInstance;
    }
    catch (error) {
        console.error("[OpenAI Client] ❌ Failed to initialize OpenAI client:", error);
        return null;
    }
}
/**
 * Check if OpenAI client is available
 * Useful for conditional logic without initializing
 */
function isOpenAIAvailable() {
    return getOpenAIClient() !== null;
}
/**
 * Reset the OpenAI client (mainly for testing)
 */
function resetOpenAIClient() {
    openaiInstance = null;
    console.log("[OpenAI Client] Client reset");
}

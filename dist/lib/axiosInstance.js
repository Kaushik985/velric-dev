"use strict";
/**
 * Optional Axios instance with Supabase JWT token management.
 * - Attaches access token from localStorage (velric_token) to every request
 * - On 401: refreshes token via /api/auth/refresh, queues concurrent requests, retries with new token
 * - On refresh failure: logs out and redirects to /login
 *
 * Install: yarn add axios
 * Use: import axiosInstance from '@/lib/axiosInstance'
 *
 * The app primarily uses utils/apiClient.ts (fetch-based). Use this file if you prefer Axios.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const apiClient_1 = require("@/utils/apiClient");
const authUtils_1 = require("@/utils/authUtils");
const tokenMonitor_1 = require("@/lib/tokenMonitor");
const API_BASE_URL = typeof window !== "undefined"
    ? ""
    : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
const axiosInstance = axios_1.default.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
        "Content-Type": "application/json",
    },
});
let isRefreshing = false;
let refreshSubscribers = [];
function subscribeTokenRefresh(callback) {
    refreshSubscribers.push(callback);
}
function onTokenRefreshed(accessToken) {
    refreshSubscribers.forEach((cb) => cb(accessToken));
    refreshSubscribers = [];
}
// Request: attach token; optionally trigger proactive refresh
axiosInstance.interceptors.request.use(async (config) => {
    if (typeof window === "undefined")
        return config;
    const isAuthEndpoint = typeof config.url === "string" &&
        (config.url.includes("/api/auth/login") || config.url.includes("/api/auth/signup"));
    if (isAuthEndpoint)
        return config;
    let token = (0, apiClient_1.getAuthToken)();
    if (token && (0, apiClient_1.shouldRefreshToken)()) {
        (0, tokenMonitor_1.logTokenRefresh)("PROACTIVE_REFRESH");
        const newToken = await (0, apiClient_1.refreshToken)();
        if (newToken)
            token = newToken;
    }
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => Promise.reject(error));
// Response: on 401, refresh once and retry; queue concurrent requests
axiosInstance.interceptors.response.use((response) => response, async (error) => {
    const originalRequest = error.config;
    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry) {
        return Promise.reject(error);
    }
    const isAuthEndpoint = typeof originalRequest.url === "string" &&
        (originalRequest.url.includes("/api/auth/login") ||
            originalRequest.url.includes("/api/auth/signup"));
    if (isAuthEndpoint)
        return Promise.reject(error);
    if (isRefreshing) {
        return new Promise((resolve, reject) => {
            subscribeTokenRefresh((accessToken) => {
                originalRequest.headers.Authorization = `Bearer ${accessToken}`;
                axiosInstance(originalRequest).then(resolve).catch(reject);
            });
        });
    }
    originalRequest._retry = true;
    isRefreshing = true;
    try {
        const newToken = await (0, apiClient_1.refreshToken)();
        if (!newToken) {
            // Only logout when refresh API failed to generate new token
            await (0, authUtils_1.performLogout)(true);
            return Promise.reject(error);
        }
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        onTokenRefreshed(newToken);
        return axiosInstance(originalRequest);
    }
    catch (refreshError) {
        // Refresh API failed — only case we logout (not on 401 from other APIs)
        await (0, authUtils_1.performLogout)(true);
        return Promise.reject(refreshError);
    }
    finally {
        isRefreshing = false;
    }
});
exports.default = axiosInstance;

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpStatus = void 0;
exports.sendSuccess = sendSuccess;
exports.sendError = sendError;
exports.validateMethod = validateMethod;
exports.handleApiError = handleApiError;
exports.validateRequiredFields = validateRequiredFields;
exports.validateEmail = validateEmail;
exports.validatePassword = validatePassword;
exports.apiHandler = apiHandler;
/**
 * HTTP Status Codes
 */
exports.HttpStatus = {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    METHOD_NOT_ALLOWED: 405,
    CONFLICT: 409,
    TOO_MANY_REQUESTS: 429,
    INTERNAL_SERVER_ERROR: 500,
};
/**
 * Send a success response
 */
function sendSuccess(res, data, statusCode = exports.HttpStatus.OK, message, additionalFields) {
    const response = {
        success: true,
        ...(data !== undefined && { data }),
        ...(message && { message }),
        ...(additionalFields || {}),
    };
    res.status(statusCode).json(response);
}
/**
 * Send an error response
 */
function sendError(res, error, statusCode = exports.HttpStatus.INTERNAL_SERVER_ERROR) {
    res.status(statusCode).json({
        success: false,
        error,
        statusCode,
    });
}
/**
 * Validate HTTP method
 * Returns true if method is allowed, false otherwise (and sends error response)
 */
function validateMethod(req, res, allowedMethods) {
    if (!allowedMethods.includes(req.method || "")) {
        res.setHeader("Allow", allowedMethods.join(", "));
        sendError(res, `Method not allowed. Allowed methods: ${allowedMethods.join(", ")}`, exports.HttpStatus.METHOD_NOT_ALLOWED);
        return false;
    }
    return true;
}
/**
 * Handle API errors with consistent error response
 */
function handleApiError(res, error, defaultMessage = "An unexpected error occurred") {
    console.error("[API Error]:", error);
    // Handle known error types
    if (error?.message) {
        // Supabase errors
        if (error.message.includes("JWT") || error.message.includes("token")) {
            sendError(res, "Invalid or expired token. Please log in again.", exports.HttpStatus.UNAUTHORIZED);
            return;
        }
        // Database errors
        if (error.code === "23505") {
            // Unique constraint violation
            sendError(res, "A record with this information already exists.", exports.HttpStatus.CONFLICT);
            return;
        }
        if (error.code === "PGRST116") {
            // Not found
            sendError(res, "Resource not found.", exports.HttpStatus.NOT_FOUND);
            return;
        }
        // Validation errors
        if (error.message.includes("required") || error.message.includes("missing")) {
            sendError(res, error.message, exports.HttpStatus.BAD_REQUEST);
            return;
        }
    }
    // Default error response
    sendError(res, error?.message || defaultMessage, exports.HttpStatus.INTERNAL_SERVER_ERROR);
}
/**
 * Validate required fields in request body
 * Returns true if all fields are present, false otherwise (and sends error response)
 */
function validateRequiredFields(res, body, requiredFields) {
    const missingFields = [];
    for (const field of requiredFields) {
        if (body[field] === undefined || body[field] === null || body[field] === "") {
            missingFields.push(field);
        }
    }
    if (missingFields.length > 0) {
        sendError(res, `Missing required fields: ${missingFields.join(", ")}`, exports.HttpStatus.BAD_REQUEST);
        return false;
    }
    return true;
}
/**
 * Validate email format
 * Returns true if valid, false otherwise (and sends error response)
 */
function validateEmail(res, email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        sendError(res, "Invalid email format", exports.HttpStatus.BAD_REQUEST);
        return false;
    }
    return true;
}
/**
 * Validate password strength
 * Returns true if valid, false otherwise (and sends error response)
 */
function validatePassword(res, password, minLength = 8) {
    if (!password || password.length < minLength) {
        sendError(res, `Password must be at least ${minLength} characters long`, exports.HttpStatus.BAD_REQUEST);
        return false;
    }
    return true;
}
/**
 * Wrapper for API route handlers with automatic error handling
 * Usage:
 *   export default apiHandler(async (req, res) => {
 *     // Your handler logic
 *   }, { methods: ['GET', 'POST'] });
 */
function apiHandler(handler, options = {}) {
    return async (req, res) => {
        try {
            // Validate HTTP method if specified
            if (options.methods && options.methods.length > 0) {
                if (!validateMethod(req, res, options.methods)) {
                    return;
                }
            }
            // Execute handler
            await handler(req, res);
        }
        catch (error) {
            handleApiError(res, error);
        }
    };
}

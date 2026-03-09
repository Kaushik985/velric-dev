import type { NextApiRequest, NextApiResponse } from "next";

/**
 * Standard API Response Types
 */
export type ApiSuccessResponse<T = any> = {
  success: true;
  data?: T;
  message?: string;
  [key: string]: any; // Allow additional fields like user, access_token, etc.
};

export type ApiErrorResponse = {
  success: false;
  error: string;
  statusCode?: number;
};

export type ApiResponse<T = any> = ApiSuccessResponse<T> | ApiErrorResponse;

/**
 * HTTP Status Codes
 */
export const HttpStatus = {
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
} as const;

/**
 * Send a success response
 */
export function sendSuccess<T = any>(
  res: NextApiResponse<ApiResponse<T>>,
  data?: T,
  statusCode: number = HttpStatus.OK,
  message?: string,
  additionalFields?: Record<string, any>
): void {
  const response: ApiSuccessResponse<T> = {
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
export function sendError(
  res: NextApiResponse<ApiErrorResponse>,
  error: string,
  statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR
): void {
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
export function validateMethod(
  req: NextApiRequest,
  res: NextApiResponse<ApiErrorResponse>,
  allowedMethods: string[]
): boolean {
  if (!allowedMethods.includes(req.method || "")) {
    res.setHeader("Allow", allowedMethods.join(", "));
    sendError(
      res,
      `Method not allowed. Allowed methods: ${allowedMethods.join(", ")}`,
      HttpStatus.METHOD_NOT_ALLOWED
    );
    return false;
  }
  return true;
}

/**
 * Handle API errors with consistent error response
 */
export function handleApiError(
  res: NextApiResponse<ApiErrorResponse>,
  error: any,
  defaultMessage: string = "An unexpected error occurred"
): void {
  console.error("[API Error]:", error);

  // Handle known error types
  if (error?.message) {
    // Supabase errors
    if (error.message.includes("JWT") || error.message.includes("token")) {
      sendError(res, "Invalid or expired token. Please log in again.", HttpStatus.UNAUTHORIZED);
      return;
    }

    // Database errors
    if (error.code === "23505") {
      // Unique constraint violation
      sendError(res, "A record with this information already exists.", HttpStatus.CONFLICT);
      return;
    }

    if (error.code === "PGRST116") {
      // Not found
      sendError(res, "Resource not found.", HttpStatus.NOT_FOUND);
      return;
    }

    // Validation errors
    if (error.message.includes("required") || error.message.includes("missing")) {
      sendError(res, error.message, HttpStatus.BAD_REQUEST);
      return;
    }
  }

  // Default error response
  sendError(res, error?.message || defaultMessage, HttpStatus.INTERNAL_SERVER_ERROR);
}

/**
 * Validate required fields in request body
 * Returns true if all fields are present, false otherwise (and sends error response)
 */
export function validateRequiredFields(
  res: NextApiResponse<ApiErrorResponse>,
  body: any,
  requiredFields: string[]
): boolean {
  const missingFields: string[] = [];

  for (const field of requiredFields) {
    if (body[field] === undefined || body[field] === null || body[field] === "") {
      missingFields.push(field);
    }
  }

  if (missingFields.length > 0) {
    sendError(
      res,
      `Missing required fields: ${missingFields.join(", ")}`,
      HttpStatus.BAD_REQUEST
    );
    return false;
  }

  return true;
}

/**
 * Validate email format
 * Returns true if valid, false otherwise (and sends error response)
 */
export function validateEmail(
  res: NextApiResponse<ApiErrorResponse>,
  email: string
): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    sendError(res, "Invalid email format", HttpStatus.BAD_REQUEST);
    return false;
  }
  return true;
}

/**
 * Validate password strength
 * Returns true if valid, false otherwise (and sends error response)
 */
export function validatePassword(
  res: NextApiResponse<ApiErrorResponse>,
  password: string,
  minLength: number = 8
): boolean {
  if (!password || password.length < minLength) {
    sendError(
      res,
      `Password must be at least ${minLength} characters long`,
      HttpStatus.BAD_REQUEST
    );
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
export function apiHandler(
  handler: (req: NextApiRequest, res: NextApiResponse<ApiResponse>) => Promise<void> | void,
  options: {
    methods?: string[];
    requireAuth?: boolean;
  } = {}
) {
  return async (req: NextApiRequest, res: NextApiResponse<ApiResponse>) => {
    try {
      // Validate HTTP method if specified
      if (options.methods && options.methods.length > 0) {
        if (!validateMethod(req, res, options.methods)) {
          return;
        }
      }

      // Execute handler
      await handler(req, res);
    } catch (error: any) {
      handleApiError(res, error);
    }
  };
}

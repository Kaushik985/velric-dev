// import { NextResponse } from 'next/server';
// import type { NextRequest } from 'next/server';

// /**
//  * Allowed origins for CORS
//  */
// const ALLOWED_ORIGINS = [
//   'https://velric.ai',
//   'https://www.velric.ai',
//   'http://localhost:3000',
//   'http://localhost:3001',
//   'http://127.0.0.1:3000',
//   'http://127.0.0.1:3001',
// ];

// /**
//  * Strict Content Security Policy
//  * Only allows resources from velric.ai and trusted sources
//  */
// const CSP_POLICY = [
//   "default-src 'self'",
//   "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://yzszgcnuxpkvxueivbyx.supabase.co", // Next.js requires unsafe-eval and unsafe-inline for dev
//   "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // Inline styles for Next.js
//   "font-src 'self' https://fonts.gstatic.com data:",
//   "img-src 'self' data: https: blob:",
//   "connect-src 'self' https://yzszgcnuxpkvxueivbyx.supabase.co https://*.supabase.co wss://*.supabase.co",
//   "frame-src 'none'",
//   "object-src 'none'",
//   "base-uri 'self'",
//   "form-action 'self'",
//   "frame-ancestors 'none'",
// ].join('; ');

// /**
//  * Centralized security middleware
//  * Handles CORS, CSP, and all security headers for all routes
//  */
// export function middleware(request: NextRequest) {
//   const { pathname } = request.nextUrl;
//   const origin = request.headers.get('origin');
//   const method = request.method;

//   // Handle CORS preflight (OPTIONS) requests for API routes
//   if (pathname.startsWith('/api/') && method === 'OPTIONS') {
//     // Validate origin for preflight
//     if (origin && !ALLOWED_ORIGINS.includes(origin)) {
//       return new NextResponse(null, { status: 403 });
//     }

//     const response = new NextResponse(null, { status: 200 });
    
//     // Set CORS headers
//     if (origin && ALLOWED_ORIGINS.includes(origin)) {
//       response.headers.set('Access-Control-Allow-Origin', origin);
//       response.headers.set('Access-Control-Allow-Credentials', 'true');
//     } else if (!origin) {
//       // Same-origin requests
//       response.headers.set('Access-Control-Allow-Origin', 'https://velric.ai');
//     }
    
//     response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
//     response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
//     response.headers.set('Access-Control-Max-Age', '86400');
    
//     // Add security headers
//     response.headers.set('X-Content-Type-Options', 'nosniff');
//     response.headers.set('X-Frame-Options', 'DENY');
//     response.headers.set('X-XSS-Protection', '1; mode=block');
//     response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    
//     return response;
//   }

//   // For all other requests, create response with security headers
//   const response = NextResponse.next();
  
//   // Add strict security headers for all responses
//   response.headers.set('Content-Security-Policy', CSP_POLICY);
//   response.headers.set('X-Content-Type-Options', 'nosniff');
//   response.headers.set('X-Frame-Options', 'DENY');
//   response.headers.set('X-XSS-Protection', '1; mode=block');
//   response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
//   response.headers.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
//   // Add strict CORS headers for API routes
//   if (pathname.startsWith('/api/')) {
//     // Validate origin for actual requests
//     if (origin && !ALLOWED_ORIGINS.includes(origin)) {
//       return new NextResponse(
//         JSON.stringify({ error: 'CORS policy violation' }),
//         { 
//           status: 403,
//           headers: { 'Content-Type': 'application/json' }
//         }
//       );
//     }
    
//     if (origin && ALLOWED_ORIGINS.includes(origin)) {
//       response.headers.set('Access-Control-Allow-Origin', origin);
//       response.headers.set('Access-Control-Allow-Credentials', 'true');
//     } else if (!origin) {
//       // Same-origin requests
//       response.headers.set('Access-Control-Allow-Origin', 'https://velric.ai');
//     }
    
//     response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
//     response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
//     response.headers.set('Access-Control-Max-Age', '86400');
//   }
  
//   return response;
// }

// export const config = {
//   matcher: [
//     /*
//      * Match all request paths including API routes
//      * Exclude static files and Next.js internal routes
//      */
//     '/((?!_next/static|_next/image|favicon.ico).*)',
//   ],
// };


























import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Allowed origins for CORS
 */
const ALLOWED_ORIGINS = [
  'https://velric.ai',
  'https://www.velric.ai',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3102',
  'http://localhost:3103',
  'http://localhost:3104',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
  'http://127.0.0.1:3102',
  'http://127.0.0.1:3103',
  'http://127.0.0.1:3104',
  'http://dev.20.220.21.42.nip.io',
];

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  const n = origin.trim().toLowerCase().replace(/\/+$/, '');
  return ALLOWED_ORIGINS.some((a) => a.trim().toLowerCase().replace(/\/+$/, '') === n);
}

/**
 * Strict Content Security Policy
 * Only allows resources from velric.ai and trusted sources
 */
const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://yzszgcnuxpkvxueivbyx.supabase.co https://cdn.jsdelivr.net blob:", // Monaco Editor CDN + blob workers
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net", // Monaco Editor stylesheet
  "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net", // Monaco Editor stylesheet element
  "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net data:",
  "img-src 'self' data: https: blob:",
  "connect-src 'self' https://yzszgcnuxpkvxueivbyx.supabase.co https://*.supabase.co wss://*.supabase.co https://fonts.googleapis.com https://fonts.gstatic.com https://grainy-gradients.vercel.app data: blob:",
  "worker-src 'self' blob:", // Monaco Editor web workers
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * Guest-only routes - logged-in users should be redirected away from these
 */
const GUEST_ONLY_ROUTES = ['/login', '/signup'];

/**
 * Centralized security middleware
 * Handles CORS, CSP, auth redirects, and all security headers for all routes
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const origin = request.headers.get('origin');
  const method = request.method;

  // 🔐 Redirect logged-in users away from login/signup pages
  if (GUEST_ONLY_ROUTES.includes(pathname)) {
    const token = request.cookies.get('velric_token')?.value;
    
    if (token) {
      // User is logged in, redirect to appropriate dashboard
      const isRecruiter = request.cookies.get('velric_is_recruiter')?.value === 'true';
      const redirectUrl = isRecruiter ? '/recruiter-dashboard' : '/user-dashboard';
      
      console.log(`[Middleware] Redirecting logged-in user from ${pathname} to ${redirectUrl}`);
      return NextResponse.redirect(new URL(redirectUrl, request.url));
    }
  }

  // Handle CORS preflight (OPTIONS) requests for API routes
  if (pathname.startsWith('/api/') && method === 'OPTIONS') {
    if (origin && !isOriginAllowed(origin)) {
      return new NextResponse(null, { status: 403 });
    }

    const response = new NextResponse(null, { status: 200 });
    if (origin && isOriginAllowed(origin)) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Credentials', 'true');
    } else if (!origin) {
      response.headers.set('Access-Control-Allow-Origin', 'https://velric.ai');
    }
    
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    response.headers.set('Access-Control-Max-Age', '86400');
    
    // Add security headers
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    
    return response;
  }

  // For all other requests, create response with security headers
  const response = NextResponse.next();
  
  // Add strict security headers for all responses
  response.headers.set('Content-Security-Policy', CSP_POLICY);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // Add strict CORS headers for API routes
  if (pathname.startsWith('/api/')) {
    if (origin && !isOriginAllowed(origin)) {
      return new NextResponse(
        JSON.stringify({ error: 'CORS policy violation' }),
        { 
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
    if (origin && isOriginAllowed(origin)) {
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Credentials', 'true');
    } else if (!origin) {
      response.headers.set('Access-Control-Allow-Origin', 'https://velric.ai');
    }
    
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    response.headers.set('Access-Control-Max-Age', '86400');
  }
  
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths including API routes
     * Exclude static files and Next.js internal routes
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};

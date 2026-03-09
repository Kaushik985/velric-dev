import type { NextApiRequest, NextApiResponse } from 'next';

/**
 * Server-side logout API
 * Clears authentication cookies via Set-Cookie headers (most reliable method)
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  console.log('[Logout API] Processing logout request');

  // Clear cookies by setting them to expire in the past
  const expiry = 'Thu, 01 Jan 1970 00:00:00 GMT';
  
  const clearCookieHeaders: string[] = [
    `velric_token=; Path=/; Expires=${expiry}; SameSite=Lax`,
    `velric_is_recruiter=; Path=/; Expires=${expiry}; SameSite=Lax`,
  ];

  // Set all clear cookie headers
  res.setHeader('Set-Cookie', clearCookieHeaders);

  console.log('[Logout API] Cookies cleared successfully');

  return res.status(200).json({ success: true });
}

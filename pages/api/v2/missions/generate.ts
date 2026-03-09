import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed. Use POST.',
    });
  }

  // Authenticate user
  const user = await withAuth(req, res);
  if (!user) return; // Response already sent by withAuth

  // V2 mission generation is deprecated and disabled.
  console.warn('[V2Generate] Deprecated endpoint called for user', user.id);
  return res.status(410).json({
    success: false,
    error: 'V2 mission generation has been disabled. Please use the latest mission generation flow.',
  });
}

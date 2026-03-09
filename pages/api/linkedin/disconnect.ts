import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { revokeLinkedInAccess } from '@/lib/linkedinOAuth';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Authenticate user
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    // Revoke LinkedIn access
    await revokeLinkedInAccess(user.id);

    return res.status(200).json({
      success: true,
      message: 'LinkedIn disconnected successfully'
    });
  } catch (error) {
    console.error('LinkedIn disconnect error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
}

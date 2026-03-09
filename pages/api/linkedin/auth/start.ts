import type { NextApiRequest, NextApiResponse } from 'next';
import { getLinkedInAuthUrl } from '@/lib/linkedinOAuth';
import { withAuth } from '@/lib/apiAuth';
import { v4 as uuidv4 } from 'uuid';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Authenticate user
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    // Generate state parameter for CSRF protection
    const state = uuidv4();

    // Store state in HTTP-only cookie for verification in callback
    res.setHeader(
      'Set-Cookie',
      `linkedin_oauth_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600; Secure`
    );

    // Get authorization URL
    const authUrl = getLinkedInAuthUrl(state);

    return res.status(200).json({
      success: true,
      authUrl
    });
  } catch (error) {
    console.error('LinkedIn auth start error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
}

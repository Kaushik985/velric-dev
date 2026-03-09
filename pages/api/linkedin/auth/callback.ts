import type { NextApiRequest, NextApiResponse } from 'next';
import {
  exchangeCodeForToken,
  getLinkedInProfile,
  storeLinkedInTokens
} from '@/lib/linkedinOAuth';
import { authenticateRequest } from '@/lib/apiAuth';

/**
 * Parse cookies from request header
 */
function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  cookieHeader.split(';').forEach((cookie) => {
    const [key, value] = cookie.trim().split('=');
    if (key && value) {
      cookies[key] = decodeURIComponent(value);
    }
  });
  return cookies;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { code, state, error, error_description } = req.query;

    // Handle OAuth errors
    if (error) {
      console.error('LinkedIn OAuth error:', error, error_description);
      return res.redirect('/wrapped?linkedin_error=access_denied');
    }

    if (!code || !state) {
      return res.redirect('/wrapped?linkedin_error=missing_params');
    }

    // Verify state parameter (CSRF protection)
    const cookieHeader = req.headers.cookie || '';
    const cookies = parseCookies(cookieHeader);
    const storedState = cookies.linkedin_oauth_state;

    if (!storedState || storedState !== state) {
      console.error('LinkedIn OAuth state mismatch');
      return res.redirect('/wrapped?linkedin_error=state_mismatch');
    }

    // Authenticate user (they should still be logged in)
    const user = await authenticateRequest(req);
    if (!user) {
      // Redirect to login or show error
      return res.redirect('/login?error=authentication_required&redirect=/wrapped');
    }

    // Exchange code for tokens
    const tokens = await exchangeCodeForToken(code as string);

    // Get user profile
    const profile = await getLinkedInProfile(tokens.access_token);

    // Store tokens in database
    await storeLinkedInTokens(user.id, tokens, profile);

    // Clear state cookie
    res.setHeader(
      'Set-Cookie',
      'linkedin_oauth_state=; Path=/; HttpOnly; Max-Age=0; Secure'
    );

    // Redirect back to wrapped page with success message
    return res.redirect('/wrapped?linkedin_connected=true');
  } catch (error) {
    console.error('LinkedIn callback error:', error);
    return res.redirect('/wrapped?linkedin_error=connection_failed');
  }
}

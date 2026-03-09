import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { hasLinkedInConnection } from '@/lib/linkedinOAuth';
import { createClient } from '@supabase/supabase-js';

function createServerSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase environment variables");
  }

  return createClient(supabaseUrl, supabaseKey);
}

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

    // Check LinkedIn connection
    const isConnected = await hasLinkedInConnection(user.id);

    if (!isConnected) {
      return res.status(200).json({
        success: true,
        connected: false
      });
    }

    // Get connection details
    const supabase = createServerSupabaseClient();
    const { data } = await supabase
      .from('user_social_connections')
      .select('platform_username, platform_profile_url, connected_at')
      .eq('user_id', user.id)
      .eq('platform', 'linkedin')
      .eq('is_active', true)
      .maybeSingle();

    return res.status(200).json({
      success: true,
      connected: true,
      username: data?.platform_username,
      profileUrl: data?.platform_profile_url,
      connectedAt: data?.connected_at,
    });
  } catch (error) {
    console.error('LinkedIn status error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
}

import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

const supabase = getPooledSupabaseClient();

interface SkipResponse {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * POST /api/docverify/skip
 * Marks DocVerify as skipped for the authenticated user
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SkipResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  try {
    // Authenticate user
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    // Update user's DocVerify status to 'skipped'
    const { error: updateError } = await supabase
      .from('users')
      .update({
        docverify_status: 'skipped',
        docverify_data: {
          skippedAt: new Date().toISOString()
        },
        updated_at: new Date().toISOString()
      })
      .eq('id', user.id);

    if (updateError) {
      console.error('[DocVerify Skip] Error updating status:', updateError);
      return res.status(500).json({
        success: false,
        error: 'Failed to update verification status'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Document verification skipped'
    });
  } catch (error) {
    console.error('[DocVerify Skip] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to skip verification'
    });
  }
}


import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { cacheInvalidation } from '@/lib/cache';

type TourCompleteResponse =
  | {
      success: true;
      message: string;
    }
  | { success: false; error: string };

/**
 * POST /api/user/tour-complete
 * Updates the tour completion status for the authenticated user
 * Body: { userType: 'candidate' | 'recruiter' }
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TourCompleteResponse>
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
    });
  }

  try {
    // Authenticate using token - get userId from token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;

    const supabase = getPooledSupabaseClient();

    // Update tour completion field in users table
    const { error } = await supabase
      .from('users')
      .update({ tour_completed: true })
      .eq('id', userId);

    if (error) {
      console.error('[Tour Complete API] Error updating tour status:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to update tour completion status',
      });
    }

    // CRITICAL: Invalidate cache AFTER successful DB update
    // Tour completion affects: user cache, dashboard (if tour affects display)
    await Promise.all([
      cacheInvalidation.invalidateUser(userId),
      cacheInvalidation.invalidateUserDashboard(userId), // Dashboard may show tour status
    ]).catch((err) => {
      console.warn('[Tour Complete API] Cache invalidation failed (non-blocking):', err);
      // Don't throw - cache invalidation is optional
    });

    return res.status(200).json({
      success: true,
      message: 'Tour marked as completed',
    });
  } catch (err: any) {
    console.error('[Tour Complete API] Unexpected error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Unknown error occurred',
    });
  }
}


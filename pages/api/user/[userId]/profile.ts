import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { sendSuccess, handleApiError, validateMethod } from '@/lib/apiResponse';
import { calculateVelricScore } from '@/lib/velricScoreCalculation';
import { cacheAside, CACHE_TTL, cacheValidators } from '@/lib/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!validateMethod(req, res, ['GET'])) return;

  try {
    const authUser = await withAuth(req, res);
    if (!authUser) return;

    const { userId } = req.query;
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ success: false, error: 'Invalid userId' });
    }

    const supabase = getPooledSupabaseClient();

    // Use cache-aside pattern for user profile data
    // Note: Profile views are not cached as they're analytics that change frequently
    const profileData = await cacheAside(
      'user-profile-full',
      userId,
      async () => {
        // Fetch user profile
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('*')
          .eq('id', userId)
          .single();

        if (userError || !userData) {
          throw new Error('User not found');
        }

        // Fetch survey data
        const { data: surveyData } = await supabase
          .from('survey_responses')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        // Fetch velric stats (this can be expensive, so caching helps)
        const velricStats = await calculateVelricScore(userId);

        return {
          user: userData,
          survey: surveyData,
          velricStats,
        };
      },
      CACHE_TTL.USER_PROFILE,
      {
        // Validate cached profile has user data - if not, refetch from DB
        validator: (data) => data !== null && data.user !== undefined && data.user.id !== undefined,
      }
    );

    // Fetch profile views separately (not cached - real-time analytics)
    const { data: profileViews } = await supabase
      .from('profile_views')
      .select('*')
      .eq('viewed_user_id', userId);

    // Note: Profile views are recorded via /api/user/view-profile endpoint
    // to avoid double counting when viewing from modals or other contexts

    sendSuccess(res, undefined, 200, undefined, {
      ...profileData,
      stats: {
        profileViews: profileViews?.length || 0,
        profileComplete: profileData.user.profile_complete || false
      }
    });
  } catch (err: any) {
    if (err.message === 'User not found') {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    handleApiError(res, err, 'Failed to fetch profile');
  }
}

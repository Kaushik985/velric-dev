import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { calculateVelricScore } from '@/lib/velricScoreCalculation';
import { sendSuccess, handleApiError, validateMethod } from '@/lib/apiResponse';
import { cacheAside, CACHE_TTL, cacheValidators } from '@/lib/cache';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!validateMethod(req, res, ['GET'])) return;

  try {
    const user = await withAuth(req, res);
    if (!user) return;

    // Use cache-aside pattern for Velric stats (short TTL since scores can change)
    const stats = await cacheAside(
      'velric-stats',
      user.id,
      async () => {
        return await calculateVelricScore(user.id);
      },
      CACHE_TTL.DASHBOARD, // 5 minutes TTL
      {
        // Validate cached data exists and is valid object - if not, refetch from DB
        validator: cacheValidators.isValidVelricStats,
      }
    );

    sendSuccess(res, undefined, 200, undefined, { stats });
  } catch (err: any) {
    handleApiError(res, err, 'Failed to calculate Velric stats');
  }
}

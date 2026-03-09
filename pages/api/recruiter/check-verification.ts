import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { cacheAside, CACHE_TTL } from '@/lib/cache';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { userId } = req.query;

        if (!userId || typeof userId !== 'string') {
            return res.status(400).json({ error: 'Missing or invalid userId parameter' });
        }

        const supabase = getPooledSupabaseClient();

        // Run both queries in parallel: verification row + user approval status
        const [verificationResult, userProfileResult] = await Promise.all([
            cacheAside(
                'recruiter-verification',
                userId,
                async () => {
                    const { data, error } = await supabase
                        .from('recruiter_access_verifications')
                        .select('verified_at')
                        .eq('user_id', userId)
                        .maybeSingle();

                    if (error && error.code !== 'PGRST116') {
                        throw error;
                    }
                    return data;
                },
                CACHE_TTL.USER_PROFILE_SHORT,
            ),
            supabase
                .from('users')
                .select('company_approval_status')
                .eq('id', userId)
                .maybeSingle(),
        ]);

        if (verificationResult) {
            return res.status(200).json({
                verified: true,
                verifiedAt: verificationResult.verified_at,
            });
        }

        if (userProfileResult.data?.company_approval_status === 'approved') {
            return res.status(200).json({
                verified: true,
                verifiedAt: null,
            });
        }

        return res.status(200).json({
            verified: false,
            verifiedAt: null,
        });

    } catch (error: any) {
        console.error('Error in check-verification:', error);
        return res.status(200).json({
            verified: false,
            verifiedAt: null,
            error: error.message,
        });
    }
}

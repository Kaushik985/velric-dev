import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

/**
 * Validates an access code without requiring a userId.
 * Used during signup to verify the code before creating the account.
 */
export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { code: rawCode } = req.body;
        
        // Trim and normalize the code
        const code = String(rawCode).trim();

        if (!code) {
            return res.status(400).json({ valid: false, error: 'Missing access code' });
        }

        if (!/^\d{6}$/.test(code)) {
            return res.status(400).json({ valid: false, error: 'Invalid code format. Must be 6 digits.' });
        }

        const supabaseAdmin = getPooledServiceClient();

        // Validate code - USE ADMIN CLIENT TO BYPASS RLS
        const { data: accessCode, error: codeError } = await supabaseAdmin
            .from('recruiter_access_codes')
            .select('*')
            .eq('code', code)
            .eq('is_active', true)
            .single();

        if (codeError || !accessCode) {
            return res.status(200).json({
                valid: false,
                error: 'Invalid access code'
            });
        }

        // Check expiration
        if (accessCode.expires_at && new Date(accessCode.expires_at) < new Date()) {
            return res.status(200).json({
                valid: false,
                error: 'This access code has expired'
            });
        }

        // Check usage limit
        if (accessCode.max_uses !== null && accessCode.current_uses >= accessCode.max_uses) {
            return res.status(200).json({
                valid: false,
                error: 'This access code has reached its usage limit'
            });
        }

        // Code is valid
        return res.status(200).json({
            valid: true,
            message: 'Access code is valid'
        });

    } catch (error) {
        console.error('Error in validate-access-code:', error);
        return res.status(500).json({ valid: false, error: 'An unexpected error occurred' });
    }
}

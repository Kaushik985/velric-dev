import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledAnonClient } from '@/lib/pooledAnonClient';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { userId, code: rawCode } = req.body;
        
        // Trim and normalize the code
        const code = String(rawCode).trim();

        console.log('=== Verify Access Code API Called ===');
        console.log('User ID:', userId);
        console.log('Raw Code:', rawCode);
        console.log('Trimmed Code:', code);

        if (!userId || !code) {
            return res.status(400).json({ error: 'Missing userId or code' });
        }

        if (!/^\d{6}$/.test(code)) {
            console.error('Code format validation failed. Code:', code, 'Length:', code.length);
            return res.status(400).json({ error: 'Invalid code format. Must be 6 digits.' });
        }

        const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
            req.socket.remoteAddress || null;
        const userAgent = req.headers['user-agent'] || null;

        // Use both clients for different operations
        const supabaseAnon = getPooledAnonClient();
        const supabaseAdmin = getPooledServiceClient();

        // Rate limiting
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

        console.log('Checking recent attempts...');
        const { data: recentAttempts, error: attemptsError } = await supabaseAnon
            .from('recruiter_access_attempts')
            .select('*')
            .eq('user_id', userId)
            .gte('attempted_at', fifteenMinutesAgo);

        if (attemptsError) {
            console.error('Error checking attempts:', attemptsError);
            console.error('Full error details:', JSON.stringify(attemptsError, null, 2));
            return res.status(500).json({ error: 'An error occurred', details: attemptsError.message });
        }

        console.log('Recent attempts count:', recentAttempts?.length || 0);

        if (recentAttempts && recentAttempts.length >= 5) {
            await supabaseAnon
                .from('recruiter_access_attempts')
                .insert({
                    user_id: userId,
                    code_entered: code,
                    success: false,
                    ip_address: ipAddress,
                    user_agent: userAgent
                });

            return res.status(429).json({
                error: 'Too many attempts. Please try again later.',
                remainingAttempts: 0
            });
        }

        // Validate code - USE ADMIN CLIENT TO BYPASS RLS
        console.log('Looking up code in database:', code);
        const { data: accessCode, error: codeError } = await supabaseAdmin
            .from('recruiter_access_codes')
            .select('*')
            .eq('code', code)
            .eq('is_active', true)
            .single();

        console.log('Code lookup result:', { code, codeError: codeError?.message, accessCodeFound: !!accessCode });
        
        if (codeError) {
            console.error('Code lookup error details:', {
                message: codeError.message,
                code: codeError.code,
                details: codeError.details
            });
        }

        if (codeError || !accessCode) {
            console.log('Invalid code or code not found. Error:', codeError?.message);
            await supabaseAnon
                .from('recruiter_access_attempts')
                .insert({
                    user_id: userId,
                    code_entered: code,
                    success: false,
                    ip_address: ipAddress,
                    user_agent: userAgent
                });

            return res.status(401).json({
                error: 'Invalid access code',
                remainingAttempts: 5 - (recentAttempts?.length || 0) - 1
            });
        }

        // Check expiration
        if (accessCode.expires_at && new Date(accessCode.expires_at) < new Date()) {
            await supabaseAnon
                .from('recruiter_access_attempts')
                .insert({
                    user_id: userId,
                    code_entered: code,
                    success: false,
                    ip_address: ipAddress,
                    user_agent: userAgent
                });

            return res.status(401).json({
                error: 'This access code has expired',
                remainingAttempts: 5 - (recentAttempts?.length || 0) - 1
            });
        }

        // Check usage limit
        if (accessCode.max_uses !== null && accessCode.current_uses >= accessCode.max_uses) {
            await supabaseAnon
                .from('recruiter_access_attempts')
                .insert({
                    user_id: userId,
                    code_entered: code,
                    success: false,
                    ip_address: ipAddress,
                    user_agent: userAgent
                });

            return res.status(401).json({
                error: 'This access code has reached its usage limit',
                remainingAttempts: 5 - (recentAttempts?.length || 0) - 1
            });
        }

        // Check if already verified
        const { data: existingVerification } = await supabaseAnon
            .from('recruiter_access_verifications')
            .select('*')
            .eq('user_id', userId)
            .single();

        if (existingVerification) {
            return res.status(200).json({
                success: true,
                message: 'Already verified',
                verifiedAt: existingVerification.verified_at
            });
        }

        // Create verification
        const { data: verification, error: verificationError } = await supabaseAnon
            .from('recruiter_access_verifications')
            .insert({
                user_id: userId,
                access_code_id: accessCode.id,
                verified_at: new Date().toISOString(),
                ip_address: ipAddress,
                user_agent: userAgent
            })
            .select()
            .single();

        if (verificationError) {
            console.error('Error creating verification:', verificationError);
            return res.status(500).json({ error: 'An error occurred' });
        }

        // Log success
        await supabaseAnon
            .from('recruiter_access_attempts')
            .insert({
                user_id: userId,
                code_entered: code,
                success: true,
                ip_address: ipAddress,
                user_agent: userAgent
            });

        // Increment usage - use admin client
        await supabaseAdmin
            .from('recruiter_access_codes')
            .update({ current_uses: accessCode.current_uses + 1 })
            .eq('id', accessCode.id);

        return res.status(200).json({
            success: true,
            message: 'Access verified successfully',
            verifiedAt: verification.verified_at
        });

    } catch (error) {
        console.error('Error in verify-access-code:', error);
        return res.status(500).json({ error: 'An unexpected error occurred' });
    }
}

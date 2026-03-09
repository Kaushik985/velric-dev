"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLinkedInAuthUrl = getLinkedInAuthUrl;
exports.exchangeCodeForToken = exchangeCodeForToken;
exports.getLinkedInProfile = getLinkedInProfile;
exports.storeLinkedInTokens = storeLinkedInTokens;
exports.getLinkedInAccessToken = getLinkedInAccessToken;
exports.getLinkedInPersonId = getLinkedInPersonId;
exports.revokeLinkedInAccess = revokeLinkedInAccess;
exports.hasLinkedInConnection = hasLinkedInConnection;
exports.updateLinkedInLastUsed = updateLinkedInLastUsed;
const supabase_js_1 = require("@supabase/supabase-js");
// Create Supabase client with service role key for server-side operations
function createServerSupabaseClient() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
        throw new Error("Missing Supabase environment variables");
    }
    return (0, supabase_js_1.createClient)(supabaseUrl, supabaseKey);
}
/**
 * Get LinkedIn authorization URL for OAuth flow
 */
function getLinkedInAuthUrl(state) {
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const redirectUri = process.env.LINKEDIN_REDIRECT_URI;
    if (!clientId || !redirectUri) {
        throw new Error('Missing LinkedIn OAuth configuration');
    }
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: redirectUri,
        state: state,
        scope: 'openid profile email w_member_social',
    });
    return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}
/**
 * Exchange authorization code for access token
 */
async function exchangeCodeForToken(code) {
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
    const redirectUri = process.env.LINKEDIN_REDIRECT_URI;
    if (!clientId || !clientSecret || !redirectUri) {
        throw new Error('Missing LinkedIn OAuth configuration');
    }
    const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            code: code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
        }),
    });
    if (!response.ok) {
        const error = await response.text();
        throw new Error(`LinkedIn token exchange failed: ${error}`);
    }
    return response.json();
}
/**
 * Get LinkedIn user profile using OpenID Connect
 */
async function getLinkedInProfile(accessToken) {
    const response = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: {
            'Authorization': `Bearer ${accessToken}`,
        },
    });
    if (!response.ok) {
        const error = await response.text();
        throw new Error(`Failed to fetch LinkedIn profile: ${error}`);
    }
    return response.json();
}
/**
 * Store LinkedIn tokens in database
 */
async function storeLinkedInTokens(userId, tokens, profile) {
    const supabase = createServerSupabaseClient();
    const expiresAt = Date.now() + tokens.expires_in * 1000;
    const { error } = await supabase
        .from('user_social_connections')
        .upsert({
        user_id: userId,
        platform: 'linkedin',
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token || null,
        token_expires_at: expiresAt,
        platform_user_id: profile.sub,
        platform_username: profile.name,
        platform_profile_url: `https://www.linkedin.com/in/${profile.sub}`,
        scopes: tokens.scope.split(' '),
        connected_at: new Date().toISOString(),
        is_active: true,
        updated_at: new Date().toISOString(),
    }, {
        onConflict: 'user_id,platform'
    });
    if (error) {
        throw new Error(`Failed to store LinkedIn tokens: ${error.message}`);
    }
}
/**
 * Get LinkedIn access token for user
 * Returns null if token is expired or doesn't exist
 */
async function getLinkedInAccessToken(userId) {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
        .from('user_social_connections')
        .select('access_token, token_expires_at')
        .eq('user_id', userId)
        .eq('platform', 'linkedin')
        .eq('is_active', true)
        .maybeSingle();
    if (error || !data) {
        return null;
    }
    // Check if token is expired (with 5 minute buffer)
    const now = Date.now();
    if (data.token_expires_at && data.token_expires_at < now + 5 * 60 * 1000) {
        // Token expired or about to expire
        // LinkedIn doesn't support refresh tokens in standard OAuth flow
        // User needs to re-authenticate
        return null;
    }
    return data.access_token;
}
/**
 * Get LinkedIn person ID for user
 */
async function getLinkedInPersonId(userId) {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
        .from('user_social_connections')
        .select('platform_user_id')
        .eq('user_id', userId)
        .eq('platform', 'linkedin')
        .eq('is_active', true)
        .maybeSingle();
    if (error || !data) {
        return null;
    }
    return data.platform_user_id;
}
/**
 * Revoke LinkedIn connection
 */
async function revokeLinkedInAccess(userId) {
    const supabase = createServerSupabaseClient();
    const { error } = await supabase
        .from('user_social_connections')
        .update({
        is_active: false,
        updated_at: new Date().toISOString()
    })
        .eq('user_id', userId)
        .eq('platform', 'linkedin');
    if (error) {
        throw new Error(`Failed to revoke LinkedIn access: ${error.message}`);
    }
}
/**
 * Check if user has active LinkedIn connection
 */
async function hasLinkedInConnection(userId) {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
        .from('user_social_connections')
        .select('id')
        .eq('user_id', userId)
        .eq('platform', 'linkedin')
        .eq('is_active', true)
        .maybeSingle();
    if (error) {
        return false;
    }
    return !!data;
}
/**
 * Update last used timestamp
 */
async function updateLinkedInLastUsed(userId) {
    const supabase = createServerSupabaseClient();
    await supabase
        .from('user_social_connections')
        .update({
        last_used_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    })
        .eq('user_id', userId)
        .eq('platform', 'linkedin');
}

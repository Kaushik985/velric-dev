import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledAnonClient } from "@/lib/pooledAnonClient";
import { getPooledServiceClient } from "@/lib/pooledServiceClient";
import {
  sendSuccess,
  sendError,
  validateMethod,
  validateRequiredFields,
  validateEmail,
  validatePassword,
  handleApiError,
  HttpStatus,
  type ApiResponse,
} from "@/lib/apiResponse";

type LoginSuccessUser = {
  id: string;
  email: string;
  name: string;
  onboarded: boolean;
  created_at: string;
  survey_completed_at: string | null;
  profile_complete: boolean;
  is_recruiter: boolean;
  profile_image?: string | null;
  company?: string | null;
  company_approval_status?: string | null;
  company_role?: "creator" | "recruiter" | "manager" | "viewer" | null;
};

type LoginResponse = ApiResponse<{
  user: LoginSuccessUser;
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
}>;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<LoginResponse>
) {
  if (!validateMethod(req, res, ["POST"])) {
    return;
  }

  try {
    const body = req.body || {};
    const { email, password, googleAccessToken, googleRefreshToken, googleExpiresAt, company } = body;

    // Support both email/password and Google OAuth login
    const isGoogleLogin = !!googleAccessToken;

    if (!isGoogleLogin) {
      // Validate required fields for email/password login
      if (!validateRequiredFields(res, body, ["email", "password"])) {
        return;
      }
      if (!validateEmail(res, email)) {
        return;
      }
    } else {
      // Validate email for OAuth login
      if (!validateRequiredFields(res, body, ["email"])) {
        return;
      }
      if (!validateEmail(res, email)) {
        return;
      }
    }

    const supabase = getPooledAnonClient();
    const supabaseAdmin = getPooledServiceClient();

    let authUser;
    let authData: any = {};
    let profileData: any = null;

    if (isGoogleLogin) {
      // OAuth login: fetch user from database
      
      const { data: fetchedProfileData, error: profileError } = await supabase
        .from("users")
        .select("*")
        .eq("email", email.trim())
        .maybeSingle();

      if (profileError && profileError.code !== "PGRST116") {
        console.error("Error fetching user profile:", profileError);
        sendError(res, profileError.message || "Failed to fetch user profile", HttpStatus.INTERNAL_SERVER_ERROR);
        return;
      }

      if (!fetchedProfileData) {
        sendError(res, "User not found. Please sign up first.", HttpStatus.UNAUTHORIZED);
        return;
      }

      profileData = fetchedProfileData;

      // Update Google OAuth tokens if provided (store them for Google Calendar API access)
      if (googleAccessToken) {
        try {
          const expiresAtISO = googleExpiresAt ? new Date(googleExpiresAt).toISOString() : null;
          
          const updateData: any = {
            google_access_token: googleAccessToken,
            google_refresh_token: googleRefreshToken || null,
            google_token_expires_at: expiresAtISO,
          };
          
          // Also update company if provided and not already set
          if (company && !profileData?.company) {
            updateData.company = company;
          }
          
          const { error: tokenUpdateError } = await supabase
            .from('users')
            .update(updateData)
            .eq('id', profileData.id);

          if (tokenUpdateError) {
            // Log but don't fail if columns don't exist
            if (tokenUpdateError.message?.includes('column') || tokenUpdateError.code === '42703') {
              console.warn('[Login API] Google OAuth token columns not found:', tokenUpdateError.message);
            } else {
              console.error('[Login API] Could not store tokens:', tokenUpdateError);
            }
          } else if (company && !profileData?.company) {
            // Cascade company update to related tables if company was just set
            console.log('[Login API] Cascading company update to related tables...', { userId: profileData.id, company });
            
            try {
              // Update user_mission table
              const { error: userMissionError, count: userMissionCount } = await supabase
                .from("user_mission")
                .update({ company })
                .eq("user_id", profileData.id);
              
              console.log('[Login API] user_mission update result:', { error: userMissionError, count: userMissionCount });
              if (userMissionError && userMissionError.code !== '42703') {
                console.error('[Login API] Error updating user_mission:', userMissionError);
              }

              // Update mission_submissions table
              const { error: submissionsError, count: submissionsCount } = await supabase
                .from("mission_submissions")
                .update({ company })
                .eq("user_id", profileData.id);
              
              console.log('[Login API] mission_submissions update result:', { error: submissionsError, count: submissionsCount });
              if (submissionsError && submissionsError.code !== '42703') {
                console.error('[Login API] Error updating mission_submissions:', submissionsError);
              }

              // Update survey_responses table
              const { error: surveyError, count: surveyCount } = await supabase
                .from("survey_responses")
                .update({ company })
                .eq("user_id", profileData.id);
              
              console.log('[Login API] survey_responses update result:', { error: surveyError, count: surveyCount });
              if (surveyError && surveyError.code !== '42703') {
                console.error('[Login API] Error updating survey_responses:', surveyError);
              }
            } catch (cascadeError: any) {
              console.error('[Login API] Error during cascade update:', cascadeError);
              // Don't fail login if cascade update fails - log and continue
            }
          }
        } catch (tokenError: any) {
          console.error('[Login API] Error storing tokens:', tokenError);
        }
      }

      // Generate Supabase JWT token for OAuth login
      let jwtAccessToken: string | undefined;
      let jwtRefreshToken: string | undefined;

      if (!supabaseAdmin) {
        console.error('[Login API] Supabase admin client not configured');
        sendError(res, "Server configuration error. Please contact support.", HttpStatus.INTERNAL_SERVER_ERROR);
        return;
      }

      if (!supabase) {
        console.error('[Login API] Supabase client not initialized');
        sendError(res, "Server configuration error. Please contact support.", HttpStatus.INTERNAL_SERVER_ERROR);
        return;
      }

      try {
        // Find existing user in Supabase Auth by ID (login only - do not create)
        const { data: userData, error: getUserError } = await supabaseAdmin.auth.admin.getUserById(profileData.id);
        
        if (getUserError || !userData?.user) {
          sendError(
            res,
            "User not found in authentication system. Please sign up first.",
            HttpStatus.UNAUTHORIZED
          );
          return;
        }

        const supabaseAuthUser = userData.user;

        // Set password and sign in to get session
        const oauthPassword = `oauth_${supabaseAuthUser.id}_${Date.now()}`;
        const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
          supabaseAuthUser.id,
          { password: oauthPassword }
        );

        if (updateError) {
          throw updateError;
        }

        // Sign in to get JWT tokens
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: oauthPassword,
        });

        if (signInError || !signInData?.session) {
          throw signInError || new Error('Failed to generate session');
        }

        jwtAccessToken = signInData.session.access_token;
        jwtRefreshToken = signInData.session.refresh_token;
        if (signInData.session.expires_at) {
          authData.expires_in = signInData.session.expires_at - Math.floor(Date.now() / 1000);
        }
      } catch (authError: any) {
        console.error('[Login API] Error generating JWT token:', authError);
        sendError(
          res,
          `Failed to generate authentication token: ${authError?.message || 'Unknown error'}. Please try again.`,
          HttpStatus.INTERNAL_SERVER_ERROR
        );
        return;
      }

      // Create a mock auth user object for consistency
      authUser = {
        id: profileData.id,
        email: profileData.email,
        user_metadata: {
          name: profileData.name,
          is_recruiter: profileData.is_recruiter,
        },
        created_at: profileData.created_at,
      };

      // Use JWT token - fail if not generated (required for OAuth logins)
      if (!jwtAccessToken) {
        console.error('[Login API] Failed to generate JWT token for OAuth user after all attempts');
        sendError(res, "Failed to generate authentication token. Please try again.", HttpStatus.INTERNAL_SERVER_ERROR);
        return;
      }

      authData.session = {
        access_token: jwtAccessToken,
        refresh_token: jwtRefreshToken,
        expires_in: authData.expires_in, // Include expiration time
      };
    } else {
      // Email/password login: authenticate with Supabase Auth
      const {
        data: authDataResult,
        error: authError,
      } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError || !authDataResult.user) {
        const message = authError?.message || "Invalid email or password. Please try again.";
        sendError(res, message, HttpStatus.UNAUTHORIZED);
        return;
      }

      authUser = authDataResult.user;
      authData = authDataResult;

      // Calculate expiration time for email/password login
      if (authDataResult.session?.expires_at) {
        const expiresIn = authDataResult.session.expires_at - Math.floor(Date.now() / 1000);
        authData.expires_in = expiresIn;
      }

      // Fetch profile data for email/password login
      const { data: fetchedProfileData, error: profileError } = await supabase
        .from("users")
        .select("*")
        .eq("id", authUser.id)
        .single();

      if (profileError && profileError.code !== "PGRST116") {
        console.error("Error fetching user profile:", profileError);
        sendError(res, profileError.message || "Failed to fetch user profile", HttpStatus.INTERNAL_SERVER_ERROR);
        return;
      }

      profileData = fetchedProfileData;

      // Update company if provided and not already set
      if (company && !profileData?.company) {
        try {
          const { error: companyUpdateError } = await supabase
            .from('users')
            .update({ company })
            .eq('id', authUser.id);

          if (companyUpdateError) {
            if (companyUpdateError.message?.includes('column') || companyUpdateError.code === '42703') {
              console.warn('[Login API] Company column not found:', companyUpdateError.message);
            } else {
              console.error('[Login API] Could not update company:', companyUpdateError);
            }
          } else {
            // Cascade company update to related tables if company was just set
            console.log('[Login API] Cascading company update to related tables...', { userId: authUser.id, company });
            
            try {
              // Update user_mission table
              const { error: userMissionError, count: userMissionCount } = await supabase
                .from("user_mission")
                .update({ company })
                .eq("user_id", authUser.id);
              
              console.log('[Login API] user_mission update result:', { error: userMissionError, count: userMissionCount });
              if (userMissionError && userMissionError.code !== '42703') {
                console.error('[Login API] Error updating user_mission:', userMissionError);
              }

              // Update mission_submissions table
              const { error: submissionsError, count: submissionsCount } = await supabase
                .from("mission_submissions")
                .update({ company })
                .eq("user_id", authUser.id);
              
              console.log('[Login API] mission_submissions update result:', { error: submissionsError, count: submissionsCount });
              if (submissionsError && submissionsError.code !== '42703') {
                console.error('[Login API] Error updating mission_submissions:', submissionsError);
              }

              // Update survey_responses table
              const { error: surveyError, count: surveyCount } = await supabase
                .from("survey_responses")
                .update({ company })
                .eq("user_id", authUser.id);
              
              console.log('[Login API] survey_responses update result:', { error: surveyError, count: surveyCount });
              if (surveyError && surveyError.code !== '42703') {
                console.error('[Login API] Error updating survey_responses:', surveyError);
              }
            } catch (cascadeError: any) {
              console.error('[Login API] Error during cascade update:', cascadeError);
              // Don't fail login if cascade update fails - log and continue
            }
          }
        } catch (companyError: any) {
          console.error('[Login API] Error updating company:', companyError);
        }
      }
    }

    // IMPORTANT: Only use survey_completed_at if explicitly set in users table
    // Do NOT use survey_responses table as fallback - it gets updated on every step save
    // Survey completion is only confirmed when explicitly marked in users table by submit endpoint
    let surveyCompletedAt = profileData?.survey_completed_at ?? null;
    if (surveyCompletedAt === null) {
      console.log('[Login API] Survey not completed - survey_completed_at is null in users table');
    }

    const responseUser: LoginSuccessUser = {
      id: authUser.id,
      email: authUser.email ?? email.trim(),
      name:
        profileData?.name ||
        (authUser.user_metadata?.name as string | undefined) ||
        authUser.email?.split("@")[0] ||
        "",
      onboarded: profileData?.onboarded ?? (surveyCompletedAt !== null),
      created_at:
        profileData?.created_at || authUser.created_at || new Date().toISOString(),
      survey_completed_at: surveyCompletedAt,
      profile_complete: profileData?.profile_complete ?? false,
      is_recruiter:
        profileData?.is_recruiter ??
        Boolean(authUser.user_metadata?.is_recruiter) ??
        false,
      profile_image: profileData?.profile_image ?? null,
      company: profileData?.company ?? null,
      company_approval_status: profileData?.company_approval_status ?? null,
      company_role: profileData?.company_role ?? null,
    };
    
    // Ensure JWT tokens are available for both login types
    const accessToken = authData.session?.access_token || (authData as any)?.access_token;
    const refreshToken = authData.session?.refresh_token || (authData as any)?.refresh_token;
    const expiresIn = authData.expires_in || authData.session?.expires_in;

    if (!accessToken) {
      console.error('[Login API] No access token available in authData:', { 
        hasSession: !!authData.session,
        authDataKeys: Object.keys(authData)
      });
      sendError(res, "Failed to generate authentication token. Please try again.", HttpStatus.INTERNAL_SERVER_ERROR);
      return;
    }

    sendSuccess(
      res,
      undefined,
      HttpStatus.OK,
      "Login successful",
      {
        user: responseUser,
        access_token: accessToken, // JWT token for all login types
        refresh_token: refreshToken, // JWT refresh token
        expires_in: expiresIn, // Token expiration time in seconds (configured: 300 = 5 minutes)
      }
    );
  } catch (err: any) {
    handleApiError(res, err, "Failed to process login request");
  }
}



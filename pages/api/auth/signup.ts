import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledAnonClient } from "@/lib/pooledAnonClient";
import { getPooledServiceClient } from "@/lib/pooledServiceClient";
import { sendJoinRequestNotificationToAdmin } from "@/lib/emailService";
import { emitToUser } from "@/lib/socketServer";
import {
  sendSuccess,
  sendError,
  validateMethod,
  validateRequiredFields,
  validateEmail,
  handleApiError,
  HttpStatus,
  type ApiResponse,
} from "@/lib/apiResponse";

type SignupSuccessUser = {
  id: string;
  email: string;
  name: string;
  onboarded: boolean;
  created_at: string;
  survey_completed_at: string | null;
  profile_complete: boolean;
  is_recruiter: boolean;
  company_role?: "creator" | "recruiter" | "manager" | "viewer" | null;
};

type SignupResponse = ApiResponse<{
  user: SignupSuccessUser;
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
}>;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SignupResponse>
) {
  if (!validateMethod(req, res, ["POST"])) return;

  try {
    console.log("[Signup] ========== REQUEST START ==========");
    console.log("[Signup] Body keys:", Object.keys(req.body || {}));
    
    const body = req.body || {};
    const { name, email, isRecruiter, profileImage, oauthId, accessToken, refreshToken, expiresAt, password, company, accessCode, joinCompanyCode } = body;
    const isGoogleOAuth = !!oauthId;

    console.log("[Signup] Extracted fields:", { name, email, isRecruiter, isGoogleOAuth, hasPassword: !!password, company, hasAccessCode: !!accessCode, hasJoinCode: !!joinCompanyCode });

    // Validation
    if (!validateRequiredFields(res, body, ["name", "email"])) {
      console.log("[Signup] Validation failed: missing required fields");
      return;
    }
    if (!validateEmail(res, email)) {
      console.log("[Signup] Validation failed: invalid email");
      return;
    }
    if (typeof isRecruiter === "undefined") {
      console.log("[Signup] Validation failed: missing isRecruiter");
      sendError(res, "Missing required field: isRecruiter", HttpStatus.BAD_REQUEST);
      return;
    }
    if (!isGoogleOAuth && !password) {
      console.log("[Signup] Validation failed: missing password for email/password signup");
      sendError(res, "Password is required for email/password signup", HttpStatus.BAD_REQUEST);
      return;
    }

    // Validate access code for recruiters CREATING a company (not joining)
    let validAccessCodeData: any = null;
    let companyCodeForJoining: any = null;
    
    if (Boolean(isRecruiter) && !isGoogleOAuth) {
      // If joining a company, validate company code instead
      if (joinCompanyCode) {
        if (!/^\d{6}$/.test(String(joinCompanyCode).trim())) {
          console.log("[Signup] Validation failed: invalid company code for joining");
          sendError(res, "Invalid company code format", HttpStatus.BAD_REQUEST);
          return;
        }

        // Validate company code exists (query creator specifically, or any user with that code)
        const tempAdmin = getPooledServiceClient();
        const { data: companyUsers, error: companyError } = await tempAdmin
          .from('users')
          .select('id, company_code')
          .eq('company_code', String(joinCompanyCode).trim())
          .limit(1);

        if (companyError || !companyUsers || companyUsers.length === 0) {
          console.log("[Signup] Invalid company code:", joinCompanyCode, companyError);
          sendError(res, "Company code not found", HttpStatus.BAD_REQUEST);
          return;
        }

        companyCodeForJoining = companyUsers[0];
        console.log("[Signup] Company code validated for joining:", joinCompanyCode);
      } else if (accessCode) {
        // Creating a company - need access code
        if (!accessCode || !/^\d{6}$/.test(String(accessCode).trim())) {
          console.log("[Signup] Validation failed: missing or invalid access code for recruiter");
          sendError(res, "Valid 6-digit access code is required for recruiter signup", HttpStatus.BAD_REQUEST);
          return;
        }

        // Pre-validate the access code
        const tempAdmin = getPooledServiceClient();
        const { data: codeData, error: codeError } = await tempAdmin
          .from('recruiter_access_codes')
          .select('*')
          .eq('code', String(accessCode).trim())
          .eq('is_active', true)
          .single();

        if (codeError || !codeData) {
          console.log("[Signup] Invalid access code:", accessCode);
          sendError(res, "Invalid access code", HttpStatus.BAD_REQUEST);
          return;
        }

        // Check expiration
        if (codeData.expires_at && new Date(codeData.expires_at) < new Date()) {
          console.log("[Signup] Access code expired:", accessCode);
          sendError(res, "This access code has expired", HttpStatus.BAD_REQUEST);
          return;
        }

        // Check usage limit
        if (codeData.max_uses !== null && codeData.current_uses >= codeData.max_uses) {
          console.log("[Signup] Access code usage limit reached:", accessCode);
          sendError(res, "This access code has reached its usage limit", HttpStatus.BAD_REQUEST);
          return;
        }

        validAccessCodeData = codeData;
        console.log("[Signup] Access code validated successfully:", accessCode);
      }
    }
    
    console.log("[Signup] Checking Supabase clients...", { hasSupabase: true, hasAdmin: true });
    
    const supabase = getPooledAnonClient();
    const supabaseAdmin = getPooledServiceClient();

    // Check if user already exists in public.users
    console.log("[Signup] Checking if user exists in public.users...");
    const { data: existingUser, error: userCheckError } = await supabase
      .from("users")
      .select("id, email")
      .eq("email", email.trim())
      .maybeSingle();

    if (userCheckError) {
      console.error("[Signup] Error checking existing user:", userCheckError);
      throw userCheckError;
    }

    if (existingUser) {
      console.log("[Signup] User already exists:", existingUser.email);
      sendError(res, "User already exists", HttpStatus.BAD_REQUEST);
      return;
    }

    // Check if user exists in Supabase Auth
    console.log("[Signup] Checking Supabase Auth...");
    let existingAuthUser: any = null;
    
    try {
      const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
      
      if (listError) {
        console.error("[Signup] Error listing users:", listError);
        // Don't throw - try to create user anyway if not found in public.users
        console.warn("[Signup] Proceeding despite listUsers error");
      } else {
        existingAuthUser = users?.find(u => u.email === email.trim());
        console.log("[Signup] Auth user found:", !!existingAuthUser);
      }
    } catch (authListError) {
      console.error("[Signup] Exception during listUsers:", authListError);
      // Continue - we'll handle the error when creating the user
    }

    let authUserId: string;

    if (existingAuthUser) {
      // User exists in Auth but not in public.users - use existing auth user
      authUserId = existingAuthUser.id;
    } else {
      // Step 1: Create user in Supabase Auth (required for RLS)
      const createAuthOptions: any = {
        email: email.trim(),
        email_confirm: true,
        user_metadata: { name: name.trim(), full_name: name.trim(), is_recruiter: Boolean(isRecruiter) },
      };
      if (!isGoogleOAuth) createAuthOptions.password = password;

      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser(createAuthOptions);
      if (authError || !authData?.user) {
        // Check if error is due to duplicate email
        if (authError?.message?.includes("already registered") || authError?.message?.includes("already exists")) {
          sendError(res, "A user with this email address has already been registered", HttpStatus.BAD_REQUEST);
        } else {
          sendError(res, authError?.message || "Failed to create authentication user", HttpStatus.INTERNAL_SERVER_ERROR);
        }
        return;
      }
      authUserId = authData.user.id;
    }

    // Step 2: Create user in public.users table using auth.users.id (for RLS)
    console.log("[Signup] Creating user in public.users table...", { userId: authUserId });
    const userRecord: any = {
      id: authUserId,
      email: email.trim(),
      name: name.trim(),
      onboarded: false,
      is_recruiter: Boolean(isRecruiter),
      created_at: new Date().toISOString(),
      survey_completed_at: null,
      profile_complete: false,
      profile_image: profileImage || null,
    };

    // Add company field if provided (for partner tracking like MSM)
    if (company) {
      userRecord.company = company;
    }

    // Add company_code and company_role for recruiter
    if (Boolean(isRecruiter)) {
      if (companyCodeForJoining) {
        // Joining an existing company
        userRecord.company_code = companyCodeForJoining.company_code;
        userRecord.company_role = 'recruiter';
        userRecord.company_approval_status = 'pending';
        console.log("[Signup] Setting company_code for joining recruiter (pending approval):", companyCodeForJoining.company_code);
      } else if (validAccessCodeData) {
        // Creating a new company - generate a unique company code
        let companyCode: string;
        let isUnique = false;
        let attempts = 0;
        
        while (!isUnique && attempts < 10) {
          companyCode = String(Math.floor(Math.random() * 900000) + 100000); // Generate 6-digit number
          const { data: existingCode } = await supabaseAdmin
            .from('users')
            .select('company_code')
            .eq('company_code', companyCode)
            .maybeSingle();
          isUnique = !existingCode;
          attempts++;
        }
        
        if (isUnique && companyCode!) {
          userRecord.company_code = companyCode;
          userRecord.company_role = 'creator';
          userRecord.company_approval_status = 'approved';
          console.log("[Signup] Generated company_code for new recruiter:", companyCode);
          
          // Note: company_name will be populated from recruiter_survey_responses table
          // It gets set during the survey submission process, not during signup
        } else {
          console.warn("[Signup] Failed to generate unique company code after 10 attempts");
        }
      }
    }

    // Store Google OAuth data if provided (not returned in response)
    if (oauthId) userRecord.google_id = oauthId;
    if (accessToken) userRecord.google_access_token = accessToken;
    if (refreshToken) userRecord.google_refresh_token = refreshToken;
    if (expiresAt) userRecord.google_token_expires_at = new Date(expiresAt).toISOString();

    console.log("[Signup] Inserting user record:", { id: userRecord.id, email: userRecord.email, is_recruiter: userRecord.is_recruiter });
    const { data: userData, error: dbError } = await supabase
      .from("users")
      .insert([userRecord])
      .select()
      .single();

    if (dbError) {
      console.error("[Signup] Database error:", dbError);
      // Cleanup: delete auth user if public.users creation fails
      await supabaseAdmin.auth.admin.deleteUser(authUserId).catch(() => {});
      sendError(res, dbError.message || "Failed to create user record", HttpStatus.INTERNAL_SERVER_ERROR);
      return;
    }
    
    console.log("[Signup] User created in database:", userData?.id);

    // Notify company admin when a recruiter joins via company code
    if (Boolean(isRecruiter) && companyCodeForJoining && userData?.id) {
      try {
        const { data: creator } = await supabaseAdmin
          .from("users")
          .select("id, email, name, company")
          .eq("company_code", companyCodeForJoining.company_code)
          .eq("company_role", "creator")
          .eq("is_recruiter", true)
          .maybeSingle();

        if (creator?.email) {
          await sendJoinRequestNotificationToAdmin({
            adminEmail: creator.email,
            adminName: creator.name || "Admin",
            requesterName: name.trim(),
            requesterEmail: email.trim(),
            companyName: creator.company || "Your Company",
          });
          console.log("[Signup] Join-request notification sent to admin:", creator.email);

          // Real-time: notify the creator via Socket.IO
          emitToUser((res as any).socket?.server, creator.id, "new-join-request", {
            userId: userData.id,
            name: name.trim(),
            email: email.trim(),
          });
        }
      } catch (emailError) {
        console.error("[Signup] Error sending join-request email (non-fatal):", emailError);
      }
    }

    // Step 2.5: Create access code verification for recruiters
    if (Boolean(isRecruiter) && validAccessCodeData && userData?.id) {
      console.log("[Signup] Creating access code verification for recruiter...");
      try {
        const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
            req.socket.remoteAddress || null;
        const userAgent = req.headers['user-agent'] || null;

        // Create verification record
        await supabaseAdmin
          .from('recruiter_access_verifications')
          .insert({
            user_id: userData.id,
            access_code_id: validAccessCodeData.id,
            verified_at: new Date().toISOString(),
            ip_address: ipAddress,
            user_agent: userAgent
          });

        // Increment usage count
        await supabaseAdmin
          .from('recruiter_access_codes')
          .update({ current_uses: validAccessCodeData.current_uses + 1 })
          .eq('id', validAccessCodeData.id);

        console.log("[Signup] Access code verification created successfully");
      } catch (verificationError: any) {
        console.error("[Signup] Error creating access verification (non-fatal):", verificationError);
        // Don't fail signup if verification record fails - recruiter can verify later
      }
    }

    // Step 3: Cascade company update to related tables if company is provided
    if (company && userData?.id) {
      console.log("[Signup] Cascading company update to related tables...", { userId: userData.id, company });
      
      try {
        // Update user_mission table
        const { error: userMissionError, count: userMissionCount } = await supabase
          .from("user_mission")
          .update({ company })
          .eq("user_id", userData.id);
        
        console.log("[Signup] user_mission update result:", { error: userMissionError, count: userMissionCount });
        if (userMissionError && userMissionError.code !== '42703') {
          console.error("[Signup] Error updating user_mission:", userMissionError);
        }

        // Update mission_submissions table
        const { error: submissionsError, count: submissionsCount } = await supabase
          .from("mission_submissions")
          .update({ company })
          .eq("user_id", userData.id);
        
        console.log("[Signup] mission_submissions update result:", { error: submissionsError, count: submissionsCount });
        if (submissionsError && submissionsError.code !== '42703') {
          console.error("[Signup] Error updating mission_submissions:", submissionsError);
        }

        // Update survey_responses table
        const { error: surveyError, count: surveyCount } = await supabase
          .from("survey_responses")
          .update({ company })
          .eq("user_id", userData.id);
        
        console.log("[Signup] survey_responses update result:", { error: surveyError, count: surveyCount });
        if (surveyError && surveyError.code !== '42703') {
          console.error("[Signup] Error updating survey_responses:", surveyError);
        }
      } catch (cascadeError: any) {
        console.error("[Signup] Error during cascade update:", cascadeError);
        // Don't fail signup if cascade update fails - log and continue
      }
    } else {
      console.log("[Signup] Skipping cascade - company or userId missing:", { company, userId: userData?.id });
    }

    // Step 3: Generate Supabase JWT tokens
    console.log("[Signup] Generating JWT tokens...", { isGoogleOAuth });
    let jwtAccessToken: string | undefined;
    let jwtRefreshToken: string | undefined;
    let expiresIn: number | undefined;

    if (isGoogleOAuth) {
      console.log("[Signup] OAuth flow: setting temp password and signing in...");
      // For OAuth: set password then sign in
      const oauthPassword = `oauth_${authUserId}_${Date.now()}`;
      await supabaseAdmin.auth.admin.updateUserById(authUserId, { password: oauthPassword });
      const { data: session } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: oauthPassword,
      });
      if (session?.session) {
        jwtAccessToken = session.session.access_token;
        jwtRefreshToken = session.session.refresh_token;
        if (session.session.expires_at) {
          expiresIn = session.session.expires_at - Math.floor(Date.now() / 1000);
        }
      }
      console.log("[Signup] OAuth sign-in:", { hasAccessToken: !!jwtAccessToken });
    } else {
      console.log("[Signup] Email/password flow: signing in...");
      // For email/password: sign in directly
      const { data: session } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
      });
      if (session?.session) {
        jwtAccessToken = session.session.access_token;
        jwtRefreshToken = session.session.refresh_token;
        if (session.session.expires_at) {
          expiresIn = session.session.expires_at - Math.floor(Date.now() / 1000);
        }
      }
      console.log("[Signup] Email/password sign-in:", { hasAccessToken: !!jwtAccessToken });
    }

    // Return response with Supabase JWT tokens (not Google OAuth tokens)
    sendSuccess(
      res,
      undefined,
      HttpStatus.CREATED,
      "User created successfully",
      {
        user: {
          id: userData.id,
          email: userData.email,
          name: userData.name,
          onboarded: userData.onboarded || false,
          created_at: userData.created_at,
          survey_completed_at: userData.survey_completed_at || null,
          profile_complete: userData.profile_complete || false,
          is_recruiter: Boolean(isRecruiter),
          company_approval_status: userData.company_approval_status || null,
          company_role: userData.company_role || null,
        },
        access_token: jwtAccessToken,
        refresh_token: jwtRefreshToken,
        expires_in: expiresIn,
      }
    );
    console.log("[Signup] ========== REQUEST SUCCESS ==========");
  } catch (err: any) {
    console.error("[Signup] ========== REQUEST FAILED ==========");
    console.error("[Signup] Error type:", err?.constructor?.name);
    console.error("[Signup] Error message:", err?.message);
    console.error("[Signup] Error code:", err?.code);
    console.error("[Signup] Error status:", err?.status);
    console.error("[Signup] Full error:", JSON.stringify(err, null, 2));
    console.error("[Signup] Stack:", err?.stack);
    handleApiError(res, err, "Failed to create user account");
  }
}

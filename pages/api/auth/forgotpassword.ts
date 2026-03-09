import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledServiceClient } from "@/lib/pooledServiceClient";

type Response =
  | { success: true; message: string }
  | { success: false; error: string };

// 🔐 Supabase ADMIN (SERVER ONLY)
const supabaseAdmin = getPooledServiceClient();

function replaceRedirectTo(
  actionLink: string,
  newRedirectTo: string
) {
  const url = new URL(actionLink);

  // 1️⃣ Remove existing redirect_to
  url.searchParams.delete("redirect_to");

  // 2️⃣ Add your own redirect_to
  url.searchParams.append(
    "redirect_to",
    newRedirectTo
  );

  return url.toString();
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Response>
) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { email } = req.body;

    if (!email || typeof email !== "string") {
      return res.status(400).json({
        success: false,
        error: "Email is required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if user exists in users table
    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("email")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (userError) {
      return res.status(500).json({
        success: false,
        error: "Database error. Please try again later.",
      });
    }

    if (!userData) {
      return res.status(400).json({
        success: false,
        error: "No account found with this email address.",
      });
    }

    const baseUrl =
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_SITE_URL 

    const redirectTo = `${baseUrl}/resetpassword`;

    // 🔐 Generate Supabase recovery link
    const { data, error } =
      await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email: normalizedEmail,
    });

    if (error || !data?.properties?.action_link) {
      return res.status(500).json({
        success: false,
        error: "Failed to generate reset link",
      });
    }

    const resetLink = replaceRedirectTo(
      data.properties.action_link,
      redirectTo
    );

    // 📧 Brevo config
    const BREVO_API_KEY = process.env.BREVO_API_KEY;
    const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL;
    const SENDER_NAME = process.env.BREVO_SENDER_NAME || "Velric";

    if (!BREVO_API_KEY || !SENDER_EMAIL) {
      return res.status(500).json({
        success: false,
        error: "Email service not configured",
      });
    }

    // Calculate expiry time (1 hour from now)
    const expiryDate = new Date();
    expiryDate.setHours(expiryDate.getHours() + 1);
    const expiryTime = expiryDate.toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short'
    });

    // ✉️ Email HTML
    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
        <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5; padding: 20px;">
          <tr>
            <td align="center">
              <table role="presentation" style="max-width: 600px; width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Reset Your Password</h1>
                  </td>
                </tr>
                
                <!-- Content -->
                <tr>
                  <td style="padding: 40px 30px;">
                    <p style="margin: 0 0 20px 0; color: #333333; font-size: 16px; line-height: 1.6;">
                      Hello,
                    </p>
                    <p style="margin: 0 0 30px 0; color: #555555; font-size: 16px; line-height: 1.6;">
                      We received a request to reset your password for your Velric account. Click the button below to create a new password:
                    </p>
                    
                    <!-- Reset Button -->
                    <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 30px 0;">
                      <tr>
                        <td align="center" style="padding: 20px 0;">
                          <a href="${resetLink}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; padding: 16px 40px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4); transition: all 0.3s ease;">
                            Reset Password
                          </a>
                        </td>
                      </tr>
                    </table>
                    
                    <!-- Expiry Notice -->
                    <div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 16px; margin: 30px 0; border-radius: 4px;">
                      <p style="margin: 0; color: #856404; font-size: 14px; line-height: 1.5;">
                        <strong style="display: block; margin-bottom: 8px;">⏰ Link Expires:</strong>
                        <span style="font-size: 15px; font-weight: 600;">${expiryTime}</span>
                      </p>
        </div>
                    
                    <!-- Security Notice -->
                    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                      <p style="margin: 0 0 10px 0; color: #999999; font-size: 13px; line-height: 1.6;">
                        <strong style="color: #666666;">🔒 Security Notice:</strong>
                      </p>
                      <ul style="margin: 0; padding-left: 20px; color: #999999; font-size: 13px; line-height: 1.8;">
                        <li>This link will expire in <strong>1 hour</strong> and can only be used once</li>
                        <li>If you didn't request this password reset, please ignore this email</li>
                        <li>Your password will not change until you click the link above and create a new one</li>
                      </ul>
                    </div>
                  </td>
                </tr>
                
                <!-- Footer -->
                <tr>
                  <td style="background-color: #f8f9fa; padding: 25px 30px; text-align: center; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; color: #999999; font-size: 12px; line-height: 1.6;">
                      This is an automated email from <strong style="color: #667eea;">Velric</strong>. Please do not reply to this email.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    // 🚀 Send email via Brevo REST API
    const brevoRes = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": BREVO_API_KEY,
        },
        body: JSON.stringify({
          sender: {
            email: SENDER_EMAIL,
            name: SENDER_NAME,
          },
          to: [{ email: normalizedEmail }],
          subject: "Reset your password",
          htmlContent: emailHtml,
        }),
      }
    );

    if (!brevoRes.ok) {
      const err = await brevoRes.json();
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to send email",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Reset link has been sent to your email.",
      });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || "Unexpected error",
    });
  }
}

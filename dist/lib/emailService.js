"use strict";
/**
 * Email Service
 *
 * Handles sending verification codes and other emails to recruiters.
 * Currently logs to console in development. Can be extended with SendGrid, AWS SES, etc.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateVerificationCode = generateVerificationCode;
exports.sendVerificationCodeEmail = sendVerificationCodeEmail;
exports.sendInactivityWarningEmail = sendInactivityWarningEmail;
exports.sendEmail = sendEmail;
/**
 * Generate a random 6-digit verification code
 */
function generateVerificationCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
/**
 * Send verification code email via Brevo API
 */
async function sendVerificationCodeEmail(data) {
    const { recipientEmail, recipientName, verificationCode, expiresInMinutes } = data;
    // Get Brevo configuration
    const BREVO_API_KEY = process.env.BREVO_API_KEY;
    const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL;
    const SENDER_NAME = process.env.BREVO_SENDER_NAME || 'Velric';
    // In development without Brevo configured, log to console
    // if ((process.env.NODE_ENV === 'development' && !BREVO_API_KEY) || !process.env.EMAIL_SERVICE_ENABLED) {
    //   console.log('\n' + '='.repeat(60));
    //   console.log('📧 EMAIL VERIFICATION CODE');
    //   console.log('='.repeat(60));
    //   console.log(`To: ${recipientEmail}`);
    //   if (recipientName) console.log(`Name: ${recipientName}`);
    //   console.log(`\nYour Velric Recruiter Verification Code:\n`);
    //   console.log(`  ${verificationCode}`);
    //   console.log(`\nThis code expires in ${expiresInMinutes} minutes.`);
    //   console.log('='.repeat(60) + '\n');
    //   return {
    //     success: true,
    //     messageId: `dev-${Date.now()}`
    //   };
    // }
    // Send email via Brevo API
    if (!BREVO_API_KEY || !SENDER_EMAIL) {
        console.warn('Brevo API not configured. Email not sent.');
        return {
            success: false,
            error: 'Email service not configured'
        };
    }
    try {
        const emailHtml = generateVerificationEmailHtml(verificationCode, expiresInMinutes, recipientName);
        const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': BREVO_API_KEY,
            },
            body: JSON.stringify({
                sender: {
                    email: SENDER_EMAIL,
                    name: SENDER_NAME,
                },
                to: [{ email: recipientEmail, name: recipientName || recipientEmail }],
                subject: 'Verify Your Email - Velric Recruiter',
                htmlContent: emailHtml,
            }),
        });
        if (!brevoRes.ok) {
            const errorData = await brevoRes.json().catch(() => ({ message: 'Unknown error' }));
            console.error('Brevo API error:', errorData);
            return {
                success: false,
                error: errorData?.message || 'Failed to send email'
            };
        }
        const responseData = await brevoRes.json();
        return {
            success: true,
            messageId: responseData?.messageId || `brevo-${Date.now()}`
        };
    }
    catch (error) {
        console.error('Error sending verification email:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error sending email'
        };
    }
}
/**
 * Generate HTML email template for verification code
 */
function generateVerificationEmailHtml(code, expiresInMinutes, recipientName) {
    const greeting = recipientName ? `Hello ${recipientName},` : 'Hello,';
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta http-equiv="X-UA-Compatible" content="IE=edge">
      <title>Verify Your Email - Velric Recruiter</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse; border-spacing: 0; background-color: #f5f5f5;">
        <tr>
          <td style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                    🚀 Welcome to Velric Recruiter
                  </h1>
                </td>
              </tr>
              
              <!-- Content -->
              <tr>
                <td style="padding: 40px 30px;">
                  <p style="margin: 0 0 20px 0; color: #333333; font-size: 16px; line-height: 1.6;">
                    ${greeting}
                  </p>
                  
                  <p style="margin: 0 0 30px 0; color: #333333; font-size: 16px; line-height: 1.6;">
                    Thank you for joining Velric as a recruiter. To verify your work email address, please use the verification code below:
                  </p>
                  
                  <!-- OTP Code Box -->
                  <div style="background: linear-gradient(135deg, #f8f9ff 0%, #f0f4ff 100%); border: 2px solid #667eea; border-radius: 12px; padding: 30px; text-align: center; margin: 30px 0;">
                    <p style="margin: 0 0 15px 0; color: #667eea; font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">
                      Your Verification Code
                    </p>
                    <div style="font-size: 42px; font-weight: 700; color: #667eea; letter-spacing: 12px; font-family: 'Courier New', monospace; margin: 15px 0;">
                      ${code}
                    </div>
                    <p style="margin: 15px 0 0 0; color: #6b7280; font-size: 13px; line-height: 1.5;">
                      ⏰ This code expires in <strong style="color: #667eea;">${expiresInMinutes} minutes</strong>
                    </p>
                  </div>
                  
                  <p style="margin: 30px 0 20px 0; color: #333333; font-size: 16px; line-height: 1.6;">
                    Enter this code on the verification page to continue setting up your recruiter profile.
                  </p>
                  
                  <!-- Security Notice -->
                  <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0 0 10px 0; color: #999999; font-size: 13px; line-height: 1.6;">
                      <strong style="color: #666666;">🔒 Security Notice:</strong>
                    </p>
                    <ul style="margin: 0; padding-left: 20px; color: #999999; font-size: 13px; line-height: 1.8;">
                      <li>This code is valid for <strong>${expiresInMinutes} minutes</strong> only</li>
                      <li>Never share this code with anyone</li>
                      <li>If you didn't request this code, please ignore this email</li>
                    </ul>
                  </div>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f8f9fa; padding: 25px 30px; text-align: center; border-radius: 0 0 8px 8px; border-top: 1px solid #e0e0e0;">
                  <p style="margin: 0 0 10px 0; color: #999999; font-size: 12px; line-height: 1.6;">
                    This is an automated email from <strong style="color: #667eea;">Velric</strong>. Please do not reply to this email.
                  </p>
                  <p style="margin: 0; color: #999999; font-size: 12px; line-height: 1.6;">
                    © ${new Date().getFullYear()} Velric. All rights reserved.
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
}
/**
 * Generate plain text version of verification email
 */
function generateVerificationEmailText(code, expiresInMinutes) {
    return `
Welcome to Velric Recruiter!

To verify your work email address, please use the verification code below:

Verification Code: ${code}

This code expires in ${expiresInMinutes} minutes.

Enter this code on the verification page to continue setting up your recruiter profile.

Didn't request this code?
If you didn't request this verification code, you can safely ignore this email.

---
© ${new Date().getFullYear()} Velric. All rights reserved.
This is an automated email, please do not reply.
  `.trim();
}
/**
 * Send inactivity warning email (no mission completed in 14 days).
 * Uses same Brevo config as other transactional emails.
 */
async function sendInactivityWarningEmail(data) {
    const { recipientEmail, recipientName } = data;
    const BREVO_API_KEY = process.env.BREVO_API_KEY;
    const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL;
    const SENDER_NAME = process.env.BREVO_SENDER_NAME || 'Velric';
    if (!BREVO_API_KEY || !SENDER_EMAIL) {
        if (process.env.NODE_ENV === 'development') {
            console.log('[EMAIL] [DEV] Would send inactivity warning to:', recipientEmail);
            return { success: true, messageId: `dev-${Date.now()}` };
        }
        return { success: false, error: 'Email service not configured' };
    }
    try {
        const htmlContent = generateInactivityWarningEmailHtml(recipientName);
        const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': BREVO_API_KEY,
            },
            body: JSON.stringify({
                sender: { email: SENDER_EMAIL, name: SENDER_NAME },
                to: [{ email: recipientEmail, name: recipientName || recipientEmail }],
                subject: "We miss you 🚀 – come back and complete a mission",
                htmlContent,
            }),
        });
        if (!brevoRes.ok) {
            const errorData = await brevoRes.json().catch(() => ({ message: 'Unknown error' }));
            return { success: false, error: errorData?.message || 'Failed to send email' };
        }
        const responseData = await brevoRes.json();
        return { success: true, messageId: responseData?.messageId || `brevo-${Date.now()}` };
    }
    catch (error) {
        console.error('Error sending inactivity warning email:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error sending email',
        };
    }
}
function generateInactivityWarningEmailHtml(recipientName) {
    const url = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL || 'https://velric.com';
    const greeting = recipientName ? `Hi ${recipientName},` : 'Hi 👋';
    return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5;">
  <table role="presentation" style="width:100%;border-collapse:collapse;background:#f5f5f5;">
    <tr><td style="padding:40px 20px;">
      <table role="presentation" style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;box-shadow:0 2px 4px rgba(0,0,0,0.08);">
        <tr><td style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:32px 24px;text-align:center;border-radius:8px 8px 0 0;">
          <h1 style="margin:0;color:#fff;font-size:22px;font-weight:600;">We miss you 🚀</h1>
        </td></tr>
        <tr><td style="padding:32px 24px;">
          <h3 style="margin:0 0 16px;color:#333;">${greeting}</h3>
          <p style="margin:0 0 16px;color:#333;font-size:16px;line-height:1.6;">We noticed you haven't completed any missions in the last 14 days.</p>
          <p style="margin:0 0 24px;color:#333;font-size:16px;line-height:1.6;">Jump back in and continue your journey!</p>
          <a href="${url}/dashboard" style="display:inline-block;background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:#fff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:600;">Go to Dashboard</a>
        </td></tr>
        <tr><td style="background:#f8f9fa;padding:20px 24px;text-align:center;border-radius:0 0 8px 8px;border-top:1px solid #eee;">
          <p style="margin:0;color:#6b7280;font-size:12px;">This is an automated message from Velric.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
/**
 * Send a generic email
 * Placeholder for future email functionality
 */
async function sendEmail(data) {
    const { recipientEmail, subject, body } = data;
    if (process.env.NODE_ENV === 'development' || !process.env.EMAIL_SERVICE_ENABLED) {
        console.log('\n' + '='.repeat(60));
        console.log('📧 EMAIL');
        console.log('='.repeat(60));
        console.log(`To: ${recipientEmail}`);
        console.log(`Subject: ${subject}`);
        console.log(`\nBody:\n${body}`);
        console.log('='.repeat(60) + '\n');
        return {
            success: true,
            messageId: `dev-${Date.now()}`
        };
    }
    console.warn('Email service not configured for production environment');
    return {
        success: false,
        error: 'Email service not configured'
    };
}

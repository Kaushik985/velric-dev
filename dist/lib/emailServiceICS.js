"use strict";
/**
 * Email Service for Interview Requests with ICS Calendar Files
 * Sends calendar invites with Zoom/Google Meet links and ICS attachments
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendInterviewAcceptanceEmail = sendInterviewAcceptanceEmail;
exports.sendInterviewRequestEmail = sendInterviewRequestEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const googleCalendar_1 = require("./googleCalendar");
/**
 * Get configured email transporter
 */
function getEmailTransporter() {
    // Check if email credentials are configured
    if (!process.env.BREVO_API_KEY && !process.env.EMAIL_USER) {
        console.warn('[EMAIL] Email credentials not configured. Set BREVO_API_KEY or EMAIL_USER/EMAIL_PASSWORD in .env.local');
        // Fallback to console logging in development
        if (process.env.NODE_ENV === 'development') {
            return {
                sendMail: async (options) => {
                    console.log('[EMAIL] [DEV MODE - NO CREDENTIALS] Would send email:', {
                        from: options.from,
                        to: options.to,
                        cc: options.cc,
                        subject: options.subject,
                        attachments: options.attachments?.map((a) => ({
                            filename: a.filename,
                            size: a.content?.length || 0,
                        })) || [],
                    });
                    return { messageId: `dev-${Date.now()}` };
                },
            };
        }
        throw new Error('Email service not configured. Please set BREVO_API_KEY in .env.local');
    }
    // Use Brevo if API key is configured
    if (process.env.BREVO_API_KEY) {
        const apiKey = (process.env.BREVO_API_KEY || '').trim();
        const senderEmail = (process.env.BREVO_SENDER_EMAIL || '').trim();
        console.log('[EMAIL] Configuring Brevo SMTP transporter:', {
            host: 'smtp-relay.brevo.com',
            port: 587,
            user: senderEmail,
            hasApiKey: !!apiKey,
            apiKeyLength: apiKey.length,
        });
        // Brevo SMTP: username is empty, password is the API key
        // OR username is the sender email, password is the API key
        return nodemailer_1.default.createTransport({
            host: 'smtp-relay.brevo.com',
            port: 587,
            secure: false, // TLS
            auth: {
                // Try empty username with API key as password
                user: senderEmail || '',
                pass: apiKey,
            },
            logger: true,
            debug: process.env.NODE_ENV === 'development',
        });
    }
    // Fallback to Gmail if configured
    if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
        return nodemailer_1.default.createTransport({
            host: process.env.EMAIL_HOST || 'smtp.gmail.com',
            port: parseInt(process.env.EMAIL_PORT || '587', 10),
            secure: process.env.EMAIL_SECURE === 'true',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASSWORD,
            },
        });
    }
    // Fallback to console logging in development
    if (process.env.NODE_ENV === 'development') {
        return {
            sendMail: async (options) => {
                console.log('[EMAIL] [DEV MODE] Would send email:', {
                    to: options.to,
                    subject: options.subject,
                    attachments: options.attachments?.length || 0,
                });
                return { messageId: `dev-${Date.now()}` };
            },
        };
    }
    throw new Error('Email service not configured');
}
/**
 * Send interview request acceptance email with ICS calendar file
 */
async function sendInterviewAcceptanceEmail(params) {
    try {
        const transporter = getEmailTransporter();
        // Calculate end time for ICS file
        const startDateTime = new Date(`${params.preferredDate}T${params.startTime}:00`);
        const endDateTime = new Date(`${params.preferredDate}T${params.endTime}:00`);
        // Generate ICS file content
        const icsContent = (0, googleCalendar_1.generateICSFile)({
            summary: `${params.interviewType} Interview - ${params.recruiterName}`,
            description: `${params.context}${params.message ? `\n\nAdditional Notes:\n${params.message}` : ''}\n\nMeeting Link: ${params.meetLink}`,
            startTime: startDateTime.toISOString(),
            endTime: endDateTime.toISOString(),
            organizerEmail: params.recruiterEmail,
            attendeeEmails: [params.candidateEmail, params.recruiterEmail],
            meetLink: params.meetLink,
            location: 'Virtual Meeting',
        });
        // Format date and time for email display
        const formattedDate = startDateTime.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
        const formattedTime = startDateTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
        // HTML email template
        const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; color: white; text-align: center;">
          <h1 style="margin: 0; font-size: 28px;">Interview Scheduled ✓</h1>
          <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.95;">Your ${params.interviewType} Interview</p>
        </div>

        <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0; border-top: none;">
          <p style="color: #333; font-size: 16px; margin-top: 0;">
            Hi <strong>${params.candidateName}</strong>,
          </p>

          <p style="color: #666; font-size: 14px; line-height: 1.6;">
            Great news! Your ${params.interviewType} interview has been scheduled. Here are the details:
          </p>

          <!-- Interview Details Card -->
          <div style="background-color: white; border-left: 4px solid #667eea; padding: 20px; margin: 20px 0; border-radius: 5px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600; width: 30%;">Interviewer:</td>
                <td style="padding: 10px 0; color: #333;">${params.recruiterName}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Interview Type:</td>
                <td style="padding: 10px 0; color: #333;">${params.interviewType}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Date:</td>
                <td style="padding: 10px 0; color: #333;">${formattedDate}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Time:</td>
                <td style="padding: 10px 0; color: #333;">${formattedTime} (${params.timezone})</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Duration:</td>
                <td style="padding: 10px 0; color: #333;">1 hour</td>
              </tr>
            </table>
          </div>

          <!-- Meeting Link Section -->
          <div style="background-color: #e3f2fd; border-radius: 5px; padding: 15px; margin: 20px 0;">
            <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Meeting Link:</p>
            <a href="${params.meetLink}" style="display: inline-block; background-color: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: 600; font-size: 14px;">
              Join Meeting
            </a>
          </div>

          <!-- Context Section (if available) -->
          ${params.context ? `
            <div style="background-color: #f5f5f5; border-radius: 5px; padding: 15px; margin: 20px 0;">
              <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Interview Context:</p>
              <p style="color: #333; font-size: 13px; margin: 0; line-height: 1.5;">${params.context}</p>
            </div>
          ` : ''}

          <!-- Additional Notes Section (if available) -->
          ${params.message ? `
            <div style="background-color: #fff3e0; border-radius: 5px; padding: 15px; margin: 20px 0; border-left: 4px solid #ff9800;">
              <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Additional Notes:</p>
              <p style="color: #333; font-size: 13px; margin: 0; line-height: 1.5;">${params.message}</p>
            </div>
          ` : ''}

          <!-- Instructions -->
          <div style="background-color: #f0f4f8; border-radius: 5px; padding: 15px; margin: 20px 0;">
            <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Important:</p>
            <ul style="color: #333; font-size: 13px; margin: 0; padding-left: 20px; line-height: 1.8;">
              <li>Add this event to your calendar using the attached <strong>.ics file</strong></li>
              <li>Join the meeting 5 minutes early</li>
              <li>Ensure your camera and microphone are working</li>
              <li>Find a quiet location for the interview</li>
            </ul>
          </div>

          <!-- Calendar Download -->
          <div style="text-align: center; margin: 20px 0;">
            <p style="color: #666; font-size: 13px; margin-bottom: 10px;">
              The meeting invitation is attached as a .ics file. You can:
            </p>
            <ul style="list-style: none; padding: 0; color: #666; font-size: 13px;">
              <li>✓ Add directly to Google Calendar</li>
              <li>✓ Add directly to Outlook Calendar</li>
              <li>✓ Add directly to Apple Calendar</li>
              <li>✓ Add to any calendar application</li>
            </ul>
          </div>

          <!-- Footer -->
          <p style="color: #999; font-size: 12px; margin: 30px 0 0 0; text-align: center; border-top: 1px solid #e0e0e0; padding-top: 20px;">
            Questions? Reply to this email or contact ${params.recruiterEmail}
          </p>
        </div>
      </div>
    `;
        // Plain text version
        const textContent = `
Interview Scheduled

Hi ${params.candidateName},

Your ${params.interviewType} interview has been confirmed.

Interview Details:
- Interviewer: ${params.recruiterName}
- Interview Type: ${params.interviewType}
- Date: ${formattedDate}
- Time: ${formattedTime} (${params.timezone})

Context: ${params.context}

Meeting Link: ${params.meetLink}

${params.message ? `Additional Notes:\n${params.message}\n` : ''}

Please add this event to your calendar using the attached .ics file. You can use this with Google Calendar, Outlook, Apple Calendar, or any other calendar application.

Important:
- Join 5 minutes early
- Ensure your camera and microphone work
- Find a quiet location

If you have questions, please reply to this email or contact ${params.recruiterEmail}.
    `.trim();
        // Send email with ICS attachment
        const mailOptions = {
            from: process.env.EMAIL_FROM || process.env.BREVO_SENDER_EMAIL || process.env.EMAIL_USER,
            to: params.candidateEmail,
            cc: params.recruiterEmail,
            subject: `Interview Scheduled: ${params.interviewType} Interview with ${params.recruiterName}`,
            html: htmlContent,
            text: textContent,
            attachments: [
                {
                    filename: `interview-${Date.now()}.ics`,
                    content: icsContent,
                    contentType: 'text/calendar; charset=utf-8; method=REQUEST',
                },
            ],
        };
        console.log('[EMAIL] Sending interview acceptance email with options:', {
            from: mailOptions.from,
            to: mailOptions.to,
            cc: mailOptions.cc,
            subject: mailOptions.subject,
            attachments: mailOptions.attachments.length,
        });
        // Send email
        const result = await transporter.sendMail(mailOptions);
        console.log('[EMAIL] Interview acceptance email sent:', {
            to: params.candidateEmail,
            cc: params.recruiterEmail,
            messageId: result.messageId,
            interviewType: params.interviewType,
            date: params.preferredDate,
        });
        return {
            success: true,
            messageId: result.messageId,
        };
    }
    catch (error) {
        console.error('[EMAIL] Error sending interview acceptance email:', {
            message: error.message,
            code: error.code,
            response: error.response,
            command: error.command,
            email: params.candidateEmail,
        });
        return {
            success: false,
            error: error.message || 'Failed to send email',
        };
    }
}
/**
 * Send interview request (pending) email to candidate
 */
async function sendInterviewRequestEmail(params) {
    try {
        const transporter = getEmailTransporter();
        // Format date and time for email display
        const startDateTime = new Date(`${params.preferredDate}T${params.startTime}:00`);
        const formattedDate = startDateTime.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
        const formattedTime = startDateTime.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
        const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://velric.com'}/dashboard/interviews/${params.requestId}`;
        // HTML email template
        const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; color: white; text-align: center;">
          <h1 style="margin: 0; font-size: 28px;">Interview Request</h1>
          <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.95;">Awaiting Your Confirmation</p>
        </div>

        <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0; border-top: none;">
          <p style="color: #333; font-size: 16px; margin-top: 0;">
            Hi <strong>${params.candidateName}</strong>,
          </p>

          <p style="color: #666; font-size: 14px; line-height: 1.6;">
            <strong>${params.recruiterName}</strong> has invited you to a ${params.interviewType} interview. Please review the details and confirm your availability.
          </p>

          <!-- Interview Details Card -->
          <div style="background-color: white; border-left: 4px solid #667eea; padding: 20px; margin: 20px 0; border-radius: 5px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600; width: 30%;">Interviewer:</td>
                <td style="padding: 10px 0; color: #333;">${params.recruiterName}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Interview Type:</td>
                <td style="padding: 10px 0; color: #333;">${params.interviewType}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Proposed Date:</td>
                <td style="padding: 10px 0; color: #333;">${formattedDate}</td>
              </tr>
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Proposed Time:</td>
                <td style="padding: 10px 0; color: #333;">${formattedTime} (${params.timezone})</td>
              </tr>
            </table>
          </div>

          <!-- Context Section (if available) -->
          ${params.context ? `
            <div style="background-color: #f5f5f5; border-radius: 5px; padding: 15px; margin: 20px 0;">
              <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Interview Context:</p>
              <p style="color: #333; font-size: 13px; margin: 0; line-height: 1.5;">${params.context}</p>
            </div>
          ` : ''}

          <!-- Additional Notes Section (if available) -->
          ${params.message ? `
            <div style="background-color: #fff3e0; border-radius: 5px; padding: 15px; margin: 20px 0; border-left: 4px solid #ff9800;">
              <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Message from Interviewer:</p>
              <p style="color: #333; font-size: 13px; margin: 0; line-height: 1.5;">${params.message}</p>
            </div>
          ` : ''}

          <!-- Call to Action -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="${dashboardUrl}" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 32px; text-decoration: none; border-radius: 5px; font-weight: 600; font-size: 15px;">
              View & Respond to Interview Request
            </a>
          </div>

          <!-- Instructions -->
          <div style="background-color: #f0f4f8; border-radius: 5px; padding: 15px; margin: 20px 0;">
            <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Next Steps:</p>
            <ul style="color: #333; font-size: 13px; margin: 0; padding-left: 20px; line-height: 1.8;">
              <li>Review the interview details</li>
              <li>Confirm your availability on your dashboard</li>
              <li>You'll receive a calendar invite with Zoom link upon acceptance</li>
              <li>Prepare for the interview</li>
            </ul>
          </div>

          <!-- Footer -->
          <p style="color: #999; font-size: 12px; margin: 30px 0 0 0; text-align: center; border-top: 1px solid #e0e0e0; padding-top: 20px;">
            This is an automated message from Velric. Questions? Contact ${params.recruiterEmail}
          </p>
        </div>
      </div>
    `;
        // Plain text version
        const textContent = `
Interview Request

Hi ${params.candidateName},

${params.recruiterName} has invited you to a ${params.interviewType} interview.

Interview Details:
- Interviewer: ${params.recruiterName}
- Interview Type: ${params.interviewType}
- Proposed Date: ${formattedDate}
- Proposed Time: ${formattedTime} (${params.timezone})

Context: ${params.context}

${params.message ? `Message from Interviewer:\n${params.message}\n` : ''}

Please view and respond to this interview request on your dashboard: ${dashboardUrl}

Once you confirm your availability, you'll receive a calendar invite with the Zoom meeting link.

Contact ${params.recruiterEmail} if you have any questions.
    `.trim();
        // Send email
        const mailOptions = {
            from: process.env.EMAIL_FROM || process.env.BREVO_SENDER_EMAIL || process.env.EMAIL_USER,
            to: params.candidateEmail,
            subject: `Interview Request: ${params.interviewType} Interview with ${params.recruiterName}`,
            html: htmlContent,
            text: textContent,
        };
        const result = await transporter.sendMail(mailOptions);
        console.log('[EMAIL] Interview request email sent:', {
            to: params.candidateEmail,
            messageId: result.messageId,
            interviewType: params.interviewType,
            date: params.preferredDate,
        });
        return {
            success: true,
            messageId: result.messageId,
        };
    }
    catch (error) {
        console.error('[EMAIL] Error sending interview request email:', error);
        return {
            success: false,
            error: error.message || 'Failed to send email',
        };
    }
}

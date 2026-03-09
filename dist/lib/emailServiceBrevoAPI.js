"use strict";
/**
 * Email Service using Brevo Transactional Email API
 * Sends personalized emails to candidate and recruiter
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendInterviewAcceptanceEmailToCandidateViaAPI = sendInterviewAcceptanceEmailToCandidateViaAPI;
exports.sendInterviewAcceptanceEmailToRecruiterViaAPI = sendInterviewAcceptanceEmailToRecruiterViaAPI;
const googleCalendar_1 = require("./googleCalendar");
/**
 * Generate Google Calendar add event URL
 * Creates a URL that allows users to add the event directly to Google Calendar
 */
function generateGoogleCalendarURL(params) {
    // Format dates for Google Calendar URL (YYYYMMDDTHHmmssZ)
    const startDate = new Date(params.startTime);
    const endDate = new Date(params.endTime);
    const formatDate = (date) => {
        return date
            .toISOString()
            .replace(/[-:]/g, '')
            .replace(/\.\d{3}/, '');
    };
    const startFormatted = formatDate(startDate);
    const endFormatted = formatDate(endDate);
    // Build the URL with proper encoding
    const params_obj = {
        action: 'TEMPLATE',
        text: params.title,
        details: params.description,
        location: params.location || 'Virtual Meeting',
        dates: `${startFormatted}/${endFormatted}`,
    };
    const queryString = Object.entries(params_obj)
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&');
    return `https://calendar.google.com/calendar/u/0/r/eventedit?${queryString}`;
}
/**
 * Send email via Brevo API (reusable helper)
 */
async function sendEmailViaBrevoAPI(emailRequest) {
    try {
        const apiKey = (process.env.BREVO_API_KEY || '').trim();
        if (!apiKey) {
            if (process.env.NODE_ENV === 'development') {
                console.log('[EMAIL] [DEV MODE] Would send email:', {
                    to: emailRequest.to,
                    subject: emailRequest.subject,
                });
                return { success: true, messageId: `dev-${Date.now()}` };
            }
            return { success: false, error: 'Brevo API key not configured' };
        }
        const icsBase64 = Buffer.from(emailRequest.icsAttachmentContent).toString('base64');
        const requestBody = {
            sender: {
                name: emailRequest.senderName,
                email: process.env.BREVO_SENDER_EMAIL || 'noreply@velric.com',
            },
            to: [{ email: emailRequest.to }],
            subject: emailRequest.subject,
            htmlContent: emailRequest.htmlContent,
            textContent: emailRequest.textContent,
            attachment: [
                {
                    name: emailRequest.attachmentName,
                    content: icsBase64,
                    contentType: 'application/octet-stream',
                },
            ],
        };
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'api-key': apiKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
        });
        if (!response.ok) {
            const error = await response.text();
            console.error('[EMAIL] Brevo API error:', {
                status: response.status,
                statusText: response.statusText,
                error,
            });
            return {
                success: false,
                error: `Brevo API error: ${response.status} ${response.statusText}`,
            };
        }
        const result = await response.json();
        console.log('[EMAIL] Email sent successfully:', {
            to: emailRequest.to,
            messageId: result.messageId,
        });
        return { success: true, messageId: result.messageId };
    }
    catch (error) {
        console.error('[EMAIL] Error sending email via Brevo API:', error.message);
        return { success: false, error: error.message || 'Failed to send email' };
    }
}
/**
 * Send interview acceptance email to CANDIDATE
 */
async function sendInterviewAcceptanceEmailToCandidateViaAPI(params) {
    try {
        const startDateTime = new Date(`${params.preferredDate}T${params.startTime}:00`);
        const endDateTime = new Date(`${params.preferredDate}T${params.endTime}:00`);
        // Generate ICS file with unique UID for candidate
        const candidateUID = `${Date.now()}-candidate-${Math.random().toString(36).substr(2, 9)}@velric.com`;
        const icsContent = (0, googleCalendar_1.generateICSFile)({
            summary: `${params.interviewType} Interview - ${params.recruiterName}`,
            description: `${params.context}${params.message ? `\n\nAdditional Notes:\n${params.message}` : ''}\n\nMeeting Link: ${params.meetLink}`,
            startTime: startDateTime.toISOString(),
            endTime: endDateTime.toISOString(),
            organizerEmail: params.recruiterEmail,
            attendeeEmails: [params.candidateEmail],
            meetLink: params.meetLink,
            location: 'Virtual Meeting',
            uid: candidateUID,
        });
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
        // Generate Google Calendar URL
        const googleCalendarURL = generateGoogleCalendarURL({
            title: `${params.interviewType} Interview with ${params.recruiterName}`,
            description: `Interview scheduled with ${params.recruiterName}\n\n${params.context ? `Context: ${params.context}\n\n` : ''}Meeting Link: ${params.meetLink}${params.message ? `\n\nNotes: ${params.message}` : ''}`,
            startTime: startDateTime.toISOString(),
            endTime: endDateTime.toISOString(),
            location: 'Virtual Meeting',
        });
        // Email for CANDIDATE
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
            Congratulations! Your ${params.interviewType} interview with <strong>${params.recruiterName}</strong> has been scheduled. Here are the details:
          </p>

          <div style="background-color: white; border-left: 4px solid #667eea; padding: 20px; margin: 20px 0; border-radius: 5px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600; width: 40%;">Interview With:</td>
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
            </table>
          </div>

          <div style="background-color: #e3f2fd; border-radius: 5px; padding: 15px; margin: 20px 0;">
            <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Join Video Interview:</p>
            <a href="${params.meetLink}" style="display: inline-block; background-color: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: 600; font-size: 14px;">
              Join Meeting
            </a>
          </div>

          <div style="background-color: #fff3cd; border-radius: 5px; padding: 15px; margin: 20px 0;">
            <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Add to Calendar:</p>
            <a href="${googleCalendarURL}" style="display: inline-block; background-color: #4285f4; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: 600; font-size: 14px;">
              Add to Google Calendar
            </a>
          </div>

          ${params.context ? `
            <div style="background-color: #f5f5f5; border-radius: 5px; padding: 15px; margin: 20px 0;">
              <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Context:</p>
              <p style="color: #333; font-size: 13px; margin: 0; line-height: 1.5;">${params.context}</p>
            </div>
          ` : ''}

          <p style="color: #999; font-size: 12px; margin: 30px 0 0 0; text-align: center; border-top: 1px solid #e0e0e0; padding-top: 20px;">
            A calendar invite (.ics file) has been attached. Please add it to your calendar.
          </p>
        </div>
      </div>
    `;
        const textContent = `Interview Scheduled\n\nHi ${params.candidateName},\n\nYour ${params.interviewType} interview with ${params.recruiterName} has been confirmed.\n\nDetails:\n- Interview With: ${params.recruiterName}\n- Date: ${formattedDate}\n- Time: ${formattedTime} (${params.timezone})\n- Join Meeting: ${params.meetLink}`;
        return await sendEmailViaBrevoAPI({
            to: params.candidateEmail,
            subject: `Interview Scheduled: ${params.interviewType} Interview with ${params.recruiterName}`,
            htmlContent,
            textContent,
            icsAttachmentContent: icsContent,
            attachmentName: `interview-${Date.now()}.ics`,
            senderName: process.env.BREVO_SENDER_NAME || 'Velric',
        });
    }
    catch (error) {
        console.error('[EMAIL] Error preparing candidate email:', error.message);
        return { success: false, error: error.message || 'Failed to send email' };
    }
}
/**
 * Send interview acceptance email to RECRUITER
 */
async function sendInterviewAcceptanceEmailToRecruiterViaAPI(params) {
    try {
        const startDateTime = new Date(`${params.preferredDate}T${params.startTime}:00`);
        const endDateTime = new Date(`${params.preferredDate}T${params.endTime}:00`);
        // Generate ICS file with unique UID for recruiter
        // For recruiter-only events, add organizer as attendee for calendar client compatibility
        const recruiterUID = `${Date.now()}-recruiter-${Math.random().toString(36).substr(2, 9)}@velric.com`;
        const icsContent = (0, googleCalendar_1.generateICSFile)({
            summary: `${params.interviewType} Interview - ${params.candidateName}`,
            description: `Candidate: ${params.candidateName}\n${params.context}${params.message ? `\n\nNotes:\n${params.message}` : ''}\n\nMeeting Link: ${params.meetLink}`,
            startTime: startDateTime.toISOString(),
            endTime: endDateTime.toISOString(),
            organizerEmail: params.recruiterEmail,
            attendeeEmails: [],
            meetLink: params.meetLink,
            location: 'Virtual Meeting',
            uid: recruiterUID,
        });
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
        // Generate Google Calendar URL
        const googleCalendarURL = generateGoogleCalendarURL({
            title: `${params.interviewType} Interview - ${params.candidateName}`,
            description: `Candidate: ${params.candidateName}\nCandidate Email: ${params.candidateEmail}\n\n${params.context ? `Context: ${params.context}\n\n` : ''}Meeting Link: ${params.meetLink}${params.message ? `\n\nNotes: ${params.message}` : ''}`,
            startTime: startDateTime.toISOString(),
            endTime: endDateTime.toISOString(),
            location: 'Virtual Meeting',
        });
        // Email for RECRUITER
        const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; color: white; text-align: center;">
          <h1 style="margin: 0; font-size: 28px;">Interview Confirmed ✓</h1>
          <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.95;">Interview with ${params.candidateName}</p>
        </div>

        <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0; border-top: none;">
          <p style="color: #333; font-size: 16px; margin-top: 0;">
            Hi <strong>${params.recruiterName}</strong>,
          </p>

          <p style="color: #666; font-size: 14px; line-height: 1.6;">
            Great news! <strong>${params.candidateName}</strong> has accepted your ${params.interviewType} interview request. The interview has been scheduled with the following details:
          </p>

          <div style="background-color: white; border-left: 4px solid #667eea; padding: 20px; margin: 20px 0; border-radius: 5px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 10px 0; color: #666; font-weight: 600; width: 40%;">Candidate:</td>
                <td style="padding: 10px 0; color: #333;">${params.candidateName}</td>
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
                <td style="padding: 10px 0; color: #666; font-weight: 600;">Candidate Email:</td>
                <td style="padding: 10px 0; color: #333;">${params.candidateEmail}</td>
              </tr>
            </table>
          </div>

          <div style="background-color: #e3f2fd; border-radius: 5px; padding: 15px; margin: 20px 0;">
            <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Start Meeting:</p>
            <a href="${params.meetLink}" style="display: inline-block; background-color: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: 600; font-size: 14px;">
              Launch Meeting
            </a>
          </div>

          <div style="background-color: #fff3cd; border-radius: 5px; padding: 15px; margin: 20px 0;">
            <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Add to Calendar:</p>
            <a href="${googleCalendarURL}" style="display: inline-block; background-color: #4285f4; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: 600; font-size: 14px;">
              Add to Google Calendar
            </a>
          </div>

          ${params.context ? `
            <div style="background-color: #f5f5f5; border-radius: 5px; padding: 15px; margin: 20px 0;">
              <p style="color: #666; font-size: 12px; margin: 0 0 10px 0; font-weight: 600; text-transform: uppercase;">Context:</p>
              <p style="color: #333; font-size: 13px; margin: 0; line-height: 1.5;">${params.context}</p>
            </div>
          ` : ''}

          <p style="color: #999; font-size: 12px; margin: 30px 0 0 0; text-align: center; border-top: 1px solid #e0e0e0; padding-top: 20px;">
            A calendar invite (.ics file) has been attached. Please add it to your calendar.
          </p>
        </div>
      </div>
    `;
        const textContent = `Interview Confirmed\n\nHi ${params.recruiterName},\n\n${params.candidateName} has accepted your ${params.interviewType} interview request.\n\nDetails:\n- Candidate: ${params.candidateName}\n- Email: ${params.candidateEmail}\n- Date: ${formattedDate}\n- Time: ${formattedTime} (${params.timezone})\n- Start Meeting: ${params.meetLink}`;
        return await sendEmailViaBrevoAPI({
            to: params.recruiterEmail,
            subject: `Interview Confirmed: ${params.interviewType} Interview with ${params.candidateName}`,
            htmlContent,
            textContent,
            icsAttachmentContent: icsContent,
            attachmentName: `interview-${Date.now()}.ics`,
            senderName: process.env.BREVO_SENDER_NAME || 'Velric',
        });
    }
    catch (error) {
        console.error('[EMAIL] Error preparing recruiter email:', error.message);
        return { success: false, error: error.message || 'Failed to send email' };
    }
}

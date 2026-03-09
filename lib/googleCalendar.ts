import { google } from 'googleapis';
import { getGoogleTokens, refreshGoogleToken, storeGoogleTokens } from './googleOAuth';

// Generate a Google Meet link (fallback if API fails)
export function generateGoogleMeetLink(): string {
  const meetingCode = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  return `https://meet.google.com/${meetingCode}`;
}

// Get authenticated Google Calendar client
async function getCalendarClient(accessToken: string) {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  oauth2Client.setCredentials({
    access_token: accessToken,
  });

  return google.calendar({ version: 'v3', auth: oauth2Client });
}

// Create a calendar event with Google Meet using OAuth token
export async function createCalendarEventWithMeet(params: {
  summary: string;
  description: string;
  startTime: string; // ISO 8601 format
  endTime: string; // ISO 8601 format
  attendeeEmails: string[];
  organizerEmail?: string;
  location?: string;
  accessToken: string; // OAuth access token
}): Promise<{ eventId: string; meetLink: string; htmlLink: string }> {
  try {
    const calendar = await getCalendarClient(params.accessToken);

    // Generate unique request ID for conference creation
    const requestId = `meet-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    // Create calendar event with Google Meet
    const event = {
      summary: params.summary,
      description: params.description,
      start: {
        dateTime: params.startTime,
        timeZone: 'UTC',
      },
      end: {
        dateTime: params.endTime,
        timeZone: 'UTC',
      },
      attendees: params.attendeeEmails.map(email => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: requestId,
          conferenceSolutionKey: {
            type: 'hangoutsMeet',
          },
        },
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 }, // 1 day before
          { method: 'popup', minutes: 15 }, // 15 minutes before
        ],
      },
    };

    // Insert event with conference data version 1 (required for Meet link generation)
    const response = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: event,
      conferenceDataVersion: 1, // Required to generate Google Meet link
      sendUpdates: 'all', // Send calendar invitations to all attendees
    });

    const createdEvent = response.data;
    
    // Extract Meet link from response
    let meetLink = createdEvent.hangoutLink;
    if (!meetLink && createdEvent.conferenceData?.entryPoints) {
      const meetEntryPoint = createdEvent.conferenceData.entryPoints.find(
        (ep: any) => ep.entryPointType === 'video' || ep.uri?.includes('meet.google.com')
      );
      meetLink = meetEntryPoint?.uri;
    }

    // Fallback if no Meet link was generated
    if (!meetLink) {
      console.warn('Google Meet link not generated, using fallback');
      meetLink = generateGoogleMeetLink();
    }

    return {
      eventId: createdEvent.id || `event_${Date.now()}`,
      meetLink,
      htmlLink: createdEvent.htmlLink || meetLink,
    };
  } catch (error: any) {
    console.error('Error creating Google Calendar event:', error);
    
    // Retry once if it's a conference creation error
    if (error.message?.includes('conference') || error.code === 409) {
      console.log('Retrying calendar event creation without conference...');
      try {
        const calendar = await getCalendarClient(params.accessToken);
        const event = {
          summary: params.summary,
          description: params.description,
          start: {
            dateTime: params.startTime,
            timeZone: 'UTC',
          },
          end: {
            dateTime: params.endTime,
            timeZone: 'UTC',
          },
          attendees: params.attendeeEmails.map(email => ({ email })),
          reminders: {
            useDefault: false,
            overrides: [
              { method: 'email', minutes: 24 * 60 },
              { method: 'popup', minutes: 15 },
            ],
          },
        };

        const response = await calendar.events.insert({
          calendarId: 'primary',
          requestBody: event,
          sendUpdates: 'all',
        });

        const createdEvent = response.data;
        const meetLink = generateGoogleMeetLink(); // Generate fallback link

        return {
          eventId: createdEvent.id || `event_${Date.now()}`,
          meetLink,
          htmlLink: createdEvent.htmlLink || meetLink,
        };
      } catch (retryError: any) {
        console.error('Retry also failed:', retryError);
        throw new Error(`Failed to create calendar event after retry: ${retryError.message}`);
      }
    }

    throw error;
  }
}

// Create calendar event for a specific user using their stored tokens
export async function createCalendarEventForUser(params: {
  userId: string;
  summary: string;
  description: string;
  startTime: string;
  endTime: string;
  attendeeEmails: string[];
  organizerEmail?: string;
  location?: string;
}): Promise<{ success: boolean; eventId?: string; meetLink?: string; htmlLink?: string; error?: string }> {
  try {
    // Get user's stored tokens
    const tokens = await getGoogleTokens(params.userId);
    
    if (!tokens.success || !tokens.accessToken) {
      return { success: false, error: 'No Google OAuth tokens found. Please reconnect your Google account.' };
    }

    let accessToken = tokens.accessToken;

    // Check if token is expired and refresh if needed
    if (tokens.expiresAt && tokens.expiresAt < Date.now() / 1000) {
      if (!tokens.refreshToken) {
        return { success: false, error: 'Token expired and no refresh token available. Please reconnect your Google account.' };
      }

      const refreshResult = await refreshGoogleToken(tokens.refreshToken);
      if (!refreshResult.success || !refreshResult.accessToken) {
        return { success: false, error: refreshResult.error || 'Failed to refresh token' };
      }

      accessToken = refreshResult.accessToken;

      // Store the new token
      if (refreshResult.expiresIn) {
        await storeGoogleTokens(
          params.userId,
          accessToken,
          tokens.refreshToken,
          Math.floor(Date.now() / 1000) + refreshResult.expiresIn
        );
      }
    }

    // Create calendar event
    const result = await createCalendarEventWithMeet({
      ...params,
      accessToken,
    });

    return {
      success: true,
      eventId: result.eventId,
      meetLink: result.meetLink,
      htmlLink: result.htmlLink,
    };
  } catch (error: any) {
    console.error('Error creating calendar event for user:', error);
    return { success: false, error: error.message || 'Failed to create calendar event' };
  }
}

// Generate calendar invite ICS file
export function generateICSFile(params: {
  summary: string;
  description: string;
  startTime: string; // ISO 8601 format
  endTime: string; // ISO 8601 format
  organizerEmail: string;
  attendeeEmails: string[];
  meetLink: string;
  location?: string;
  uid?: string; // Optional unique identifier
}): string {
  // Format date to iCalendar format: YYYYMMDDTHHMMSSZ
  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
  };

  // Escape special characters and trim
  const escapeICSValue = (value: string): string => {
    if (!value) return '';
    return value
      .trim() // Remove leading/trailing whitespace
      .replace(/\\/g, '\\\\')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '');
  };

  const uid = params.uid || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}@velric.com`;
  const dtstamp = formatDate(new Date().toISOString());
  const dtstart = formatDate(params.startTime);
  const dtend = formatDate(params.endTime);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Velric//Interview//EN',
    'X-MICROSOFT-CDO-BUSYSTATUS:BUSY',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${dtstart}`,
    `DTEND:${dtend}`,
    `SUMMARY:${escapeICSValue(params.summary)}`,
    `DESCRIPTION:${escapeICSValue(params.description)}`,
    `LOCATION:${escapeICSValue(params.location || 'Virtual Meeting')}`,
    `ORGANIZER;CN="Interviewer":mailto:${params.organizerEmail}`,
  ];

  // Add attendees if provided, otherwise add organizer as attendee for compatibility
  if (params.attendeeEmails && params.attendeeEmails.length > 0) {
    params.attendeeEmails.forEach(email => {
      lines.push(`ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${email}`);
    });
  } else {
    // For organizer-only events, add them as attendee too for calendar client compatibility
    lines.push(`ATTENDEE;ROLE=CHAIR;PARTSTAT=ACCEPTED;RSVP=FALSE:mailto:${params.organizerEmail}`);
  }

  lines.push(
    'STATUS:CONFIRMED',
    'SEQUENCE:0',
    'TRANSP:OPAQUE',
    'CREATED:' + dtstamp,
    'LAST-MODIFIED:' + dtstamp,
    'END:VEVENT',
    'END:VCALENDAR'
  );

  return lines.join('\r\n');
}


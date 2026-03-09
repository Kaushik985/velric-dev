import { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { withAuth } from '@/lib/apiAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const candidateId = user.id;
    const { messageType, unreadOnly } = req.query;

    console.log(`[Candidate Inbox] Fetching messages for candidate: ${candidateId}`);

    const supabase = getPooledSupabaseClient();

    // Fetch inbox messages
    let inboxQuery = supabase
      .from('candidate_inbox_messages')
      .select('*')
      .eq('candidate_id', candidateId)
      .order('created_at', { ascending: false });

    // Apply filters for inbox messages
    if (messageType && messageType !== 'all') {
      inboxQuery = inboxQuery.eq('message_type', messageType);
    }

    if (unreadOnly === 'true') {
      inboxQuery = inboxQuery.eq('is_read', false);
    }

    const { data: inboxMessages, error: inboxError } = await inboxQuery;

    if (inboxError) {
      console.error('[Candidate Inbox] Error fetching inbox messages:', inboxError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch messages',
        details: inboxError.message,
      });
    }

    // Fetch interview requests (all statuses: pending, accepted, rejected, completed, cancelled)
    // Exclude no-show interviews (both "no-show" and "no-show-both")
    const { data: interviewRequests, error: interviewError } = await supabase
      .from('interview_requests')
      .select('*')
      .eq('candidate_id', candidateId)
      .not('interview_status', 'in', '("no-show","no-show-both","no-show-recruiter","no-show-candidate")')
      .order('created_at', { ascending: false });

    if (interviewError) {
      console.error('[Candidate Inbox] Error fetching interview requests:', interviewError);
      // Continue even if interview requests fail, just log the error
    }

    // Fetch recruiter details for each interview request
    const requestsWithRecruiterInfo = await Promise.all(
      (interviewRequests || []).map(async (request: any) => {
        const { data: recruiterData } = await supabase
          .from('users')
          .select('name, email, company, profile_image, bio, verification_status')
          .eq('id', request.recruiter_id)
          .single();

        return {
          ...request,
          recruiter_name: recruiterData?.name || null,
          recruiter_email: recruiterData?.email || null,
          recruiter_company: recruiterData?.company || null,
          recruiter_profile_image: recruiterData?.profile_image || null,
          recruiter_bio: recruiterData?.bio || null,
          recruiter_verification_status: recruiterData?.verification_status || null,
        };
      })
    );

    // Fetch job posting details for interview requests that have job_posting_id
    const jobPostingIds = requestsWithRecruiterInfo
      .map((r: any) => r.job_posting_id)
      .filter((id: any) => id !== null && id !== undefined);
    
    const jobPostingsMap = new Map();
    if (jobPostingIds.length > 0) {
      const { data: jobPostings, error: jobPostingError } = await supabase
        .from('job_postings')
        .select('id, job_title, job_description, department, location, employment_type, salary_range, required_skills, preferred_skills')
        .in('id', jobPostingIds);

      if (jobPostingError) {
        console.error('[Candidate Inbox] Error fetching job postings:', jobPostingError);
      } else {
        (jobPostings || []).forEach((jp: any) => {
          jobPostingsMap.set(jp.id, jp);
        });
      }
    }

    // Convert interview requests to inbox message format
    const interviewMessages = requestsWithRecruiterInfo.map((request: any) => {
      const statusText = request.status.charAt(0).toUpperCase() + request.status.slice(1);
      const jobPosting = request.job_posting_id ? jobPostingsMap.get(request.job_posting_id) : null;
      const title = `Interview Request - ${request.interview_type}`;
      let message = `Interview request for ${request.context || 'position'}`;
      
      if (request.preferred_date && request.preferred_time) {
        message += `\n\nScheduled for: ${request.preferred_date} at ${request.preferred_time}`;
      }
      
      if (request.message) {
        message += `\n\n${request.message}`;
      }
      
      message += `\n\nStatus: ${statusText}`;

      return {
        id: `interview_${request.id}`,
        candidate_id: candidateId,
        message_type: 'interview_request',
        title: title,
        message: message,
        recruiter_id: request.recruiter_id,
        recruiter_name: request.recruiter_name || null,
        recruiter_company: request.recruiter_company || null,
        recruiter_profile_image: request.recruiter_profile_image || null,
        recruiter_bio: request.recruiter_bio || null,
        recruiter_verification_status: request.recruiter_verification_status || null,
        decision_id: null,
        is_read: false,
        created_at: request.created_at,
        updated_at: request.updated_at || request.created_at,
        interview_request_details: {
          id: request.id,
          interview_type: request.interview_type,
          context: request.context,
          preferred_date: request.preferred_date,
          preferred_time: request.preferred_time,
          start_time: request.start_time,
          end_time: request.end_time,
          message: request.message,
          status: request.status,
          google_meet_link: request.google_meet_link,
          recruiter_timezone: request.recruiter_timezone,
          job_posting_id: request.job_posting_id,
          recruiter_profile: {
            name: request.recruiter_name || null,
            company: request.recruiter_company || null,
            profile_image: request.recruiter_profile_image || null,
            bio: request.recruiter_bio || null,
            verification_status: request.recruiter_verification_status || null,
          },
          job_posting: jobPosting ? {
            id: jobPosting.id,
            job_title: jobPosting.job_title,
            job_description: jobPosting.job_description,
            department: jobPosting.department,
            location: jobPosting.location,
            employment_type: jobPosting.employment_type,
            salary_range: jobPosting.salary_range,
            required_skills: jobPosting.required_skills,
            preferred_skills: jobPosting.preferred_skills,
          } : null,
        },
      };
    });

    // Filter interview messages by messageType if needed
    const filteredInterviewMessages = 
      (messageType && messageType !== 'all' && messageType !== 'interview_request') 
        ? [] 
        : interviewMessages;

    // Merge inbox messages and interview messages
    const allMessages = [
      ...(inboxMessages || []),
      ...filteredInterviewMessages,
    ];

    // Sort by created_at descending
    allMessages.sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();
      return dateB - dateA;
    });

    // Get unread count from inbox messages
    const { count: unreadCount } = await supabase
      .from('candidate_inbox_messages')
      .select('*', { count: 'exact', head: true })
      .eq('candidate_id', candidateId)
      .eq('is_read', false);

    // Count unread interview requests (pending status)
    const unreadInterviewCount = (interviewRequests || []).filter(
      (req: any) => req.status === 'pending'
    ).length;

    const totalUnreadCount = (unreadCount || 0) + unreadInterviewCount;

    console.log(`[Candidate Inbox] Found ${allMessages.length} total messages (${inboxMessages?.length || 0} inbox, ${interviewRequests?.length || 0} interviews), ${totalUnreadCount} unread`);

    return res.status(200).json({
      success: true,
      messages: allMessages,
      unreadCount: totalUnreadCount,
      total: allMessages.length,
    });
  } catch (error: any) {
    console.error('[Candidate Inbox] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error.message,
    });
  }
}

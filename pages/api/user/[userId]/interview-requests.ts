import { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { sendSuccess, handleApiError, validateMethod } from '@/lib/apiResponse';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!validateMethod(req, res, ['GET'])) return;

  try {
    const authUser = await withAuth(req, res);
    if (!authUser) return;

    const { userId } = req.query;
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ success: false, error: 'Invalid userId' });
    }

    const supabase = getPooledSupabaseClient();

    // Exclude no-show interviews from the history (both "no-show" and "no-show-both")
    const { data: interviews, error } = await supabase
      .from('interview_requests')
      .select(`
        *,
        job_posting:job_postings(job_title, department),
        recruiter:users!interview_requests_recruiter_id_fkey(name, company)
      `)
      .eq('candidate_id', userId)
      .not('interview_status', 'in', '("no-show","no-show-both")')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Format the data
    const formattedInterviews = interviews?.map(interview => ({
      ...interview,
      recruiter_name: interview.recruiter?.name,
      recruiter_company: interview.recruiter?.company,
      job_posting: interview.job_posting
    })) || [];

    sendSuccess(res, undefined, 200, undefined, { interviewRequests: formattedInterviews });
  } catch (err: any) {
    handleApiError(res, err, 'Failed to fetch interview requests');
  }
}

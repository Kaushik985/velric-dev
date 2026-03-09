import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { recruiterId } = req.query;

    if (!recruiterId || typeof recruiterId !== 'string') {
      return res.status(400).json({ error: 'Recruiter ID is required' });
    }

    // Get recruiter's company code
    const { data: recruiterData, error: recruiterError } = await supabase
      .from('users')
      .select('company_code, name, email')
      .eq('id', recruiterId)
      .single();

    if (recruiterError || !recruiterData?.company_code) {
      return res.status(400).json({
        success: false,
        error: 'Recruiter not found or no company assigned',
      });
    }

    // Get all users from same company
    const { data: companyMembers, error: membersError } = await supabase
      .from('users')
      .select('id, name, email, profile_image')
      .eq('company_code', recruiterData.company_code)
      .neq('id', recruiterId) // Exclude self
      .order('name', { ascending: true });

    if (membersError) {
      console.error('Error fetching company members:', membersError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch company members',
      });
    }

    res.status(200).json({
      success: true,
      members: companyMembers || [],
      companyCode: recruiterData.company_code,
    });
  } catch (error: any) {
    console.error('[COMPANY_MEMBERS] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error',
    });
  }
}

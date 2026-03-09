// pages/api/user/missions.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '@/lib/supabaseClient';
import { withAuth } from '@/lib/apiAuth';

interface GetUserMissionsResponse {
  missions: any[];
  success: boolean;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GetUserMissionsResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
      missions: []
    });
  }

  try {
    // Authenticate using token - get userId from token, not from query
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;
    const { status } = req.query;
    
    // Parse pagination from query params
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = Math.min(parseInt((req.query.limit as string) || '10', 10), 100);
    const offset = (page - 1) * limit;
    
    // Fetch user missions from user_mission table with pagination
    let query = supabase
      .from("user_mission")
      .select(`
        *,
        missions (*)
      `)
      .eq("user_id", userId);

    // Apply status filter if provided
    if (status && typeof status === 'string') {
      query = query.eq("status", status);
    }

    // Fetch paginated missions
    const { data: userMissions, error } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching user missions:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch missions',
        missions: []
      });
    }

    // Transform to mission format
    const missions = (userMissions || []).map((um: any) => ({
      id: um.mission_id || um.id,
      title: um.missions?.title || `Mission ${um.mission_id}`,
      description: um.missions?.description || '',
      status: um.status,
      mission_id: um.mission_id,
      user_id: um.user_id,
      started_at: um.started_at,
      completed_at: um.completed_at,
      submission_text: um.submission_text,
      task_two: um.task_two,
      task_three: um.task_three,
      task_four: um.task_four,
      ...um.missions,
    }));
    
    res.status(200).json({
      success: true,
      missions
    });
  } catch (error) {
    console.error('Error fetching user missions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch missions',
      missions: []
    });
  }
}
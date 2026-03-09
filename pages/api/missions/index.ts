// pages/api/missions/index.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { getAllMissions, StaticMission } from '@/data/staticMissions';
import { supabase } from '@/lib/supabaseClient';
import { cacheAside, CACHE_TTL, cacheValidators } from '@/lib/cache';

interface ApiResponse {
  missions?: StaticMission[];
  error?: string;
  success: boolean;
  source?: 'database' | 'static';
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
  res: NextApiResponse<ApiResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed'
    });
  }

  try {
    // Parse pagination from query params
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = Math.min(parseInt((req.query.limit as string) || '10', 10), 100);
    const offset = (page - 1) * limit;
    
    // Optional query param to force source
    const requestedSource = (req.query.source as string) || 'auto';
    
    // Create cache key based on pagination and source
    const cacheKey = `list:${page}:${limit}:${requestedSource}`;
    
    // Use cache-aside pattern for missions list
    const result = await cacheAside(
      'missions-list',
      cacheKey,
      async () => {
        let missions: StaticMission[] = [];
        let source: 'database' | 'static' = 'database';

        const tryDB = async () => {
          try {
            // Fetch paginated missions from database
            let query = supabase
              .from("missions")
              .select("*")
              .order("created_at", { ascending: false })
              .range(offset, offset + limit - 1);

            // Try to filter by status if column exists
            try {
              query = query.eq("status", "active");
            } catch (e) {
              // Status column might not exist, continue without filter
            }

            const { data: dbMissions, error: dbError } = await query;

            if (dbError) {
              console.warn('Database fetch failed:', dbError);
              return false;
            }

            if (Array.isArray(dbMissions) && dbMissions.length > 0) {
              // Transform to StaticMission format
              missions = dbMissions.map((mission: any): StaticMission => ({
                id: mission.id,
                title: mission.title,
                description: mission.description,
                field: mission.field || 'Technology',
                timeEstimate: mission.time_estimate,
                level: mission.level || undefined,
                category: mission.category,
                company: mission.company,
                context: mission.context,
                type: mission.type || undefined,
                language: mission.language || undefined,
                status: "suggested",
                skills: [],
                industries: [],
                tasks: [],
                objectives: [],
                resources: [],
                evaluationMetrics: [],
              }));
              source = 'database';
              return true;
            }
            return false;
          } catch (dbError) {
            console.warn('Database fetch failed, attempting fallback to static:', dbError);
            return false;
          }
        };

        if (requestedSource === 'database') {
          const ok = await tryDB();
          if (!ok) {
            return { missions: [], source: 'database' as const };
          }
        } else {
          const ok = await tryDB();
          if (!ok) {
            // Fallback to static
            const allStaticMissions = getAllMissions();
            missions = allStaticMissions.slice(offset, offset + limit);
            source = 'static';
          }
        }

        return { missions, source };
      },
      CACHE_TTL.MISSIONS_LIST,
      {
        // Validate cached data has missions array - if not, refetch from DB
        validator: (data) => data !== null && Array.isArray(data.missions),
      }
    );
    
    res.status(200).json({
      success: true,
      missions: result.missions,
      source: result.source
    });
  } catch (error) {
    console.error('Error fetching missions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch missions'
    });
  }
}
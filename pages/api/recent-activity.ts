import type { NextApiRequest, NextApiResponse } from "next";
import { generateMissionNumber } from "@/utils/missionNumber";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type Data = {
  success: boolean;
  activities?: any[];
  averageVelricScore?: number;
  lastMissionCompletedAt?: string | null;
  lastActivityAt?: string | null;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const supabaseClient = getPooledSupabaseClient();

    // Get today's start and end timestamps
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStart = today.toISOString();
    const todayEnd = new Date(today);
    todayEnd.setHours(23, 59, 59, 999);
    const todayEndISO = todayEnd.toISOString();

    // Query user_mission table for ALL missions to calculate average Velric score
    const { data: allUserMissions, error: allError } = await supabaseClient
      .from("user_mission")
      .select("velric_score")
      .eq("user_id", user.id)
      .not("velric_score", "is", null);

    // Query for the most recent completed/graded mission (kept for backwards compatibility)
    const { data: lastCompletedMission } = await supabaseClient
      .from("user_mission")
      .select("completed_at, updated_at")
      .eq("user_id", user.id)
      .in("status", ["completed", "graded"])
      .order("completed_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .single();

    const lastMissionCompletedAt =
      lastCompletedMission?.completed_at || lastCompletedMission?.updated_at || null;

    // New: query for the most recent mission activity of ANY status.
    // This is used by the dashboard "Last updated" timestamp.
    // Fetch recent missions and find the one with the latest activity timestamp
    // Also include completed_at to catch completion events
    const { data: recentMissions, error: lastActivityError } =
      await supabaseClient
        .from("user_mission")
        .select("created_at, updated_at, completed_at, status")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(10); // Get top 10 by updated_at to find the truly most recent

    if (lastActivityError && lastActivityError.code !== "PGRST116") {
      console.warn(
        "[Recent Activity API] lastActivityAt query error:",
        lastActivityError
      );
    }

    // Find the most recent activity timestamp (completed_at, updated_at, or created_at, whichever is later)
    let lastActivityAt: string | null = null;
    if (recentMissions && recentMissions.length > 0) {
      console.log("[Recent Activity API] Found", recentMissions.length, "recent missions for lastActivityAt");
      
      // For each mission, find the most recent timestamp among completed_at, updated_at, and created_at
      const activityTimestamps = recentMissions
        .map((m: any) => {
          const completed = m.completed_at ? new Date(m.completed_at).getTime() : 0;
          const updated = m.updated_at ? new Date(m.updated_at).getTime() : 0;
          const created = m.created_at ? new Date(m.created_at).getTime() : 0;
          const maxTs = Math.max(completed, updated, created);
          
          console.log(`[Recent Activity API] Mission ${m.status}: completed=${m.completed_at}, updated=${m.updated_at}, created=${m.created_at}, maxTs=${new Date(maxTs).toISOString()}`);
          
          return maxTs;
        })
        .filter((ts: number) => ts > 0);

      if (activityTimestamps.length > 0) {
        const mostRecentTimestamp = Math.max(...activityTimestamps);
        console.log("[Recent Activity API] Most recent timestamp:", new Date(mostRecentTimestamp).toISOString());
        
        // Find the mission with this timestamp
        const mostRecentMission = recentMissions.find((m: any) => {
          const completed = m.completed_at ? new Date(m.completed_at).getTime() : 0;
          const updated = m.updated_at ? new Date(m.updated_at).getTime() : 0;
          const created = m.created_at ? new Date(m.created_at).getTime() : 0;
          return Math.max(completed, updated, created) === mostRecentTimestamp;
        });

        if (mostRecentMission) {
          // Prefer completed_at, then updated_at, then created_at
          lastActivityAt = mostRecentMission.completed_at || mostRecentMission.updated_at || mostRecentMission.created_at;
          console.log("[Recent Activity API] Selected lastActivityAt:", lastActivityAt, "from mission status:", mostRecentMission.status);
        }
      }
    } else {
      console.log("[Recent Activity API] No recent missions found for lastActivityAt");
    }

    // Fetch total count for today's activities
    const { count: totalCount, error: countError } = await supabaseClient
      .from("user_mission")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", todayStart)
      .lte("created_at", todayEndISO);

    if (countError) {
      console.error("[Recent Activity API] Count error:", countError);
      return res.status(500).json({ success: false, error: countError.message });
    }
    // Parse pagination from query params
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = Math.min(parseInt((req.query.limit as string) || '10', 10), 100);
    const offset = (page - 1) * limit;

    // Query user_mission table for today's activities with pagination
    const { data: userMissions, error } = await supabaseClient
      .from("user_mission")
      .select("*")
      .eq("user_id", user.id)
      .gte("created_at", todayStart)
      .lte("created_at", todayEndISO)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error("[Recent Activity API] Error:", error);
      return res.status(500).json({ success: false, error: error.message });
    }

    // Calculate average Velric score from ALL missions (not just today)
    const velricScores = (allUserMissions || [])
      .map((m: any) => m.velric_score)
      .filter((score: any) => score !== null && score !== undefined && typeof score === 'number');
    
    const averageVelricScore = velricScores.length > 0
      ? velricScores.reduce((sum: number, score: number) => sum + score, 0) / velricScores.length
      : 0;

    // Format activities to match dashboard structure
    const activities = (userMissions || []).map((mission: any) => {
      // Generate unique mission number - handle null/undefined mission_id
      const missionId = mission.mission_id ? String(mission.mission_id) : null;
      const missionNumber = generateMissionNumber(missionId);
      const missionTitle = missionNumber;
      const createdDate = new Date(mission.created_at);
      const now = new Date();
      const diffMs = now.getTime() - createdDate.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffMinutes = Math.floor(diffMs / (1000 * 60));

      let timeAgo = "";
      if (diffHours > 0) {
        timeAgo = `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
      } else if (diffMinutes > 0) {
        timeAgo = `${diffMinutes} minute${diffMinutes > 1 ? "s" : ""} ago`;
      } else {
        timeAgo = "Just now";
      }

      // Determine activity name based on status
      let activityName = "";
      if (mission.status === "graded" || mission.status === "completed") {
        activityName = `Completed: ${missionTitle}`;
      } else if (mission.status === "submitted") {
        activityName = `Submitted: ${missionTitle}`;
      } else if (mission.status === "in_progress") {
        activityName = `Started: ${missionTitle}`;
      } else {
        activityName = missionTitle;
      }

      return {
        id: mission.id,
        name: activityName,
        score: mission.velric_score || null,
        timeAgo: timeAgo,
        status: mission.status,
        mission_id: mission.mission_id,
        mission_number: missionNumber,
      };
    });

    return res.status(200).json({
      success: true,
      activities,
      averageVelricScore: Math.round(averageVelricScore * 10) / 10, // Round to 1 decimal place
      lastMissionCompletedAt,
      lastActivityAt,
    });
  } catch (err: any) {
    console.error("[Recent Activity API] Unexpected error:", err);
    return res
      .status(500)
      .json({ success: false, error: err.message || "Server error" });
  }
}

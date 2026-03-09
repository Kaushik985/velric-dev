import { motion } from 'framer-motion';
import { 
  Clock, 
  Code2, 
  FileText, 
  Play, 
  CheckCircle2, 
  ChevronRight, 
  Terminal, 
  Activity,
  Sparkles
} from 'lucide-react';
import { StaticMission } from '@/data/staticMissions';
import { MutatedMission } from '@/types/blueprint';
import { isTechnicalMission } from '@/lib/missionHelpers';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// V3 mission summary (from /api/v3/missions)
interface V3MissionSummary {
  id: string;
  problem_id: string;
  status: string;
  challenge_title: string;
  challenge_difficulty: string;
  challenge_estimated_time_hours: string;
  starter_code_language: string;
  created_at: string;
  completed_at: string | null;
}

// Utility for clean class merging
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface UnifiedMissionCardProps {
  mission: StaticMission | MutatedMission | V3MissionSummary;
  onClick: () => void;
}

// Dark mode color palette maps
const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
  pending: { color: 'text-gray-400', bg: 'bg-white/10', label: 'Ready' },
  started: { color: 'text-orange-300', bg: 'bg-orange-500/20', label: 'In Progress' },
  in_progress: { color: 'text-orange-300', bg: 'bg-orange-500/20', label: 'In Progress' },
  active: { color: 'text-blue-300', bg: 'bg-blue-500/20', label: 'Active' },
  submitted: { color: 'text-blue-300', bg: 'bg-blue-500/20', label: 'Submitted' },
  graded: { color: 'text-green-300', bg: 'bg-green-500/20', label: 'Completed' },
  completed: { color: 'text-green-300', bg: 'bg-green-500/20', label: 'Completed' },
  abandoned: { color: 'text-gray-400', bg: 'bg-gray-500/20', label: 'Abandoned' },
  passed: { color: 'text-green-300', bg: 'bg-green-500/20', label: 'Passed' },
  failed: { color: 'text-red-300', bg: 'bg-red-500/20', label: 'Failed' },
};

const difficultyConfig: Record<string, { color: string }> = {
  Beginner: { color: 'bg-emerald-500' },
  beginner: { color: 'bg-emerald-500' },
  Intermediate: { color: 'bg-amber-500' },
  intermediate: { color: 'bg-amber-500' },
  Advanced: { color: 'bg-rose-500' },
  advanced: { color: 'bg-rose-500' },
};
// V3 difficulty can be "5/10", "7/10" etc - map by numeric part
function getDifficultyColor(diff: string): string {
  if (difficultyConfig[diff]) return difficultyConfig[diff].color;
  const match = String(diff).match(/(\d+)\/10/);
  const n = match ? parseInt(match[1], 10) : 5;
  if (n <= 3) return 'bg-emerald-500';
  if (n <= 6) return 'bg-amber-500';
  return 'bg-rose-500';
}

function isV3Mission(mission: StaticMission | MutatedMission | V3MissionSummary): mission is V3MissionSummary {
  return 'challenge_title' in mission;
}

export default function UnifiedMissionCard({ mission, onClick }: UnifiedMissionCardProps) {
  const isV3 = isV3Mission(mission);
  const isTechnical = isV3 || isTechnicalMission(mission);

  // Normalize data for V1, V2 (MutatedMission), or V3
  const title = isV3
    ? (mission as V3MissionSummary).challenge_title
    : mission.title;
  const description = isV3
    ? `AI-generated coding challenge • ${(mission as V3MissionSummary).starter_code_language}`
    : mission.description;
  const difficulty = isV3
    ? (mission as V3MissionSummary).challenge_difficulty
    : mission.difficulty;
  const status = mission.status;

  const category = isV3
    ? 'Coding'
    : isTechnical
      ? (mission as MutatedMission).category
      : (mission as StaticMission).field;

  const language = isV3
    ? (mission as V3MissionSummary).starter_code_language
    : isTechnical
      ? (mission as MutatedMission).language
      : undefined;

  const timeEstimate = isV3
    ? `${(mission as V3MissionSummary).challenge_estimated_time_hours}h`
    : isTechnical
      ? `${(mission as MutatedMission).time_limit_minutes || 45}m`
      : (mission as StaticMission).timeEstimate;

  const attemptCount = isTechnical && !isV3 ? (mission as MutatedMission).attempt_count : undefined;
  const sabotageType = isTechnical && !isV3 ? (mission as MutatedMission).sabotage_type : undefined;
  const createdAt = (mission as any).createdAt || (mission as any).created_at;
  const startedAt = (mission as any).startedAt || (mission as any).started_at;
  const completedAt = (mission as any).completedAt || (mission as any).completed_at;

  // Format relative time
  const getRelativeTime = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  const formatDateTime = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const relativeTime = completedAt ? getRelativeTime(completedAt) : '';

  // Determine Visual State
  const currentStatus = statusConfig[status || 'pending'] || statusConfig.pending;
  const currentDiffColor = getDifficultyColor(difficulty || '');
  
  const isCompleted = ['passed', 'failed', 'completed', 'graded', 'abandoned'].includes(status || '');
  const isActive = ['started', 'in_progress', 'active'].includes(status || '');

  // Dynamic Icon Choice
  const Icon = isActive ? Play : isCompleted ? CheckCircle2 : isV3 ? Sparkles : isTechnical ? Terminal : FileText;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      onClick={onClick}
      className={cn(
        "group relative flex flex-col p-5",
        "bg-[#1C1C1E]/80 backdrop-blur-md rounded-2xl border border-white/10",
        "cursor-pointer transition-all duration-300 ease-out",
        "hover:border-white/20 hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)]",
        isActive && "ring-1 ring-orange-500/20 border-orange-500/30 bg-orange-500/5"
      )}
    >
      {/* Top Row: Icon & Status */}
      <div className="flex items-start justify-between mb-4">
        <div className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
          isActive ? "bg-orange-500/20 text-orange-400" :
          isCompleted ? "bg-green-500/20 text-green-400" :
          "bg-white/10 text-gray-400 group-hover:bg-purple-500/20 group-hover:text-purple-400"
        )}>
          <Icon strokeWidth={2} className="w-5 h-5" />
        </div>

        <span className={cn(
          "px-2.5 py-1 rounded-full text-xs font-medium border",
          currentStatus.bg,
          currentStatus.color,
          "border-transparent"
        )}>
          {currentStatus.label}
        </span>
      </div>

      {/* Content Area */}
      <div className="flex-1 space-y-3">
        <h3 className="text-base font-semibold text-white leading-tight group-hover:text-purple-300">
          {title}
        </h3>
        <p className="text-sm text-gray-400 leading-relaxed">
          {description}
        </p>

        {/* Tags and Metadata Grid */}
        <div className="space-y-2">
          {/* Primary Info Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            {category && (
              <span className="inline-flex items-center gap-1 text-xs text-gray-300 bg-white/10 px-2.5 py-1 rounded-md capitalize font-medium">
                <Terminal className="w-3 h-3" />
                {category}
              </span>
            )}
            {sabotageType && (
              <span className="inline-flex items-center gap-1 text-xs text-orange-300 bg-orange-500/20 px-2.5 py-1 rounded-md capitalize font-medium border border-orange-500/30">
                <Activity className="w-3 h-3" />
                {sabotageType.replace('_', ' ')}
              </span>
            )}
            {language && (
              <span className="inline-flex items-center gap-1 text-xs text-blue-300 bg-blue-500/20 px-2.5 py-1 rounded-md font-medium border border-blue-500/30">
                <Code2 className="w-3 h-3" />
                <span className="font-mono uppercase tracking-wider">{language}</span>
              </span>
            )}
          </div>

          {/* Timestamps */}
          <div className="flex flex-col gap-1 text-xs text-gray-500">
            {createdAt && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-gray-400">Created:</span>
                <span>{formatDateTime(createdAt)}</span>
              </div>
            )}
            {startedAt && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-gray-400">Started:</span>
                <span>{formatDateTime(startedAt)}</span>
              </div>
            )}
            {completedAt && (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-gray-400">Completed:</span>
                <span>{formatDateTime(completedAt)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer / Metadata */}
      <div className="mt-4 flex items-center justify-between pt-4 border-t border-white/10 group-hover:border-white/20 transition-colors">

        {/* Left: Metadata Tags */}
        <div className="flex items-center gap-2 text-xs font-medium flex-wrap">
          {/* Difficulty Indicator */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/5 border border-white/10">
            <span className={cn("w-2 h-2 rounded-full", currentDiffColor)} />
            <span className="capitalize font-semibold text-gray-300">{difficulty}</span>
          </div>

          {/* Time Limit */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-blue-500/20 border border-blue-500/30">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span className="font-semibold text-blue-300">{timeEstimate}</span>
          </div>

          {/* Attempt Count - Always show for technical missions */}
          {attemptCount !== undefined && (
            <div className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border",
              attemptCount > 0
                ? "bg-orange-500/20 border-orange-500/30"
                : "bg-white/5 border-white/10"
            )}>
              <Activity className={cn(
                "w-3.5 h-3.5",
                attemptCount > 0 ? "text-orange-400" : "text-gray-400"
              )} />
              <span className={cn(
                "font-semibold",
                attemptCount > 0 ? "text-orange-300" : "text-gray-300"
              )}>
                {attemptCount} {attemptCount === 1 ? 'attempt' : 'attempts'}
              </span>
            </div>
          )}
        </div>

        {/* Right: Slide-in Arrow */}
        <div className="pl-2">
          <ChevronRight
            className="w-4 h-4 text-gray-600 transition-all duration-300 group-hover:text-purple-400 group-hover:translate-x-1"
          />
        </div>
      </div>
    </motion.div>
  );
}
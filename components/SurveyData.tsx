import { motion } from 'framer-motion';
import GlassCard from '@/components/ui/GlassCard';
import { 
  User, 
  GraduationCap, 
  Building, 
  Target, 
  Zap, 
  BookOpen,
  Code2,
  Calendar,
  Globe,
  Briefcase,
  FileText,
  Clock
} from 'lucide-react';

interface SurveyDataProps {
  surveyData?: {
    fullName?: string;
    educationLevel?: string;
    industry?: string;
    type?: string;
    level?: string;
    missionFocus?: string[];
    missionSubareas?: string[];
    strengthAreas?: string[];
    learningPreference?: string;
    programmingLanguages?: string[];
    yearOfGraduation?: number | string | null;
    joiningAvailability?: string;
    experienceSummary?: string;
    portfolio?: { url?: string; file?: string } | null;
    interviewAvailability?: { timezone?: string; timeSlots?: Array<{ day: string; startTime: string; endTime: string }> };
    logisticsPreferences?: {
      current_region?: string | null;
      legal_work_regions?: string[];
      sponsorship_consideration?: string | null;
      relocation_openness?: string | null;
      remote_work_international?: string | null;
    };
    platformConnections?: Record<string, string>;
  };
}

const formatArray = (arr: string[] | undefined): string => {
  if (!arr || !Array.isArray(arr) || arr.length === 0) return "Not specified";
  return arr.join(", ");
};

const formatPlatformConnections = (pc: Record<string, string> | undefined): string => {
  if (!pc || typeof pc !== "object") return "Not specified";
  const entries = Object.entries(pc).filter(([, v]) => v && typeof v === "string");
  if (entries.length === 0) return "Not specified";
  return entries.map(([k, v]) => `${k}: ${v}`).join("; ");
};

export default function SurveyData({ surveyData }: SurveyDataProps) {
  const data = surveyData || {};
  const ia = data.interviewAvailability;
  const lp = data.logisticsPreferences;
  const hasTimeSlots = ia?.timeSlots && ia.timeSlots.length > 0;

  const surveyItems = [
    { icon: User, title: "Full Name", value: data.fullName, color: "cyan" },
    { icon: GraduationCap, title: "Education Level", value: data.educationLevel?.replace(/_/g, " "), color: "purple" },
    { icon: Building, title: "Industry", value: data.industry, color: "green" },
    { icon: Target, title: "Type", value: data.type ? (data.type === "technical" ? "Technical" : "Non-Technical") : undefined, color: "orange" },
    { icon: Target, title: "Mission Focus", value: formatArray(data.missionFocus), color: "orange" },
    { icon: Target, title: "Sub-Areas", value: formatArray(data.missionSubareas), color: "orange" },
    { icon: Zap, title: "Level", value: data.level, color: "pink" },
    { icon: Zap, title: "Strength Areas", value: formatArray(data.strengthAreas), color: "pink" },
    { icon: Code2, title: "Programming Languages", value: formatArray(data.programmingLanguages), color: "cyan" },
    { icon: Code2, title: "Platform Connections", value: formatPlatformConnections(data.platformConnections), color: "cyan" },
    { icon: BookOpen, title: "Learning Preference", value: data.learningPreference?.replace(/-/g, " "), color: "blue" },
    { icon: GraduationCap, title: "Year of Graduation", value: data.yearOfGraduation ? String(data.yearOfGraduation) : undefined, color: "purple" },
    { icon: Calendar, title: "Joining Availability", value: data.joiningAvailability, color: "green" },
    { icon: FileText, title: "Experience Summary", value: data.experienceSummary, color: "blue" },
    { icon: Briefcase, title: "Portfolio", value: data.portfolio?.url || data.portfolio?.file, color: "green", isLink: true },
    { icon: Globe, title: "Timezone", value: ia?.timezone, color: "cyan" },
    { icon: Clock, title: "Available Slots", value: hasTimeSlots ? ia!.timeSlots!.map((s: any) => `${s.day} ${s.startTime}-${s.endTime}`).join("; ") : undefined, color: "purple" },
    { icon: Globe, title: "Current Region", value: lp?.current_region, color: "cyan" },
    { icon: Target, title: "Legal Work Regions", value: formatArray(lp?.legal_work_regions) !== "Not specified" ? formatArray(lp?.legal_work_regions) : undefined, color: "orange" },
    { icon: Building, title: "Sponsorship", value: lp?.sponsorship_consideration, color: "green" },
    { icon: Globe, title: "Relocation Openness", value: lp?.relocation_openness, color: "cyan" },
    { icon: Globe, title: "Remote Work International", value: lp?.remote_work_international, color: "cyan" },
  ];

  const getColorClasses = (color: string) => {
    const colorMap = {
      cyan: "from-cyan-500/20 to-cyan-600/20 border-cyan-500/30 text-cyan-400",
      purple: "from-purple-500/20 to-purple-600/20 border-purple-500/30 text-purple-400",
      green: "from-green-500/20 to-green-600/20 border-green-500/30 text-green-400",
      orange: "from-orange-500/20 to-orange-600/20 border-orange-500/30 text-orange-400",
      pink: "from-pink-500/20 to-pink-600/20 border-pink-500/30 text-pink-400",
      blue: "from-blue-500/20 to-blue-600/20 border-blue-500/30 text-blue-400"
    };
    return colorMap[color as keyof typeof colorMap] || colorMap.cyan;
  };

  return (
    <div className="space-y-6">
      
      {/* Survey Data Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {surveyItems.map((item, index) => {
          const IconComponent = item.icon;
          const colorClasses = getColorClasses(item.color);
          const displayValue = item.value || "Not specified";
          const isLink = "isLink" in item && item.isLink && typeof displayValue === "string" && (displayValue.startsWith("http") || displayValue.startsWith("https"));
          
          return (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.4 }}
            >
              <GlassCard className="p-6" glow={item.color as any}>
                <div className="flex flex-col space-y-2">
                  <h4 className="text-sm font-medium text-white/60 uppercase tracking-wide">
                    {item.title}
                  </h4>
                  {isLink ? (
                    <a
                      href={displayValue.startsWith("http") ? displayValue : `https://${displayValue}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-400 hover:text-cyan-300 underline break-all"
                    >
                      {displayValue}
                    </a>
                  ) : (
                    <p className="text-white font-medium break-words">
                      {displayValue}
                    </p>
                  )}
                </div>
              </GlassCard>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
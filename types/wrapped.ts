// Velric Wrapped - TypeScript Interfaces

export interface WrappedUser {
  name: string;
  memberSince: string;
  daysActive: number;
  monthsActive: number;
}

export interface WrappedOverview {
  totalMissions: number;
  velricScore: number;
  percentile: number;
  scoreGrowth: number;
  topPercentageGroup: string; // "Top 10%", "Top 25%", etc.
}

export interface DifficultyBreakdown {
  beginner: number;
  intermediate: number;
  advanced: number;
}

export interface WrappedMissions {
  v1Completed: number;
  v2Passed: number;
  v2Total: number;
  avgGrade: number;
  bestGrade: string;
  difficulties: DifficultyBreakdown;
  missionsPerDay: number;
}

export interface SkillItem {
  name: string;
  count: number;
}

export interface WrappedSkills {
  languages: SkillItem[];
  topSkills: SkillItem[];
  categories: string[];
  frameworks: string[];
  totalUniqueSkills: number;
}

export interface WrappedChallenges {
  passRate: number;
  avgAttempts: number;
  fastestCompletion: number; // minutes
  longestCompletion: number; // minutes
  totalHours: number;
}

export interface InterviewRatings {
  technical: number;
  communication: number;
  overall: number;
}

export interface WrappedInfluence {
  profileViews: number;
  interviewRequests: number;
  profileCompleteness: number;
  avgRating: number;
  ratings: InterviewRatings;
}

export interface TimeDistribution {
  morning: number; // 6am-12pm
  afternoon: number; // 12pm-6pm
  evening: number; // 6pm-10pm
  night: number; // 10pm-6am
}

export interface WeekdayWeekend {
  weekday: number;
  weekend: number;
}

export interface MonthData {
  month: string;
  count: number;
}

export interface WrappedRhythm {
  mostActiveMonth: MonthData;
  busiestDay: string; // "Monday", "Tuesday", etc.
  peakHour: string; // "9pm - 11pm"
  timeDistribution: TimeDistribution;
  weekdayVsWeekend: WeekdayWeekend;
}

export interface MonthlyScore {
  month: string;
  score: number;
  date: Date;
}

export interface ScoreJump {
  month: string;
  increase: number;
}

export interface WrappedJourney {
  startingScore: number;
  currentScore: number;
  growthPercentage: number;
  monthlyScores: MonthlyScore[];
  biggestJump: ScoreJump | null;
}

export interface WrappedArchetype {
  type: ArchetypeType;
  emoji: string;
  name: string;
  traits: string[];
  description: string;
}

export type ArchetypeType =
  | 'speedrunner'
  | 'perfectionist'
  | 'grinder'
  | 'polyglot'
  | 'debugger'
  | 'nightOwl'
  | 'climber'
  | 'elite'
  | 'learner'
  | 'recruiterMagnet';

export interface ArchetypeScores {
  speedrunner: number;
  perfectionist: number;
  grinder: number;
  polyglot: number;
  debugger: number;
  nightOwl: number;
  climber: number;
  elite: number;
  learner: number;
  recruiterMagnet: number;
}

export interface WrappedAnalysis {
  user: WrappedUser;
  overview: WrappedOverview;
  missions: WrappedMissions;
  skills: WrappedSkills;
  challenges: WrappedChallenges;
  influence: WrappedInfluence;
  rhythm: WrappedRhythm;
  journey: WrappedJourney;
  archetype: WrappedArchetype;
  generatedAt: string;
}

export interface WrappedResponse {
  success: boolean;
  data: WrappedAnalysis | null;
  error?: string;
  hasMinimumActivity: boolean;
}

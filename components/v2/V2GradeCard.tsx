/**
 * V2GradeCard Component
 * Displays detailed grade breakdown after mission completion
 */

import { motion } from 'framer-motion';
import {
  Clock,
  Target,
  AlertTriangle,
  CheckCircle,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Code,
  Zap,
  Shield,
  BookOpen,
  Plus,
  Minus
} from 'lucide-react';

interface V2GradeCardProps {
  grade: {
    finalScore: number;
    letterGrade: string;
    aiAnalysis: {
      codeQuality: number;
      efficiency: number;
      security: number;
      bestPractices: number;
      strengths: string[];
      improvements: string[];
    };
    feedback: string;
    penalties: {
      tabSwitch: number;
      attempts: number;
      time?: number;
    };
    velricScoreDelta: number;
  };
  testResults: { passed: number; total: number };
  timeTaken: number; // in seconds
  timeLimit: number; // in seconds
  attemptCount: number;
  missionStatus?: 'passed' | 'failed'; // Optional: to customize header text
}

const letterGradeColors: Record<string, string> = {
  'A+': 'text-green-400',
  'A': 'text-green-400',
  'A-': 'text-green-400',
  'B+': 'text-blue-400',
  'B': 'text-blue-400',
  'B-': 'text-blue-400',
  'C+': 'text-yellow-400',
  'C': 'text-yellow-400',
  'C-': 'text-yellow-400',
  'D+': 'text-orange-400',
  'D': 'text-orange-400',
  'D-': 'text-orange-400',
  'F': 'text-red-400',
};

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function ProgressBar({ value, max = 10, color = 'purple' }: { value: number; max?: number; color?: string }) {
  const percentage = (value / max) * 100;
  const colorClasses: Record<string, string> = {
    purple: 'bg-purple-600',
    green: 'bg-green-500',
    yellow: 'bg-yellow-500',
    red: 'bg-red-500',
    blue: 'bg-blue-500',
  };

  return (
    <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${percentage}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className={`h-full ${colorClasses[color] || colorClasses.purple} rounded-full`}
      />
    </div>
  );
}

export default function V2GradeCard({ grade, testResults, timeTaken, timeLimit, attemptCount, missionStatus }: V2GradeCardProps) {
  const letterGradeColor = letterGradeColors[grade.letterGrade] || letterGradeColors['C'];
  const timePercentage = Math.round((timeTaken / timeLimit) * 100);
  
  // Determine header text based on status or letter grade
  const headerText = missionStatus === 'passed' 
    ? 'Mission Complete!'
    : missionStatus === 'failed'
    ? 'Mission Results'
    : 'Your Results';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden"
    >
      {/* Header - Score Display */}
      <div className="p-8 text-center bg-[#0D0D0D]/50">
        <div className="flex items-center justify-center gap-3 mb-6">
          <Target className="w-8 h-8 text-purple-400" />
          <h2 className="text-2xl font-bold text-white">{headerText}</h2>
        </div>

        <div className="inline-flex items-center gap-4 mb-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-left"
          >
            <p className="text-5xl font-bold text-white">{grade.finalScore.toFixed(1)}</p>
            <p className="text-base text-gray-400">out of 10</p>
          </motion.div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4 p-6 border-t border-b border-white/10 bg-[#0D0D0D]/50">
        <div className="text-center">
          <p className="text-2xl font-bold text-white">{testResults.passed}/{testResults.total}</p>
          <p className="text-xs text-gray-400 mt-1">Tests Passed</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-white">{formatTime(timeTaken)}</p>
          <p className="text-xs text-gray-400 mt-1">Time ({timePercentage}%)</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-white">{attemptCount}</p>
          <p className="text-xs text-gray-400 mt-1">Attempt{attemptCount !== 1 ? 's' : ''}</p>
        </div>
        <div className="text-center">
          <p className={`text-2xl font-bold ${(grade.penalties?.tabSwitch ?? 0) > 0 ? 'text-yellow-400' : 'text-green-400'}`}>
            {Math.round(grade.penalties?.tabSwitch ?? 0)}%
          </p>
          <p className="text-xs text-gray-400 mt-1">Tab Penalty</p>
        </div>
      </div>

      {/* AI Analysis */}
      <div className="p-6 space-y-6">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-400" />
          AI Analysis
        </h3>

        {/* Score Breakdown */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-400 flex items-center gap-2">
                  <Code className="w-3.5 h-3.5" /> Code Quality
                </span>
                <span className="text-sm font-medium text-white">{(grade.aiAnalysis?.codeQuality ?? 0).toFixed(1)}/10</span>
              </div>
              <ProgressBar value={grade.aiAnalysis?.codeQuality ?? 0} color="purple" />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-400 flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5" /> Efficiency
                </span>
                <span className="text-sm font-medium text-white">{(grade.aiAnalysis?.efficiency ?? 0).toFixed(1)}/10</span>
              </div>
              <ProgressBar value={grade.aiAnalysis?.efficiency ?? 0} color="blue" />
            </div>
          </div>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-400 flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5" /> Security
                </span>
                <span className="text-sm font-medium text-white">{(grade.aiAnalysis?.security ?? 0).toFixed(1)}/10</span>
              </div>
              <ProgressBar value={grade.aiAnalysis?.security ?? 0} color="green" />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-400 flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5" /> Best Practices
                </span>
                <span className="text-sm font-medium text-white">{(grade.aiAnalysis?.bestPractices ?? 0).toFixed(1)}/10</span>
              </div>
              <ProgressBar value={grade.aiAnalysis?.bestPractices ?? 0} color="yellow" />
            </div>
          </div>
        </div>

        {/* Feedback */}
        {grade.feedback && (
          <div className="p-4 bg-[#0D0D0D]/50 border border-white/10 rounded-lg">
            <p className="text-sm text-gray-300 leading-relaxed">{grade.feedback}</p>
          </div>
        )}

        {/* Strengths & Improvements */}
        <div className="grid grid-cols-2 gap-4">
          {/* Strengths */}
          <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
            <h4 className="text-sm font-semibold text-green-400 flex items-center gap-2 mb-3">
              <CheckCircle className="w-4 h-4" /> Strengths
            </h4>
            <ul className="space-y-2">
              {(grade.aiAnalysis?.strengths ?? []).map((strength, idx) => (
                <motion.li
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + idx * 0.1 }}
                  className="text-sm text-gray-300 flex items-start gap-2"
                >
                  <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                  <span>{strength}</span>
                </motion.li>
              ))}
              {(grade.aiAnalysis?.strengths ?? []).length === 0 && (
                <li className="text-sm text-gray-500 italic">No specific strengths noted</li>
              )}
            </ul>
          </div>

          {/* Improvements */}
          <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
            <h4 className="text-sm font-semibold text-yellow-400 flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4" /> Areas to Improve
            </h4>
            <ul className="space-y-2">
              {(grade.aiAnalysis?.improvements ?? []).map((improvement, idx) => (
                <motion.li
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + idx * 0.1 }}
                  className="text-sm text-gray-300 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                  <span>{improvement}</span>
                </motion.li>
              ))}
              {(grade.aiAnalysis?.improvements ?? []).length === 0 && (
                <li className="text-sm text-gray-500 italic">Great job! No improvements needed</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

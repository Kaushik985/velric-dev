/**
 * Case Study Solve Component
 * Document viewer with structured questions for case study missions
 */

"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Clock,
  Send,
  Loader2,
  FileText,
  HelpCircle,
  AlertTriangle,
} from 'lucide-react';
import DocumentViewer from './DocumentViewer';
import QuestionPanel from './QuestionPanel';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';
import { formatTimeRemaining, calculateTimeRemaining, getTimerStatus } from '@/lib/timerUtils';
import type { StructuredQuestion, GradingCriterion } from '@/types/blueprint';

interface CaseStudyMission {
  id: string;
  title: string;
  description: string;
  context: string;
  status: 'pending' | 'started' | 'passed' | 'failed';
  timeLimitMinutes: number;
  startedAt?: string;
  nonTechnicalContent: {
    document: {
      title: string;
      content: string;
      documentType: string;
    };
    questions: StructuredQuestion[];
    gradingRubric?: {
      criteria: GradingCriterion[];
    };
  };
}

interface CaseStudySolveProps {
  mission: CaseStudyMission;
  onComplete: (result: any) => void;
}

export default function CaseStudySolve({ mission, onComplete }: CaseStudySolveProps) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  // Answer state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Timer state
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [timerStatus, setTimerStatus] = useState<'running' | 'low' | 'expired'>('running');

  // Panel state
  const [activePanel, setActivePanel] = useState<'document' | 'questions'>('document');

  const document = mission.nonTechnicalContent?.document;
  const questions = mission.nonTechnicalContent?.questions || [];

  // Timer logic
  useEffect(() => {
    if (!mission?.startedAt || !mission?.timeLimitMinutes) return;

    const durationMs = mission.timeLimitMinutes * 60 * 1000;

    const updateTimer = () => {
      const remaining = calculateTimeRemaining(mission.startedAt!, durationMs);
      const status = getTimerStatus(mission.startedAt!, durationMs);

      setTimeRemaining(remaining);
      setTimerStatus(status);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [mission?.startedAt, mission?.timeLimitMinutes]);

  // Load saved answers
  useEffect(() => {
    const savedAnswers = localStorage.getItem(`v2_mission_${mission.id}_answers`);
    if (savedAnswers) {
      try {
        setAnswers(JSON.parse(savedAnswers));
      } catch (e) {
        console.error('Failed to parse saved answers');
      }
    }
  }, [mission.id]);

  // Auto-save answers
  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      localStorage.setItem(`v2_mission_${mission.id}_answers`, JSON.stringify(answers));
    }
  }, [answers, mission.id]);

  const handleAnswerChange = (questionId: string, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const getWordCount = (text: string) => {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  const answeredCount = questions.filter(q => getWordCount(answers[q.id] || '') >= 20).length;
  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);

  const handleSubmit = async () => {
    if (timerStatus === 'expired') {
      showSnackbar('Time has expired!', 'error');
      return;
    }

    if (answeredCount < questions.length) {
      const unanswered = questions.length - answeredCount;
      showSnackbar(`You have ${unanswered} unanswered question${unanswered > 1 ? 's' : ''}. Continue anyway?`, 'info');
    }

    setIsSubmitting(true);

    try {
      const response = await api.post(`/api/v2/missions/${mission.id}/submit-responses`, {
        missionType: 'case_study',
        answers,
      });

      const data = response.data || response;

      if (data.success) {
        setIsSubmitted(true);
        showSnackbar('Case study submitted! Your response is being graded.', 'success');
        localStorage.removeItem(`v2_mission_${mission.id}_answers`);
        onComplete(data);
      } else {
        throw new Error(data.error || 'Submission failed');
      }
    } catch (err: any) {
      console.error('[CaseStudySolve] Submit error:', err);
      showSnackbar(err.message || 'Failed to submit case study', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#0D0D0D]">
      {/* Top Bar */}
      <div className="h-14 bg-[#1C1C1E]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between px-6 flex-shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(`/v2/missions/${mission.id}`)}
            className="flex items-center gap-2 text-gray-300 hover:text-purple-400 transition-colors text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="h-4 w-px bg-white/20" />
          <span className="text-sm text-white font-medium truncate max-w-[300px]">{mission.title}</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Progress */}
          <span className="px-3 py-1 bg-purple-500/20 border border-purple-500/30 rounded-lg text-purple-400 text-xs font-medium">
            {answeredCount}/{questions.length} questions
          </span>

          {/* Timer */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono text-sm font-semibold ${
            timerStatus === 'expired'
              ? 'bg-red-500/20 border border-red-500/30 text-red-400'
              : timerStatus === 'low'
              ? 'bg-yellow-500/20 border border-yellow-500/30 text-yellow-400'
              : 'bg-green-500/20 border border-green-500/30 text-green-400'
          }`}>
            <Clock className="w-4 h-4" />
            <span>{formatTimeRemaining(timeRemaining)}</span>
          </div>
        </div>
      </div>

      {/* Timer Expired Warning */}
      {timerStatus === 'expired' && (
        <div className="px-6 py-3 bg-red-500/20 border-b border-red-500/30 flex-shrink-0">
          <div className="flex items-center gap-2 text-red-400 text-sm font-medium">
            <AlertTriangle className="w-4 h-4" />
            <span>Time has expired! You can no longer edit your answers.</span>
          </div>
        </div>
      )}

      {/* Main Content - Two Panel Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Document */}
        <div className="w-1/2 border-r border-white/10 flex flex-col bg-[#1C1C1E]/30 overflow-hidden">
          {/* Panel Header */}
          <div className="h-12 px-4 bg-white/5 border-b border-white/10 flex items-center gap-3">
            <FileText className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-medium text-white">Case Study Document</span>
          </div>

          {/* Document Content */}
          <div className="flex-1 overflow-hidden">
            {document && (
              <DocumentViewer
                title={document.title}
                content={document.content}
                documentType={document.documentType}
              />
            )}
          </div>
        </div>

        {/* Right Panel - Questions */}
        <div className="w-1/2 flex flex-col overflow-hidden">
          {/* Panel Header */}
          <div className="h-12 px-4 bg-white/5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <HelpCircle className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-medium text-white">Questions</span>
            </div>
            <span className="text-xs text-gray-500">{totalPoints} total points</span>
          </div>

          {/* Questions Content */}
          <div className="flex-1 overflow-y-auto p-5">
            <QuestionPanel
              questions={questions}
              answers={answers}
              onAnswerChange={handleAnswerChange}
              isSubmitted={isSubmitted || timerStatus === 'expired'}
            />
          </div>

          {/* Submit Footer */}
          <div className="h-16 px-6 bg-[#1C1C1E]/80 border-t border-white/10 flex items-center justify-end flex-shrink-0">
            {!isSubmitted ? (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleSubmit}
                disabled={isSubmitting || timerStatus === 'expired' || answeredCount === 0}
                className="px-6 py-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg font-medium text-sm flex items-center gap-2 hover:from-purple-600 hover:to-blue-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/20"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Submit Case Study
                  </>
                )}
              </motion.button>
            ) : (
              <button
                onClick={() => router.push('/v2/missions')}
                className="px-6 py-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg font-medium text-sm hover:from-purple-600 hover:to-blue-600 transition-all shadow-lg shadow-purple-500/20"
              >
                Back to Missions
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

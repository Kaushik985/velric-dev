/**
 * Quiz Solve Component
 * Full-page quiz interface for quiz-type missions
 */

"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Clock,
  Send,
  Loader2,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import QuizQuestion from './QuizQuestion';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';
import { formatTimeRemaining, calculateTimeRemaining, getTimerStatus } from '@/lib/timerUtils';
import type { QuizQuestion as QuizQuestionType } from '@/types/blueprint';

interface QuizMission {
  id: string;
  title: string;
  description: string;
  context: string;
  status: 'pending' | 'started' | 'passed' | 'failed';
  timeLimitMinutes: number;
  startedAt?: string;
  nonTechnicalContent: {
    quiz: {
      questions: QuizQuestionType[];
      passingScore: number;
      shuffleQuestions: boolean;
    };
  };
}

interface QuizSolveProps {
  mission: QuizMission;
  onComplete: (result: any) => void;
}

export default function QuizSolve({ mission, onComplete }: QuizSolveProps) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [score, setScore] = useState<{ correct: number; total: number; percentage: number } | null>(null);

  // Timer state
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [timerStatus, setTimerStatus] = useState<'running' | 'low' | 'expired'>('running');

  const questions = mission.nonTechnicalContent?.quiz?.questions || [];
  const passingScore = mission.nonTechnicalContent?.quiz?.passingScore || 70;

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

  const handleAnswerChange = (questionId: string, optionId: string, isMultiSelect: boolean) => {
    setAnswers(prev => {
      const currentAnswers = prev[questionId] || [];

      if (isMultiSelect) {
        // Toggle selection for multi-select
        if (currentAnswers.includes(optionId)) {
          return { ...prev, [questionId]: currentAnswers.filter(id => id !== optionId) };
        }
        return { ...prev, [questionId]: [...currentAnswers, optionId] };
      } else {
        // Single selection
        return { ...prev, [questionId]: [optionId] };
      }
    });
  };

  const calculateScore = () => {
    let correct = 0;

    questions.forEach(question => {
      const userAnswers = answers[question.id] || [];
      const correctAnswers = question.options.filter(o => o.isCorrect).map(o => o.id);

      // Check if arrays match
      const isCorrect =
        userAnswers.length === correctAnswers.length &&
        userAnswers.every(a => correctAnswers.includes(a));

      if (isCorrect) correct++;
    });

    const percentage = Math.round((correct / questions.length) * 100);
    return { correct, total: questions.length, percentage };
  };

  const handleSubmit = async () => {
    if (timerStatus === 'expired') {
      showSnackbar('Time has expired!', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = calculateScore();
      setScore(result);
      setShowResults(true);

      // Submit to API
      const response = await api.post(`/api/v2/missions/${mission.id}/submit-responses`, {
        missionType: 'quiz',
        answers,
        score: result,
      });

      const data = response.data || response;

      if (data.success) {
        const passed = result.percentage >= passingScore;
        showSnackbar(
          passed ? 'Quiz completed! You passed!' : 'Quiz completed. Review your answers.',
          passed ? 'success' : 'info'
        );
        onComplete(data);
      }
    } catch (err: any) {
      console.error('[QuizSolve] Submit error:', err);
      showSnackbar(err.message || 'Failed to submit quiz', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const goToQuestion = (index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentQuestionIndex(index);
    }
  };

  const answeredCount = Object.keys(answers).filter(qId => answers[qId]?.length > 0).length;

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
            {answeredCount}/{questions.length} answered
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

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Question Navigator */}
        <div className="w-64 border-r border-white/10 bg-[#1C1C1E]/30 p-4 overflow-y-auto flex-shrink-0">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-4">Questions</h3>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isAnswered = (answers[q.id]?.length || 0) > 0;
              const isActive = idx === currentQuestionIndex;

              return (
                <button
                  key={q.id}
                  onClick={() => goToQuestion(idx)}
                  className={`w-10 h-10 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-purple-500 text-white'
                      : isAnswered
                      ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                      : 'bg-white/5 text-gray-400 border border-white/10 hover:border-white/30'
                  } ${showResults && !questions[idx].options.filter(o => o.isCorrect).every(
                    o => answers[q.id]?.includes(o.id)
                  ) ? 'ring-2 ring-red-500/50' : ''}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Passing Score Info */}
          <div className="mt-6 p-3 bg-white/5 rounded-lg">
            <p className="text-xs text-gray-400">Passing score</p>
            <p className="text-lg font-bold text-white">{passingScore}%</p>
          </div>

          {showResults && score && (
            <div className={`mt-4 p-3 rounded-lg ${
              score.percentage >= passingScore
                ? 'bg-green-500/20 border border-green-500/30'
                : 'bg-red-500/20 border border-red-500/30'
            }`}>
              <p className="text-xs text-gray-400">Your score</p>
              <p className={`text-lg font-bold ${
                score.percentage >= passingScore ? 'text-green-400' : 'text-red-400'
              }`}>
                {score.percentage}%
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {score.correct}/{score.total} correct
              </p>
            </div>
          )}
        </div>

        {/* Question Display */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-2xl mx-auto">
              {questions[currentQuestionIndex] && (
                <QuizQuestion
                  question={questions[currentQuestionIndex]}
                  questionNumber={currentQuestionIndex + 1}
                  selectedAnswers={answers[questions[currentQuestionIndex].id] || []}
                  onAnswerChange={handleAnswerChange}
                  showResults={showResults}
                  isSubmitted={showResults}
                />
              )}
            </div>
          </div>

          {/* Navigation Footer */}
          <div className="h-16 px-6 bg-[#1C1C1E]/80 border-t border-white/10 flex items-center justify-between flex-shrink-0">
            <button
              onClick={() => goToQuestion(currentQuestionIndex - 1)}
              disabled={currentQuestionIndex === 0}
              className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <div className="flex items-center gap-4">
              {!showResults ? (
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
                      Submit Quiz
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

            <button
              onClick={() => goToQuestion(currentQuestionIndex + 1)}
              disabled={currentQuestionIndex === questions.length - 1}
              className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

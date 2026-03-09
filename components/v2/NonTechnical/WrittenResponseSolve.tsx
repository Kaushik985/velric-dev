/**
 * Written Response Solve Component
 * Rich text editor for written response missions (memos, reports, etc.)
 */

"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Clock,
  Send,
  Loader2,
  FileText,
  AlertTriangle,
  Bold,
  Italic,
  List,
  ListOrdered,
} from 'lucide-react';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';
import { formatTimeRemaining, calculateTimeRemaining, getTimerStatus } from '@/lib/timerUtils';
import type { GradingCriterion } from '@/types/blueprint';

interface WrittenMission {
  id: string;
  title: string;
  description: string;
  context: string;
  status: 'pending' | 'started' | 'passed' | 'failed';
  timeLimitMinutes: number;
  startedAt?: string;
  nonTechnicalContent: {
    writtenPrompt: {
      prompt: string;
      wordCountMin?: number;
      wordCountMax?: number;
      responseType: string;
    };
    gradingRubric?: {
      criteria: GradingCriterion[];
    };
  };
}

interface WrittenResponseSolveProps {
  mission: WrittenMission;
  onComplete: (result: any) => void;
}

export default function WrittenResponseSolve({ mission, onComplete }: WrittenResponseSolveProps) {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  // Response state
  const [response, setResponse] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  
  // Copy-paste blocking (store previous response to revert on paste)
  const previousResponseRef = useRef<string>('');
  const isRevertingRef = useRef(false);

  // Timer state
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [timerStatus, setTimerStatus] = useState<'running' | 'low' | 'expired'>('running');

  const writtenPrompt = mission.nonTechnicalContent?.writtenPrompt;
  const rubric = mission.nonTechnicalContent?.gradingRubric;
  const wordCountMin = writtenPrompt?.wordCountMin || 100;
  const wordCountMax = writtenPrompt?.wordCountMax || 500;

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

  // Load saved response
  useEffect(() => {
    const savedResponse = localStorage.getItem(`v2_mission_${mission.id}_response`);
    if (savedResponse) {
      setResponse(savedResponse);
    }
  }, [mission.id]);

  // Auto-save response
  useEffect(() => {
    if (response) {
      localStorage.setItem(`v2_mission_${mission.id}_response`, response);
    }
  }, [response, mission.id]);

  // Initialize previous response ref
  useEffect(() => {
    previousResponseRef.current = response;
  }, []);

  // Handle paste blocking
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    showSnackbar('❌ Paste is not allowed. Please type your response manually.', 'error');
  };

  // Handle copy blocking
  const handleCopy = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    showSnackbar('❌ Copy is disabled during missions', 'error');
  };

  // Handle cut blocking
  const handleCut = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    showSnackbar('❌ Cut is disabled during missions', 'error');
  };

  // Handle right-click blocking
  const handleContextMenu = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    showSnackbar('❌ Right-click is disabled during missions', 'error');
  };

  // Handle keyboard shortcuts (Ctrl/Cmd + C, V, X)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSubmitted || timerStatus === 'expired') return;
      
      const isModifierPressed = e.ctrlKey || e.metaKey;
      
      if (isModifierPressed && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        showSnackbar('❌ Copy is disabled during missions', 'error');
      }
      
      if (isModifierPressed && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        showSnackbar('❌ Paste is not allowed. Please type your response manually.', 'error');
      }
      
      if (isModifierPressed && (e.key === 'x' || e.key === 'X')) {
        e.preventDefault();
        showSnackbar('❌ Cut is disabled during missions', 'error');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitted, timerStatus, showSnackbar]);

  const getWordCount = (text: string) => {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  const wordCount = getWordCount(response);
  const isValidLength = wordCount >= wordCountMin && wordCount <= wordCountMax;
  const isTooShort = wordCount < wordCountMin;
  const isTooLong = wordCount > wordCountMax;

  const handleSubmit = async () => {
    if (timerStatus === 'expired') {
      showSnackbar('Time has expired!', 'error');
      return;
    }

    if (isTooShort) {
      showSnackbar(`Your response is too short. Minimum ${wordCountMin} words required.`, 'error');
      return;
    }

    if (isTooLong) {
      showSnackbar(`Your response is too long. Maximum ${wordCountMax} words allowed.`, 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const apiResponse = await api.post(`/api/v2/missions/${mission.id}/submit-responses`, {
        missionType: 'written_response',
        response,
        wordCount,
      });

      const data = apiResponse.data || apiResponse;

      if (data.success) {
        setIsSubmitted(true);
        showSnackbar('Response submitted! Your writing is being graded.', 'success');
        localStorage.removeItem(`v2_mission_${mission.id}_response`);
        onComplete(data);
      } else {
        throw new Error(data.error || 'Submission failed');
      }
    } catch (err: any) {
      console.error('[WrittenResponseSolve] Submit error:', err);
      showSnackbar(err.message || 'Failed to submit response', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Simple markdown formatting helpers
  const insertFormatting = (prefix: string, suffix: string = prefix) => {
    const textarea = document.getElementById('response-textarea') as HTMLTextAreaElement;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = response.substring(start, end);
    const newText = response.substring(0, start) + prefix + selectedText + suffix + response.substring(end);

    setResponse(newText);

    // Restore cursor position
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, end + prefix.length);
    }, 0);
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
          {/* Word Count */}
          <span className={`px-3 py-1 rounded-lg text-xs font-medium ${
            isValidLength
              ? 'bg-green-500/20 border border-green-500/30 text-green-400'
              : isTooShort
              ? 'bg-yellow-500/20 border border-yellow-500/30 text-yellow-400'
              : 'bg-red-500/20 border border-red-500/30 text-red-400'
          }`}>
            {wordCount} / {wordCountMin}-{wordCountMax} words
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
            <span>Time has expired! You can no longer edit your response.</span>
          </div>
        </div>
      )}

      {/* Main Content - Two Panel Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Prompt */}
        <div className="w-2/5 border-r border-white/10 flex flex-col bg-[#1C1C1E]/30 overflow-hidden">
          {/* Panel Header */}
          <div className="h-12 px-4 bg-white/5 border-b border-white/10 flex items-center gap-3">
            <FileText className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-medium text-white">Writing Prompt</span>
            {writtenPrompt?.responseType && (
              <span className="ml-auto text-xs text-gray-500 uppercase">{writtenPrompt.responseType}</span>
            )}
          </div>

          {/* Prompt Content */}
          <div className="flex-1 overflow-y-auto p-5">
            {writtenPrompt?.prompt && (
              <div className="prose prose-invert prose-sm max-w-none">
                {writtenPrompt.prompt.split('\n').map((line, idx) => {
                  const trimmed = line.trim();

                  if (trimmed.startsWith('## ')) {
                    return (
                      <h2 key={idx} className="text-lg font-semibold text-white mt-4 mb-2">
                        {trimmed.substring(3)}
                      </h2>
                    );
                  }
                  if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
                    return (
                      <p key={idx} className="font-semibold text-white my-2">
                        {trimmed.slice(2, -2)}
                      </p>
                    );
                  }
                  if (trimmed.startsWith('- ')) {
                    return (
                      <li key={idx} className="text-gray-300 text-sm ml-4">
                        {trimmed.substring(2)}
                      </li>
                    );
                  }
                  if (trimmed.match(/^\d+\./)) {
                    return (
                      <li key={idx} className="text-gray-300 text-sm ml-4 list-decimal">
                        {trimmed.replace(/^\d+\.\s*/, '')}
                      </li>
                    );
                  }
                  if (trimmed === '---') {
                    return <hr key={idx} className="border-white/10 my-4" />;
                  }
                  if (trimmed === '') {
                    return <div key={idx} className="h-2" />;
                  }
                  return (
                    <p key={idx} className="text-gray-300 text-sm my-2 leading-relaxed">
                      {trimmed}
                    </p>
                  );
                })}
              </div>
            )}

            {/* Grading Criteria */}
            {rubric?.criteria && rubric.criteria.length > 0 && (
              <div className="mt-6 p-4 bg-white/5 rounded-lg border border-white/10">
                <h3 className="text-sm font-semibold text-gray-400 uppercase mb-3">Grading Criteria</h3>
                <ul className="space-y-2">
                  {rubric.criteria.map((criterion, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <span className="text-purple-400 font-medium">{Math.round(criterion.weight * 100)}%</span>
                      <div>
                        <span className="text-white">{criterion.name}</span>
                        <p className="text-gray-500 text-xs mt-0.5">{criterion.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel - Editor */}
        <div className="w-3/5 flex flex-col overflow-hidden">
          {/* Formatting Toolbar */}
          <div className="h-12 px-4 bg-white/5 border-b border-white/10 flex items-center gap-2">
            <button
              onClick={() => insertFormatting('**')}
              disabled={isSubmitted || timerStatus === 'expired'}
              className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors disabled:opacity-50"
              title="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              onClick={() => insertFormatting('*')}
              disabled={isSubmitted || timerStatus === 'expired'}
              className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors disabled:opacity-50"
              title="Italic"
            >
              <Italic className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-white/20 mx-1" />
            <button
              onClick={() => insertFormatting('- ', '')}
              disabled={isSubmitted || timerStatus === 'expired'}
              className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors disabled:opacity-50"
              title="Bullet List"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => insertFormatting('1. ', '')}
              disabled={isSubmitted || timerStatus === 'expired'}
              className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors disabled:opacity-50"
              title="Numbered List"
            >
              <ListOrdered className="w-4 h-4" />
            </button>
          </div>

          {/* Text Editor */}
          <div className="flex-1 p-4 overflow-hidden">
            <textarea
              id="response-textarea"
              value={response}
              onChange={(e) => {
                if (!isRevertingRef.current) {
                  const newValue = e.target.value;
                  previousResponseRef.current = response;
                  setResponse(newValue);
                }
              }}
              onPaste={handlePaste}
              onCopy={handleCopy}
              onCut={handleCut}
              onContextMenu={handleContextMenu}
              disabled={isSubmitted || timerStatus === 'expired'}
              placeholder="Write your response here..."
              className={`w-full h-full p-4 bg-[#1C1C1E] border rounded-lg text-gray-200 placeholder-gray-600 resize-none focus:outline-none focus:ring-2 transition-all font-sans text-base leading-relaxed ${
                isValidLength
                  ? 'border-green-500/30 focus:ring-green-500/30'
                  : 'border-white/10 focus:ring-purple-500/30'
              } ${isSubmitted || timerStatus === 'expired' ? 'opacity-75 cursor-not-allowed' : ''}`}
            />
          </div>

          {/* Submit Footer */}
          <div className="h-16 px-6 bg-[#1C1C1E]/80 border-t border-white/10 flex items-center justify-between flex-shrink-0">
            <div className="text-sm text-gray-500">
              {isTooShort && (
                <span className="text-yellow-400">
                  Need {wordCountMin - wordCount} more words
                </span>
              )}
              {isTooLong && (
                <span className="text-red-400">
                  {wordCount - wordCountMax} words over limit
                </span>
              )}
              {isValidLength && (
                <span className="text-green-400">
                  Word count is good!
                </span>
              )}
            </div>

            {!isSubmitted ? (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleSubmit}
                disabled={isSubmitting || timerStatus === 'expired' || !isValidLength}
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
                    Submit Response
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

/**
 * Question Panel Component
 * Renders structured questions for case studies with text area responses
 */

import React, { useRef, useEffect } from 'react';
import { HelpCircle, CheckCircle } from 'lucide-react';
import { useSnackbar } from '@/hooks/useSnackbar';
import type { StructuredQuestion } from '@/types/blueprint';

interface QuestionPanelProps {
  questions: StructuredQuestion[];
  answers: Record<string, string>;
  onAnswerChange: (questionId: string, answer: string) => void;
  isSubmitted?: boolean;
}

export default function QuestionPanel({
  questions,
  answers,
  onAnswerChange,
  isSubmitted = false,
}: QuestionPanelProps) {
  const { showSnackbar } = useSnackbar();
  const previousAnswersRef = useRef<Record<string, string>>({});
  const isRevertingRef = useRef(false);

  // Initialize previous answers ref
  useEffect(() => {
    previousAnswersRef.current = { ...answers };
  }, []);

  // Handle paste blocking
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    showSnackbar('❌ Paste is not allowed. Please type your answer manually.', 'error');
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
    if (isSubmitted) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const isModifierPressed = e.ctrlKey || e.metaKey;
      
      if (isModifierPressed && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        showSnackbar('❌ Copy is disabled during missions', 'error');
      }
      
      if (isModifierPressed && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        showSnackbar('❌ Paste is not allowed. Please type your answer manually.', 'error');
      }
      
      if (isModifierPressed && (e.key === 'x' || e.key === 'X')) {
        e.preventDefault();
        showSnackbar('❌ Cut is disabled during missions', 'error');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitted, showSnackbar]);

  const getWordCount = (text: string) => {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  const isAnswered = (questionId: string) => {
    const answer = answers[questionId] || '';
    return getWordCount(answer) >= 20; // Minimum threshold
  };

  return (
    <div className="space-y-6">
      {questions.map((question, idx) => {
        const answer = answers[question.id] || '';
        const wordCount = getWordCount(answer);
        const answered = isAnswered(question.id);

        return (
          <div
            key={question.id}
            className={`p-5 rounded-xl border transition-all ${
              answered
                ? 'bg-green-500/5 border-green-500/20'
                : 'bg-white/5 border-white/10'
            }`}
          >
            {/* Question Header */}
            <div className="flex items-start gap-3 mb-4">
              <span className={`flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-sm font-bold ${
                answered
                  ? 'bg-green-500/20 text-green-400'
                  : 'bg-purple-500/20 text-purple-400'
              }`}>
                {answered ? <CheckCircle className="w-4 h-4" /> : idx + 1}
              </span>
              <div className="flex-1">
                <p className="text-white font-medium leading-relaxed">{question.questionText}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs text-gray-500">
                    {question.points} points
                  </span>
                  {question.questionType === 'long_answer' && (
                    <span className="text-xs text-gray-500">
                      Long answer expected
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Answer Textarea */}
            <div className="ml-11">
              <textarea
                value={answer}
                onChange={(e) => {
                  if (!isRevertingRef.current) {
                    previousAnswersRef.current[question.id] = answer;
                    onAnswerChange(question.id, e.target.value);
                  }
                }}
                onPaste={handlePaste}
                onCopy={handleCopy}
                onCut={handleCut}
                onContextMenu={handleContextMenu}
                disabled={isSubmitted}
                placeholder="Type your answer here..."
                rows={question.questionType === 'long_answer' ? 8 : 4}
                className={`w-full p-4 bg-[#1C1C1E] border rounded-lg text-sm text-gray-200 placeholder-gray-600 resize-none focus:outline-none focus:ring-2 transition-all ${
                  answered
                    ? 'border-green-500/30 focus:ring-green-500/30'
                    : 'border-white/10 focus:ring-purple-500/30'
                } ${isSubmitted ? 'opacity-75 cursor-not-allowed' : ''}`}
              />

              {/* Word count */}
              <div className="flex items-center justify-between mt-2">
                <span className={`text-xs ${
                  wordCount >= 20 ? 'text-green-400' : 'text-gray-500'
                }`}>
                  {wordCount} words
                </span>
                {question.sampleAnswerPoints && question.sampleAnswerPoints.length > 0 && !isSubmitted && (
                  <button
                    type="button"
                    className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1"
                    onClick={() => {
                      // Toggle hint visibility - could be expanded to show sample points
                    }}
                  >
                    <HelpCircle className="w-3 h-3" />
                    Key points to address: {question.sampleAnswerPoints.length}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Progress Summary */}
      <div className="p-4 bg-white/5 rounded-lg border border-white/10">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-400">
            Questions answered
          </span>
          <span className="text-sm font-medium text-white">
            {questions.filter(q => isAnswered(q.id)).length} / {questions.length}
          </span>
        </div>
        <div className="mt-2 h-2 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-300"
            style={{
              width: `${(questions.filter(q => isAnswered(q.id)).length / questions.length) * 100}%`
            }}
          />
        </div>
      </div>
    </div>
  );
}

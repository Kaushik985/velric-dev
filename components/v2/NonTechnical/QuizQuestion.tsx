/**
 * Quiz Question Component
 * Renders a single quiz question with multiple choice or multiple select options
 */

import React from 'react';
import { CheckCircle, Circle, Square, CheckSquare } from 'lucide-react';
import type { QuizQuestion as QuizQuestionType } from '@/types/blueprint';

interface QuizQuestionProps {
  question: QuizQuestionType;
  questionNumber: number;
  selectedAnswers: string[];
  onAnswerChange: (questionId: string, optionId: string, isMultiSelect: boolean) => void;
  showResults?: boolean;
  isSubmitted?: boolean;
}

export default function QuizQuestion({
  question,
  questionNumber,
  selectedAnswers,
  onAnswerChange,
  showResults = false,
  isSubmitted = false,
}: QuizQuestionProps) {
  const isMultiSelect = question.questionType === 'multiple_select';

  const handleOptionClick = (optionId: string) => {
    if (isSubmitted) return;
    onAnswerChange(question.id, optionId, isMultiSelect);
  };

  const isOptionSelected = (optionId: string) => selectedAnswers.includes(optionId);

  const getOptionStyle = (optionId: string, isCorrect: boolean) => {
    const isSelected = isOptionSelected(optionId);

    if (!showResults) {
      return isSelected
        ? 'border-purple-500 bg-purple-500/20'
        : 'border-white/20 hover:border-white/40 hover:bg-white/5';
    }

    // Show results
    if (isCorrect) {
      return 'border-green-500 bg-green-500/20';
    }
    if (isSelected && !isCorrect) {
      return 'border-red-500 bg-red-500/20';
    }
    return 'border-white/10 bg-white/5 opacity-50';
  };

  const getIconColor = (optionId: string, isCorrect: boolean) => {
    const isSelected = isOptionSelected(optionId);

    if (!showResults) {
      return isSelected ? 'text-purple-400' : 'text-gray-500';
    }

    if (isCorrect) return 'text-green-400';
    if (isSelected && !isCorrect) return 'text-red-400';
    return 'text-gray-600';
  };

  return (
    <div className="p-5 bg-white/5 rounded-xl border border-white/10">
      {/* Question Header */}
      <div className="flex items-start gap-3 mb-4">
        <span className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-purple-500/20 text-purple-400 rounded-lg text-sm font-bold">
          {questionNumber}
        </span>
        <div className="flex-1">
          <p className="text-white font-medium leading-relaxed">{question.questionText}</p>
          {isMultiSelect && (
            <span className="inline-block mt-2 text-xs text-gray-500 bg-white/5 px-2 py-1 rounded">
              Select all that apply
            </span>
          )}
        </div>
      </div>

      {/* Options */}
      <div className="space-y-2 ml-11">
        {question.options.map((option) => {
          const isSelected = isOptionSelected(option.id);
          const Icon = isMultiSelect
            ? isSelected ? CheckSquare : Square
            : isSelected ? CheckCircle : Circle;

          return (
            <button
              key={option.id}
              onClick={() => handleOptionClick(option.id)}
              disabled={isSubmitted}
              className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all text-left ${
                getOptionStyle(option.id, option.isCorrect)
              } ${isSubmitted ? 'cursor-default' : 'cursor-pointer'}`}
            >
              <Icon className={`w-5 h-5 flex-shrink-0 ${getIconColor(option.id, option.isCorrect)}`} />
              <span className={`text-sm ${isSelected ? 'text-white' : 'text-gray-300'}`}>
                {option.text}
              </span>
              {showResults && option.isCorrect && (
                <span className="ml-auto text-xs text-green-400 bg-green-500/20 px-2 py-0.5 rounded">
                  Correct
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Explanation (shown after submission) */}
      {showResults && question.explanation && (
        <div className="mt-4 ml-11 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
          <p className="text-sm text-blue-300">
            <span className="font-semibold">Explanation: </span>
            {question.explanation}
          </p>
        </div>
      )}

      {/* Difficulty tag */}
      {question.difficulty && (
        <div className="mt-3 ml-11">
          <span className={`text-xs px-2 py-0.5 rounded ${
            question.difficulty === 'beginner'
              ? 'bg-green-500/20 text-green-400'
              : question.difficulty === 'intermediate'
              ? 'bg-yellow-500/20 text-yellow-400'
              : 'bg-red-500/20 text-red-400'
          }`}>
            {question.difficulty}
          </span>
        </div>
      )}
    </div>
  );
}

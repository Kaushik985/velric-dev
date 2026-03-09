/**
 * Blueprint Analyzer Component
 *
 * AI-assisted blueprint creation tool that helps curators analyze code
 * and get suggestions for concepts, errors, and breaking strategies.
 */

'use client';

import { useState } from 'react';
import { Blueprint } from '@/types/blueprint';

interface AnalyzerSuggestions {
  concept: {
    name: string;
    description: string;
    learningObjectives: string[];
  };
  suggestedErrors: Array<{
    targetError: string;
    errorPattern: string;
    breakingStrategy: string;
    difficulty: string;
    reasoning: string;
  }>;
}

interface AnalyzerProps {
  onSuggestionAccepted: (blueprint: Partial<Blueprint>) => void;
}

export function BlueprintAnalyzer({ onSuggestionAccepted }: AnalyzerProps) {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AnalyzerSuggestions | null>(null);

  const analyzeCode = async () => {
    if (!code.trim()) {
      setError('Please enter some code to analyze');
      return;
    }

    setLoading(true);
    setError(null);
    setSuggestions(null);

    try {
      const response = await fetch('/api/v2/curator/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language })
      });

      const data = await response.json();

      if (data.success && data.suggestions) {
        setSuggestions(data.suggestions);
      } else {
        setError(data.error || 'Failed to analyze code');
      }
    } catch (err: any) {
      console.error('Analysis failed:', err);
      setError(err.message || 'Failed to analyze code');
    } finally {
      setLoading(false);
    }
  };

  const selectError = (suggestedError: AnalyzerSuggestions['suggestedErrors'][0]) => {
    if (!suggestions) return;

    // Create blueprint with selected error
    const blueprint: Partial<Blueprint> = {
      code,
      language: language as 'javascript' | 'typescript' | 'python',
      conceptName: suggestions.concept.name,
      conceptDescription: suggestions.concept.description,
      targetError: suggestedError.targetError,
      errorPattern: suggestedError.errorPattern,
      breakingStrategy: suggestedError.breakingStrategy,
      difficulty: suggestedError.difficulty as 'beginner' | 'intermediate' | 'advanced'
    };

    onSuggestionAccepted(blueprint);
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-900 mb-2">
          AI-Assisted Blueprint Creation
        </h3>
        <p className="text-sm text-blue-700">
          Paste your working code below and AI will suggest concepts, errors, and breaking strategies.
          This helps you create blueprints 10x faster!
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Language
        </label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="javascript">JavaScript</option>
          <option value="typescript">TypeScript</option>
          <option value="python">Python</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Paste Working Code
        </label>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full h-64 px-3 py-2 font-mono text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="async function fetchUserData(userId) {&#10;  try {&#10;    const response = await fetch(`https://api.example.com/users/${userId}`);&#10;    // ... rest of your code&#10;  } catch (error) {&#10;    console.error('Failed:', error);&#10;  }&#10;}"
        />
      </div>

      <button
        onClick={analyzeCode}
        disabled={loading || !code.trim()}
        className="w-full px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? 'Analyzing...' : 'Analyze Code with AI'}
      </button>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {suggestions && (
        <div className="space-y-6 mt-6">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <h3 className="text-lg font-semibold text-green-900 mb-2">
              Concept: {suggestions.concept.name}
            </h3>
            <p className="text-sm text-green-700 mb-3">
              {suggestions.concept.description}
            </p>
            <div>
              <h4 className="text-sm font-medium text-green-900 mb-1">
                Learning Objectives:
              </h4>
              <ul className="list-disc list-inside space-y-1">
                {suggestions.concept.learningObjectives.map((objective, i) => (
                  <li key={i} className="text-sm text-green-700">
                    {objective}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <h4 className="text-lg font-semibold text-gray-900 mb-3">
              Suggested Target Errors ({suggestions.suggestedErrors.length})
            </h4>
            <p className="text-sm text-gray-600 mb-4">
              Select an error to create a blueprint. Each error represents a different debugging challenge.
            </p>

            <div className="space-y-4">
              {suggestions.suggestedErrors.map((suggestedError, i) => (
                <div
                  key={i}
                  className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h5 className="text-md font-semibold text-gray-900">
                        {suggestedError.targetError}
                      </h5>
                      <span className="inline-block mt-1 px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700">
                        {suggestedError.difficulty}
                      </span>
                    </div>
                    <button
                      onClick={() => selectError(suggestedError)}
                      className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
                    >
                      Use This Error
                    </button>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="font-medium text-gray-700">Strategy:</span>
                      <p className="text-gray-600 mt-1">{suggestedError.breakingStrategy}</p>
                    </div>

                    <div>
                      <span className="font-medium text-gray-700">Why this teaches the concept:</span>
                      <p className="text-gray-600 mt-1">{suggestedError.reasoning}</p>
                    </div>

                    <div>
                      <span className="font-medium text-gray-700">Detection Pattern:</span>
                      <code className="block mt-1 px-2 py-1 bg-gray-50 rounded text-xs font-mono text-gray-800">
                        {suggestedError.errorPattern}
                      </code>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

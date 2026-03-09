/**
 * TestResultsPanel Component
 * Displays test execution results with pass/fail status
 */

import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Loader2, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';

interface TestResult {
  name: string;
  status: 'passed' | 'failed';
  errorMessage?: string;
  duration?: number;
}

interface TestResultsPanelProps {
  results: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    testResults: TestResult[];
    executionTime?: number;
  } | null;
  isLoading?: boolean;
  baselinePassingTests?: Set<string>; // Tests that passed initially (with sabotaged code)
}

export default function TestResultsPanel({ results, isLoading, baselinePassingTests = new Set() }: TestResultsPanelProps) {
  const [expandedTests, setExpandedTests] = useState<Set<number>>(new Set());

  const toggleTest = (index: number) => {
    const newExpanded = new Set(expandedTests);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedTests(newExpanded);
  };

  if (isLoading) {
    return (
      <div className="h-full flex flex-col bg-[#1C1C1E]/60 backdrop-blur-sm">
        <div className="p-4 border-b border-white/10">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
            Running Tests...
          </h3>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="w-8 h-8 animate-spin text-purple-400 mx-auto mb-3" />
            <p className="text-sm text-gray-400">Executing test suite...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!results) {
    return (
      <div className="h-full flex flex-col bg-[#1C1C1E]/60 backdrop-blur-sm">
        <div className="p-4 border-b border-white/10">
          <h3 className="text-sm font-semibold text-white">Test Results</h3>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <AlertCircle className="w-8 h-8 text-gray-500 mx-auto mb-3" />
            <p className="text-sm text-gray-400">Run tests to see results</p>
            <p className="text-xs text-gray-500 mt-1">Click "Submit Code" to execute tests</p>
          </div>
        </div>
      </div>
    );
  }

  // Handle case where no tests ran (test suite failed to load/execute)
  if (results.totalTests === 0) {
    return (
      <div className="h-full flex flex-col bg-[#1C1C1E]/60 backdrop-blur-sm">
        <div className="p-4 border-b border-white/10">
          <h3 className="text-sm font-semibold text-white">Test Results</h3>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <XCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-red-400 mb-1">Test Suite Failed to Run</p>
            <p className="text-xs text-gray-400">
              The code has errors that prevent tests from executing.
            </p>
            <p className="text-xs text-gray-500 mt-2">
              Check the code for syntax errors or runtime issues.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const allPassed = results.passedTests === results.totalTests && results.totalTests > 0;

  // Filter out tests that passed in baseline (initially passing tests)
  // Only show tests that:
  // 1. Failed in baseline (user needs to fix them)
  // 2. Are currently failing (even if they passed in baseline - user broke them)
  const visibleTests = results.testResults.filter((test, index) => {
    // If test passed in baseline, hide it (unless it's currently failing)
    if (baselinePassingTests.has(test.name)) {
      // Only show if it's currently failing (user broke it)
      return test.status === 'failed';
    }
    // Show all tests that didn't pass in baseline
    return true;
  });

  // Recalculate counts for visible tests
  const visiblePassed = visibleTests.filter(t => t.status === 'passed').length;
  const visibleFailed = visibleTests.filter(t => t.status === 'failed').length;
  const visibleTotal = visibleTests.length;
  const allVisiblePassed = visiblePassed === visibleTotal && visibleTotal > 0;

  return (
    <div className="h-full flex flex-col bg-[#1C1C1E]/60 backdrop-blur-sm">
      {/* Header with Summary */}
      <div className="p-4 border-b border-white/10">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white">Test Results</h3>
          {results.executionTime && (
            <span className="text-xs text-gray-500">{results.executionTime}ms</span>
          )}
        </div>

        {/* Summary Bar */}
        <div className={`p-3 rounded-lg flex items-center gap-3 ${
          allVisiblePassed
            ? 'bg-green-500/20 border border-green-500/30'
            : 'bg-red-500/20 border border-red-500/30'
        }`}>
          {allVisiblePassed ? (
            <CheckCircle className="w-5 h-5 text-green-400" />
          ) : (
            <XCircle className="w-5 h-5 text-red-400" />
          )}
          <div>
            <p className={`text-sm font-semibold ${allVisiblePassed ? 'text-green-400' : 'text-red-400'}`}>
              {allVisiblePassed ? 'All Tests Passed!' : 'Some Tests Failed'}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              {visiblePassed}/{visibleTotal} tests passed
            </p>
          </div>
        </div>
      </div>

      {/* Test List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {visibleTests.length === 0 ? (
          <div className="text-center py-8">
            <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-green-400 mb-1">All Visible Tests Passed!</p>
            <p className="text-xs text-gray-400">
              Great job!
            </p>
          </div>
        ) : (
          visibleTests.map((test, visibleIndex) => {
            // Find original index in full results array for expansion tracking
            const originalIndex = results.testResults.findIndex(t => t.name === test.name);
            const testKey = test.name; // Use test name as key for stability
            
            return (
            <motion.div
              key={testKey}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: visibleIndex * 0.05 }}
              className={`rounded-lg overflow-hidden ${
                test.status === 'passed'
                  ? 'bg-green-500/10 border border-green-500/20'
                  : 'bg-red-500/10 border border-red-500/20'
              }`}
            >
              <button
                onClick={() => test.errorMessage && toggleTest(originalIndex >= 0 ? originalIndex : visibleIndex)}
                className={`w-full p-3 flex items-center gap-3 ${
                  test.errorMessage ? 'cursor-pointer hover:bg-white/5' : 'cursor-default'
                }`}
              >
                {test.status === 'passed' ? (
                  <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                )}
                <span className={`text-sm flex-1 text-left ${
                  test.status === 'passed' ? 'text-green-300' : 'text-red-300'
                }`}>
                  {test.name}
                </span>
                {test.duration && (
                  <span className="text-xs text-gray-500">{test.duration}ms</span>
                )}
                {test.errorMessage && (
                  expandedTests.has(originalIndex >= 0 ? originalIndex : visibleIndex)
                    ? <ChevronDown className="w-4 h-4 text-gray-400" />
                    : <ChevronRight className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {/* Error Details */}
              <AnimatePresence>
                {test.errorMessage && expandedTests.has(originalIndex >= 0 ? originalIndex : visibleIndex) && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="px-3 pb-3">
                    <pre className="p-3 bg-[#0D0D0D] rounded-lg text-xs text-red-300 font-mono overflow-x-auto whitespace-pre-wrap">
                      {test.errorMessage}
                    </pre>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}

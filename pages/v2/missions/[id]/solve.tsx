/**
 * V2 Mission Solve Page
 * Code editor with test execution for V2 missions
 */

"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Clock,
  Code,
  Play,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Lightbulb,
  ChevronDown,
  ChevronRight,
  Send,
  X,
  RotateCcw
} from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import TestResultsPanel from '@/components/v2/TestResultsPanel';
import V2GradeCard from '@/components/v2/V2GradeCard';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';
import { parseTimeEstimate, formatTimeRemaining, calculateTimeRemaining, getTimerStatus } from '@/lib/timerUtils';
import { detectLanguageFromFilename } from '@/lib/codeTemplates';
import type { OnMount, OnChange } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';

// Dynamic import for Monaco Editor
const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-[#0D0D0D]">
      <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
    </div>
  )
});

interface Mission {
  id: string;
  title: string;
  description: string;
  context: string;
  sabotagedCode: string;
  sabotagedFilename: string;
  solutionCode?: string;
  sabotageDescription?: string;
  sabotageType: string;
  sabotageDifficulty: string;
  hints: string[];
  testFilename: string;
  status: 'pending' | 'started' | 'passed' | 'failed';
  timeLimitMinutes: number;
  attemptCount: number;
  startedAt?: string;
}

interface TestResult {
  name: string;
  status: 'passed' | 'failed';
  errorMessage?: string;
  duration?: number;
}

interface SubmitResponse {
  success: boolean;
  passed: boolean;
  results: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    testResults: TestResult[];
    executionTime: number;
  };
  grade?: {
    finalScore: {
      finalScore: number;
      letterGrade: string;
      penalties: {
        tabSwitch: number;
        attempts: number;
      };
    };
    aiGrade: {
      codeQuality: number;
      efficiency: number;
      security: number;
      bestPractices: number;
      strengths: string[];
      improvements: string[];
      feedback: string;
    };
    velricScoreDelta: number;
  };
  mission?: Mission;
  error?: string;
}

export default function V2MissionSolvePage() {
  const router = useRouter();
  const { id } = router.query;
  const { showSnackbar } = useSnackbar();
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  // Mission state
  const [mission, setMission] = useState<Mission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Editor state
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Timer state
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [timerStatus, setTimerStatus] = useState<'running' | 'low' | 'expired'>('running');

  // Tab switch tracking
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState(false);
  const wasVisibleRef = useRef(true);

  // Copy-paste blocking (store previous code to revert on paste)
  const previousCodeRef = useRef<string>('');
  const isRevertingRef = useRef(false);

  // Auto-submit tracking
  const hasAutoSubmittedRef = useRef(false);
  
  // Refs to track current state for timer (avoid dependency array issues)
  const tabSwitchCountRef = useRef(0);
  const baselinePassingTestsRef = useRef<Set<string>>(new Set());
  const isSubmittingRef = useRef(false);
  const missionStatusRef = useRef<'pending' | 'started' | 'passed' | 'failed'>('pending');
  const performSubmitRef = useRef<((submissionId: string, submissionCode: string) => Promise<void>) | null>(null);
  const showSnackbarRef = useRef(showSnackbar);

  // Test results state
  const [testResults, setTestResults] = useState<SubmitResponse['results'] | null>(null);
  const [isRunningTests, setIsRunningTests] = useState(false);
  
  // Baseline tests state - tracks which tests passed initially (with sabotaged code)
  const [baselinePassingTests, setBaselinePassingTests] = useState<Set<string>>(new Set());
  const [baselineLoaded, setBaselineLoaded] = useState(false);

  // Grade state
  const [gradeResult, setGradeResult] = useState<SubmitResponse['grade'] | null>(null);
  const [showGradeModal, setShowGradeModal] = useState(false);

  // UI state
  const [showHints, setShowHints] = useState(false);
  const [activePanel, setActivePanel] = useState<'description' | 'tests' | 'hints'>('description');

  // Calculate visible test counts (filtering out baseline passing tests)
  const visibleTestCounts = testResults ? (() => {
    const visibleTests = testResults.testResults.filter((test) => {
      // If test passed in baseline, hide it (unless it's currently failing - user broke it)
      if (baselinePassingTests.has(test.name)) {
        return test.status === 'failed'; // Only show if user broke it
      }
      // Show all tests that didn't pass in baseline
      return true;
    });
    
    const visiblePassed = visibleTests.filter(t => t.status === 'passed').length;
    const visibleTotal = visibleTests.length;
    
    return { passed: visiblePassed, total: visibleTotal, failed: visibleTotal - visiblePassed };
  })() : null;

  // Update refs whenever state changes (after all state declarations)
  useEffect(() => {
    tabSwitchCountRef.current = tabSwitchCount;
  }, [tabSwitchCount]);
  
  useEffect(() => {
    baselinePassingTestsRef.current = baselinePassingTests;
  }, [baselinePassingTests]);
  
  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);
  
  useEffect(() => {
    if (mission?.status) {
      missionStatusRef.current = mission.status;
    }
  }, [mission?.status]);

  // Sync showSnackbar to ref (avoid including it in effect dependencies)
  useEffect(() => {
    showSnackbarRef.current = showSnackbar;
  }, [showSnackbar]);

  // Detect editor language from filename
  const editorLanguage = useMemo(() => {
    return mission ? detectLanguageFromFilename(mission.sabotagedFilename) : 'javascript';
  }, [mission?.sabotagedFilename]);

  // Fetch mission
  useEffect(() => {
    if (!id || typeof id !== 'string') return;

    const fetchMission = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await api.get(`/api/v2/missions/${id}`);
        const data = response.data || response;

        if (!data.success) {
          throw new Error(data.error || 'Mission not found');
        }

        const missionData = data.mission;
        setMission(missionData);

        // Load saved code or use sabotaged code
        const savedCode = localStorage.getItem(`v2_mission_${id}_code`);
        const rawCode = savedCode || missionData.sabotagedCode || '';
        // Unescape newlines if they're stored as literal \n
        const initialCode = rawCode.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        setCode(initialCode);
        previousCodeRef.current = initialCode;

        // Load baseline from localStorage if exists, otherwise run baseline tests
        const baselineKey = `v2_mission_${id}_baseline`;
        const savedBaseline = localStorage.getItem(baselineKey);
        if (savedBaseline) {
          try {
            const passingTests = JSON.parse(savedBaseline);
            setBaselinePassingTests(new Set(passingTests));
            setBaselineLoaded(true);
            console.log(`[V2Solve] Loaded baseline: ${passingTests.length} tests passed initially`);
          } catch (e) {
            console.error('[V2Solve] Failed to parse baseline:', e);
          }
        }

        // If mission is not started, redirect to detail page
        if (missionData.status === 'pending') {
          router.replace(`/v2/missions/${id}`);
          return;
        }

        // If mission is already completed, show result
        if (missionData.status === 'passed' || missionData.status === 'failed') {
          // Fetch grade and show
          try {
            const gradeResponse = await api.get(`/api/v2/missions/${id}/grade`);
            const gradeData = gradeResponse.data || gradeResponse;
            if (gradeData.success && gradeData.grade) {
              setGradeResult({
                finalScore: {
                  finalScore: gradeData.grade.finalScore,
                  letterGrade: gradeData.grade.letterGrade,
                  penalties: {
                    tabSwitch: 0,
                    attempts: 0,
                  },
                },
                aiGrade: {
                  codeQuality: gradeData.grade.aiAnalysis.codeQuality,
                  efficiency: gradeData.grade.aiAnalysis.efficiency,
                  security: gradeData.grade.aiAnalysis.security,
                  bestPractices: gradeData.grade.aiAnalysis.bestPractices,
                  strengths: gradeData.grade.aiAnalysis.strengths || [],
                  improvements: gradeData.grade.aiAnalysis.improvements || [],
                  feedback: gradeData.grade.aiFeedback || gradeData.grade.feedback,
                },
                velricScoreDelta: gradeData.grade.velricScoreDelta,
              });
              setShowGradeModal(true);
            }
          } catch (gradeErr) {
            console.error('[V2Solve] Error fetching grade:', gradeErr);
          }
        }
      } catch (err: any) {
        console.error('[V2Solve] Error:', err);
        setError(err.message || 'Failed to load mission');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMission();
  }, [id, router]);

  // Run baseline tests when mission loads (with sabotaged code, no user changes)
  useEffect(() => {
    if (!mission || !id || typeof id !== 'string' || baselineLoaded) return;
    if (mission.status !== 'started') {
      setBaselineLoaded(true);
      return; // Only run baseline for started missions
    }

    // Check if baseline already exists in localStorage
    const baselineKey = `v2_mission_${id}_baseline`;
    const savedBaseline = localStorage.getItem(baselineKey);
    
    if (savedBaseline) {
      // Baseline already exists, just mark as loaded
      setBaselineLoaded(true);
      return;
    }

    // Run baseline with sabotaged code (original code)
    if (mission.sabotagedCode) {
      console.log('[V2Solve] Running baseline tests with sabotaged code...');
      
      const runBaseline = async () => {
        try {
          // Unescape newlines for API call
          const codeForApi = mission.sabotagedCode.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
          const response = await api.post(`/api/v2/missions/${id}/run`, { 
            code: codeForApi 
          });
          const data = response.data || response;

          if (data.success && data.results) {
            // Store which tests passed initially
            const passingTestNames = data.results.testResults
              .filter((test: any) => test.status === 'passed')
              .map((test: any) => test.name);
            
            setBaselinePassingTests(new Set(passingTestNames));
            setBaselineLoaded(true);
            
            // Save to localStorage for persistence
            localStorage.setItem(baselineKey, JSON.stringify(passingTestNames));
            
            console.log(`[V2Solve] Baseline complete: ${passingTestNames.length}/${data.results.totalTests} tests passed initially`);
          } else {
            // If baseline fails, assume no tests pass initially (show all tests)
            setBaselinePassingTests(new Set());
            setBaselineLoaded(true);
          }
        } catch (err: any) {
          console.error('[V2Solve] Baseline test error:', err);
          // If baseline fails, assume no tests pass initially (show all tests)
          setBaselinePassingTests(new Set());
          setBaselineLoaded(true);
        }
      };

      // Run baseline after a short delay to ensure mission is fully loaded
      setTimeout(runBaseline, 1000);
    } else {
      setBaselineLoaded(true);
    }
  }, [mission, id, baselineLoaded]);

  // Core submit logic - uses refs to avoid circular dependencies
  const performSubmit = useCallback(async (submissionId: string, submissionCode: string) => {
    try {
      setIsSubmitting(true);
      setIsRunningTests(true);
      setActivePanel('tests');

      // Pass baseline passing tests to backend so it can filter test counts
      const baselineArray = Array.from(baselinePassingTestsRef.current);
      console.log('[V2Solve] SUBMITTING with state:', { 
        missionId: submissionId, 
        tabSwitchCount: tabSwitchCountRef.current,
        codeLength: submissionCode.length,
        baselineTestsCount: baselineArray.length
      });
      const requestPayload = {
        code: submissionCode,
        tabSwitchCount: tabSwitchCountRef.current,
        baselinePassingTests: baselineArray,
      };
      console.log('[V2Solve] Request payload:', requestPayload);
      const response = await api.post(`/api/v2/missions/${submissionId}/submit`, requestPayload);
      console.log('[V2Solve] Submission response received:', response);
      const data = response.data || response;

      if (!data.success) {
        throw new Error(data.error || 'Submission failed');
      }

      // New async flow: backend returns immediately with redirect URL
      // Show notification and redirect to dashboard
      showSnackbar(data.message || 'Submission received! Grading in progress...', 'success');
      setIsRunningTests(false);

      // Store isLast flag in localStorage if this was the last mission
      if (data.isLast === true) {
        localStorage.setItem('last_mission_submitted', 'true');
        console.log('[V2Solve] Last mission submitted - will trigger generation on dashboard');
      }

      // Redirect to dashboard immediately - backend processes asynchronously
      // Using setTimeout to allow the snackbar message to be visible briefly
      setTimeout(() => {
        console.log('[V2Solve] Redirecting to dashboard');
        router.push(data.redirectUrl || '/user-dashboard');
      }, 1500); // Show message for 1.5 seconds before redirecting
    } catch (err: any) {
      console.error('[V2Solve] Submit error:', err);
      showSnackbar(err.message || 'Submission failed', 'error');
      setIsRunningTests(false);
    } finally {
      setIsSubmitting(false);
    }
  }, [showSnackbar, router]);

  // Sync performSubmit to ref for use in timer effect (avoids dependency array issues)
  useEffect(() => {
    performSubmitRef.current = performSubmit;
  }, [performSubmit]);

  // User-initiated submit handler
  const handleSubmit = useCallback(async () => {
    if (!id || typeof id !== 'string') return;

    // Allow submission even if expired (for auto-submit), but prevent duplicate submissions
    if (isSubmittingRef.current) {
      return;
    }

    // Check if mission is already completed
    if (missionStatusRef.current === 'passed' || missionStatusRef.current === 'failed') {
      return;
    }

    // Get current code from editor or state
    const currentCode = editorRef.current?.getValue() || code;
    if (!currentCode.trim()) return;

    await performSubmit(id, currentCode);
  }, [id, code, performSubmit]);

  // Timer logic with auto-submit on expiration
  useEffect(() => {
    if (!mission?.startedAt || !mission?.timeLimitMinutes || !id || typeof id !== 'string') return;
    
    // Stop timer if mission is completed or grade modal is shown
    const isCompleted = mission.status === 'passed' || mission.status === 'failed';
    if (isCompleted || showGradeModal) {
      return; // Don't run timer if completed or modal is shown
    }

    const durationMs = mission.timeLimitMinutes * 60 * 1000;
    const missionId = id;

    const updateTimer = () => {
      const remaining = calculateTimeRemaining(mission.startedAt!, durationMs);
      const status = getTimerStatus(mission.startedAt!, durationMs);

      setTimeRemaining(remaining);
      setTimerStatus(status);

      // Handle expiration - auto-submit if not already submitted
      if (status === 'expired' && editorRef.current) {
        editorRef.current.updateOptions({ readOnly: true });
        
        // Auto-submit once when timer expires (only if mission is not already completed)
        // Check code from editor ref to avoid dependency on state
        const currentCode = editorRef.current.getValue();
        if (!hasAutoSubmittedRef.current && !isSubmittingRef.current && !isCompleted && currentCode.trim()) {
          hasAutoSubmittedRef.current = true;
          showSnackbarRef.current('Time expired! Submitting automatically...', 'info');
          
          // Trigger auto-submit after a short delay
          setTimeout(() => {
            if (performSubmitRef.current) {
              performSubmitRef.current(missionId, currentCode);
            }
          }, 500);
        }
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [mission?.startedAt, mission?.timeLimitMinutes, mission?.status, id, showGradeModal]);

  // Tab switch tracking
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        console.log('[V2Solve] Tab visibility: hidden');
        wasVisibleRef.current = false;
      } else {
        console.log('[V2Solve] Tab visibility: visible, wasVisibleRef:', wasVisibleRef.current);
        if (!wasVisibleRef.current) {
          setTabSwitchCount((prev) => {
            const newCount = prev + 1;
            console.log('[V2Solve] Tab switch detected! New count:', newCount);
            return newCount;
          });
          setShowTabSwitchWarning(true);
          setTimeout(() => setShowTabSwitchWarning(false), 3000);
        }
        wasVisibleRef.current = true;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Global copy/paste blocking for entire page (scenario, mission details, etc)
  useEffect(() => {
    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      showSnackbar('❌ Copy is disabled during missions', 'error');
    };

    const handleCut = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      showSnackbar('❌ Cut is disabled during missions', 'error');
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      showSnackbar('❌ Paste is not allowed. Please type your content manually.', 'error');
    };

    // Block right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      showSnackbar('❌ Right-click is disabled during missions', 'error');
    };

    // Copy/paste on entire document
    document.addEventListener('copy', handleCopy, true);
    document.addEventListener('cut', handleCut, true);
    document.addEventListener('paste', handlePaste, true);
    document.addEventListener('contextmenu', handleContextMenu, true);

    // Also block keyboard shortcuts globally
    const handleKeyDown = (e: KeyboardEvent) => {
      // Block Ctrl/Cmd + C (copy)
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        e.preventDefault();
        showSnackbar('❌ Copy is disabled during missions', 'error');
      }
      // Block Ctrl/Cmd + X (cut)
      if ((e.ctrlKey || e.metaKey) && e.key === 'x') {
        e.preventDefault();
        showSnackbar('❌ Cut is disabled during missions', 'error');
      }
      // Block Ctrl/Cmd + V (paste)
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        e.preventDefault();
        showSnackbar('❌ Paste is not allowed. Please type your content manually.', 'error');
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('copy', handleCopy, true);
      document.removeEventListener('cut', handleCut, true);
      document.removeEventListener('paste', handlePaste, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [showSnackbar]);

  // Auto-save code
  useEffect(() => {
    if (id && code) {
      localStorage.setItem(`v2_mission_${id}_code`, code);
    }
  }, [id, code]);

  // Monaco editor handlers
  const handleEditorMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.updateOptions({
      readOnly: isSubmitting || timerStatus === 'expired',
      contextmenu: false,
    });
    editor.focus();

    // Initialize previous code ref with current editor value
    previousCodeRef.current = editor.getValue();

    // Block paste by reverting content immediately after paste
    editor.onDidPaste(() => {
      // Revert to previous code content
      isRevertingRef.current = true;
      const model = editor.getModel();
      if (model) {
        editor.setValue(previousCodeRef.current);
        // Move cursor to end
        const lineCount = model.getLineCount();
        editor.setPosition({ lineNumber: lineCount, column: model.getLineMaxColumn(lineCount) });
      }
      showSnackbar('❌ Paste is not allowed. Please type your code manually.', 'error');
      setTimeout(() => {
        isRevertingRef.current = false;
      }, 100);
    });

    // Block copy via keyboard (Cmd/Ctrl + C)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyC, () => {
      showSnackbar('❌ Copy is disabled during missions', 'error');
      // Return nothing to prevent default behavior
    });

    // Block paste via keyboard (Cmd/Ctrl + V)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyV, () => {
      // Revert to previous code
      isRevertingRef.current = true;
      const model = editor.getModel();
      if (model) {
        editor.setValue(previousCodeRef.current);
        const lineCount = model.getLineCount();
        editor.setPosition({ lineNumber: lineCount, column: model.getLineMaxColumn(lineCount) });
      }
      showSnackbar('❌ Paste is not allowed. Please type your code manually.', 'error');
      setTimeout(() => {
        isRevertingRef.current = false;
      }, 100);
      // Return nothing to prevent default behavior
    });

    // Block cut via keyboard (Cmd/Ctrl + X)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyX, () => {
      showSnackbar('❌ Cut is disabled during missions', 'error');
      // Return nothing to prevent default behavior
    });
  };

  const handleEditorChange: OnChange = (value) => {
    if (!isSubmitting && timerStatus !== 'expired') {
      const newCode = value || '';
      
      // If we're reverting a paste, don't update previousCodeRef
      if (!isRevertingRef.current) {
        previousCodeRef.current = newCode;
      }
      
      setCode(newCode);
    }
  };

  // Reset code to initial sabotaged code
  const handleResetCode = useCallback(() => {
    if (!mission?.sabotagedCode) return;
    
    if (confirm('Are you sure you want to reset the code to the original? This will discard all your changes.')) {
      // Unescape newlines if they're stored as literal \n
      const resetCode = mission.sabotagedCode.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
      setCode(resetCode);
      previousCodeRef.current = resetCode;
      
      // Clear saved code from localStorage
      if (id && typeof id === 'string') {
        localStorage.removeItem(`v2_mission_${id}_code`);
      }
      
      // Update editor if mounted
      if (editorRef.current) {
        const resetCode = mission.sabotagedCode.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        editorRef.current.setValue(resetCode);
      }
      
      showSnackbar('Code reset to original', 'info');
    }
  }, [mission?.sabotagedCode, id, showSnackbar]);

  // Run tests (practice - no submission)
  const handleRunTests = async () => {
    if (!id || typeof id !== 'string' || !code.trim()) return;

    if (timerStatus === 'expired' || isSubmitting || isCompleted) {
      showSnackbar('Cannot run tests - time expired or submission in progress.', 'error');
      return;
    }

    setIsRunningTests(true);
    setActivePanel('tests');

    try {
      const response = await api.post(`/api/v2/missions/${id}/run`, { code });
      const data = response.data || response;

      if (!data.success) {
        throw new Error(data.error || 'Failed to run tests');
      }

      // Update test results
      setTestResults(data.results);

      if (data.passed) {
        showSnackbar('All tests passed! Ready to submit.', 'success');
      } else {
        showSnackbar(`${data.results.failedTests} tests failed. Keep trying!`, 'info');
      }
    } catch (err: any) {
      console.error('[V2Solve] Run tests error:', err);
      showSnackbar(err.message || 'Failed to run tests', 'error');
    } finally {
      setIsRunningTests(false);
    }
  };


  // Go back
  const handleGoBack = () => {
    router.push(`/v2/missions/${id}`);
  };

  if (isLoading) {
    return (
      <>
        <Head>
          <title>Loading Mission | Velric</title>
        </Head>
        <main className="bg-[#0D0D0D] text-white h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" text="Loading mission..." />
        </main>
      </>
    );
  }

  if (error || !mission) {
    return (
      <>
        <Head>
          <title>Error | Velric</title>
        </Head>
        <main className="bg-[#0D0D0D] text-white h-screen flex items-center justify-center">
          <div className="text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-4">Error Loading Mission</h1>
            <p className="text-gray-400 mb-6">{error}</p>
            <button
              onClick={() => router.push('/v2/missions')}
              className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              Back to Missions
            </button>
          </div>
        </main>
      </>
    );
  }

  const isCompleted = mission.status === 'passed' || mission.status === 'failed';

  return (
    <>
      <Head>
        <title>{mission.title} | Velric V2</title>
        <meta name="description" content={mission.description} />
      </Head>

      <main className="bg-[#0D0D0D] text-white h-screen flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="h-14 bg-[#1C1C1E] border-b border-white/10 flex items-center justify-between px-6 flex-shrink-0 z-10">
          <div className="flex items-center gap-4">
            <button
              onClick={handleGoBack}
              className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm font-medium"
            >
              <ArrowLeft strokeWidth={1.1} className="w-4 h-4" />
              Back
            </button>
            <div className="h-4 w-px bg-white/20" />
            <span className="text-sm text-white font-medium truncate max-w-[300px]">{mission.title}</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Tab Switch Warning */}
            {tabSwitchCount > 0 && (
              <span className="px-3 py-1 bg-yellow-500/20 border border-yellow-500/30 rounded-lg text-yellow-300 text-xs font-medium">
                {tabSwitchCount} tab switch{tabSwitchCount !== 1 ? 'es' : ''}
              </span>
            )}

            {/* Timer */}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono text-sm font-semibold ${
              timerStatus === 'expired'
                ? 'bg-red-500/20 border border-red-500/30 text-red-300'
                : timerStatus === 'low'
                ? 'bg-yellow-500/20 border border-yellow-500/30 text-yellow-300'
                : 'bg-green-500/20 border border-green-500/30 text-green-300'
            }`}>
              <Clock strokeWidth={1.1} className="w-4 h-4" />
              <span>{formatTimeRemaining(timeRemaining)}</span>
            </div>
          </div>
        </div>

        {/* Timer Expired Warning */}
        {timerStatus === 'expired' && !isSubmitting && (
          <div className="px-6 py-3 bg-red-500/20 border-b border-red-500/30 flex-shrink-0">
            <div className="flex items-center gap-2 text-red-300 text-sm font-medium">
              <AlertTriangle strokeWidth={1.1} className="w-4 h-4" />
              <span>Time has expired! Submitting automatically...</span>
            </div>
          </div>
        )}

        {/* Auto-submitting message */}
        {timerStatus === 'expired' && isSubmitting && (
          <div className="px-6 py-3 bg-purple-500/20 border-b border-purple-500/30 flex-shrink-0">
            <div className="flex items-center gap-2 text-purple-300 text-sm font-medium">
              <Loader2 strokeWidth={1.1} className="w-4 h-4 animate-spin" />
              <span>Time expired. Submitting your code...</span>
            </div>
          </div>
        )}

        {/* Main Content - Two Panel Layout */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Problem Description / Tests */}
          <div className="w-[400px] border-r border-white/10 flex-shrink-0 flex flex-col bg-[#1C1C1E]">
            {/* Panel Tabs */}
            <div className="flex border-b border-white/10">
              <button
                onClick={() => setActivePanel('description')}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activePanel === 'description'
                    ? 'text-white border-b-2 border-purple-600 bg-white/5'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Description
              </button>
              <button
                onClick={() => setActivePanel('tests')}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activePanel === 'tests'
                    ? 'text-white border-b-2 border-purple-600 bg-white/5'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Tests
                {visibleTestCounts && (
                  <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${
                    visibleTestCounts.failed === 0
                      ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                      : 'bg-red-500/20 text-red-300 border border-red-500/30'
                  }`}>
                    {visibleTestCounts.passed}/{visibleTestCounts.total}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActivePanel('hints')}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activePanel === 'hints'
                    ? 'text-white border-b-2 border-purple-600 bg-white/5'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Hints
              </button>
            </div>

            {/* Panel Content */}
            <div className="flex-1 overflow-y-auto">
              {activePanel === 'description' && (
                <div className="p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-white mb-2">{mission.title}</h2>
                    <span className={`inline-block px-2 py-1 rounded text-xs font-medium border ${
                      mission.sabotageDifficulty === 'beginner'
                        ? 'bg-green-500/20 text-green-300 border-green-500/30'
                        : mission.sabotageDifficulty === 'intermediate'
                        ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'
                        : 'bg-red-500/20 text-red-300 border-red-500/30'
                    }`}>
                      {mission.sabotageDifficulty}
                    </span>
                  </div>

                  <p className="text-gray-300 text-sm leading-relaxed">{mission.description}</p>

                  {mission.context && (
                    <div className="p-3 bg-purple-500/20 border border-purple-500/30 rounded-lg">
                      <h4 className="text-xs font-semibold text-purple-300 uppercase mb-2">Scenario</h4>
                      <p className="text-sm text-gray-300">{mission.context}</p>
                    </div>
                  )}

                  <div className="p-3 bg-white/5 border border-white/10 rounded-lg">
                    <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Your Task</h4>
                    <p className="text-sm text-gray-300">
                      Find and fix the bug in the code. The code has a subtle issue that causes tests to fail.
                      Once all tests pass, your solution will be graded by AI.
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <Code strokeWidth={1.1} className="w-3.5 h-3.5" />
                      {mission.sabotagedFilename}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock strokeWidth={1.1} className="w-3.5 h-3.5" />
                      {mission.timeLimitMinutes} min
                    </span>
                  </div>
                </div>
              )}

              {activePanel === 'tests' && (
                <TestResultsPanel
                  results={testResults}
                  isLoading={isRunningTests}
                  baselinePassingTests={baselinePassingTests}
                />
              )}

              {activePanel === 'hints' && (
                <div className="p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Lightbulb strokeWidth={1.1} className="w-4 h-4 text-yellow-300" />
                    Hints
                  </h3>
                  {mission.hints && mission.hints.length > 0 ? (
                    <ul className="space-y-2">
                      {mission.hints.map((hint, idx) => (
                        <li key={idx} className="p-3 bg-yellow-500/20 border border-yellow-500/30 rounded-lg text-sm text-gray-300">
                          <span className="text-yellow-300 font-medium mr-2">{idx + 1}.</span>
                          {hint}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-gray-400">No hints available for this mission.</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Code Editor */}
          <div className="flex-1 flex flex-col overflow-hidden bg-[#0D0D0D]">
            {/* Editor Header */}
            <div className="px-4 py-3 bg-[#1C1C1E] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Code strokeWidth={1.1} className="w-4 h-4 text-purple-400" />
                <span className="text-sm font-mono text-gray-300">{mission.sabotagedFilename}</span>
              </div>
              <div className="flex items-center gap-2">
                {/* Reset Code Button */}
                <button
                  onClick={handleResetCode}
                  disabled={isSubmitting || timerStatus === 'expired' || isCompleted || !mission?.sabotagedCode}
                  className="px-4 py-2 bg-white/5 border border-white/10 text-gray-300 rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RotateCcw strokeWidth={1.1} className="w-4 h-4" />
                  Reset Code
                </button>

                {/* Run Tests Button (practice) */}
                <button
                  onClick={handleRunTests}
                  disabled={isRunningTests || isSubmitting || timerStatus === 'expired' || isCompleted}
                  className="px-4 py-2 bg-white/5 border border-white/10 text-gray-300 rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isRunningTests && !isSubmitting ? (
                    <>
                      <Loader2 strokeWidth={1.1} className="w-4 h-4 animate-spin" />
                      Running...
                    </>
                  ) : (
                    <>
                      <Play strokeWidth={1.1} className="w-4 h-4" />
                      Run Tests
                    </>
                  )}
                </button>

                {/* Submit Button (final) */}
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || timerStatus === 'expired' || isCompleted}
                  className="px-5 py-2 bg-purple-600 text-white rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 strokeWidth={1.1} className="w-4 h-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send strokeWidth={1.1} className="w-4 h-4" />
                      Submit
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Monaco Editor */}
            <div className="flex-1 overflow-hidden">
              <Editor
                height="100%"
                language={editorLanguage}
                value={code}
                onChange={handleEditorChange}
                onMount={handleEditorMount}
                theme="vs-dark"
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                  lineNumbers: 'on',
                  wordWrap: 'on',
                  tabSize: 2,
                  insertSpaces: true,
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                  renderWhitespace: 'selection',
                  bracketPairColorization: { enabled: true },
                  readOnly: isSubmitting || timerStatus === 'expired' || isCompleted,
                  contextmenu: false,
                }}
              />
            </div>
          </div>
        </div>

        {/* Tab Switch Warning Toast */}
        <AnimatePresence>
          {showTabSwitchWarning && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-3 bg-yellow-500 text-white rounded-lg flex items-center gap-2 shadow-lg border border-yellow-600"
            >
              <AlertTriangle strokeWidth={1.1} className="w-5 h-5" />
              <span className="font-medium">Tab switch detected! This may affect your score.</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Grade Modal */}
        <AnimatePresence>
          {showGradeModal && gradeResult && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => {
                  setShowGradeModal(false);
                  router.push('/user-dashboard');
                }}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="fixed inset-4 md:inset-10 lg:inset-20 z-50 overflow-auto"
              >
                <div className="min-h-full flex items-center justify-center p-4">
                  <div className="relative w-full max-w-3xl">
                    <button
                      onClick={() => {
                        setShowGradeModal(false);
                        router.push('/user-dashboard');
                      }}
                      className="absolute -top-2 -right-2 p-2 bg-[#1C1C1E] border border-white/10 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition-colors z-10 shadow-sm"
                    >
                      <X strokeWidth={1.1} className="w-5 h-5" />
                    </button>
                    <V2GradeCard
                      grade={{
                        finalScore: gradeResult.finalScore.finalScore,
                        letterGrade: gradeResult.finalScore.letterGrade,
                        aiAnalysis: {
                          codeQuality: gradeResult.aiGrade.codeQuality,
                          efficiency: gradeResult.aiGrade.efficiency,
                          security: gradeResult.aiGrade.security,
                          bestPractices: gradeResult.aiGrade.bestPractices,
                          strengths: gradeResult.aiGrade.strengths,
                          improvements: gradeResult.aiGrade.improvements,
                        },
                        feedback: gradeResult.aiGrade.feedback,
                        penalties: {
                          tabSwitch: gradeResult.finalScore.penalties.tabSwitch,
                          attempts: gradeResult.finalScore.penalties.attempts,
                        },
                        velricScoreDelta: gradeResult.velricScoreDelta,
                      }}
                      testResults={{
                        passed: testResults?.passedTests || 0,
                        total: testResults?.totalTests || 0,
                      }}
                      timeTaken={mission.startedAt
                        ? Math.floor((Date.now() - new Date(mission.startedAt).getTime()) / 1000)
                        : 0
                      }
                      timeLimit={mission.timeLimitMinutes * 60}
                      attemptCount={mission.attemptCount}
                      missionStatus={mission.status === 'passed' || mission.status === 'failed' ? mission.status : undefined}
                    />
                    <div className="flex flex-col items-center gap-4 mt-6">
                      {/* Primary CTA - Share Progress */}
                      <button
                        onClick={() => router.push('/wrapped')}
                        className="flex items-center justify-center px-8 py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white rounded-lg font-bold shadow-lg hover:shadow-xl transition-all text-sm uppercase tracking-wide"
                      >
                        Share your progress
                      </button>
                      
                      {/* Secondary CTA - Dashboard */}
                      <button
                        onClick={() => router.push('/user-dashboard')}
                        className="flex items-center justify-center px-6 py-3 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors"
                      >
                        Go to Dashboard
                      </button>

                      {/* Secondary actions */}
                      <div className="flex justify-center gap-4">
                        <button
                          onClick={() => router.push(`/v2/missions/${id}`)}
                          className="flex items-center justify-center px-6 py-3 bg-white/5 border border-white/10 text-gray-400 hover:text-white rounded-lg font-medium hover:bg-white/10 transition-colors"
                        >
                          View Details
                        </button>
                        <button
                          onClick={() => router.push('/v2/missions')}
                          className="flex items-center justify-center px-6 py-3 bg-white/10 border border-white/20 text-white rounded-lg font-medium hover:bg-white/20 transition-colors"
                        >
                          Back to Missions
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}

/**
 * V3 Mission Detail Page
 *
 * V2-style two-panel layout with:
 * - Left panel: Description, Tests, Console, Hints tabs
 * - Right panel: Code editor
 * - Full-height immersive experience
 */

import { useState, useEffect, useRef, ReactElement, useCallback } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Clock,
  Code,
  Zap,
  Play,
  CheckCircle,
  XCircle,
  MinusCircle,
  Target,
  Lightbulb,
  BookOpen,
  Loader2,
  Terminal,
  RotateCcw,
  Send,
  AlertCircle,
  Award,
  TrendingUp,
  Star,
  EyeOff,
  Timer,
} from 'lucide-react';
import { NextPageWithLayout } from '../../_app';
import LoadingSpinner from '@/components/LoadingSpinner';
import { api } from '@/utils/apiClient';
import { useSnackbar } from '@/hooks/useSnackbar';
import { ProtectedDashboardRoute } from '@/components/auth/ProtectedRoute';
import GeneralInstructionsModal from '@/components/GeneralInstructionsModal';
import FullscreenExitWarningModal from '@/components/FullscreenExitWarningModal';
import type { OnMount, OnChange } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';

// Dynamic import for Monaco Editor
const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-[#0D0D0D]">
      <Loader2 className="w-8 h-8 animate-spin text-[#A855F7]" />
    </div>
  ),
});

interface V3Mission {
  id: string;
  problem_id: string;
  status: string;
  challenge_title: string;
  challenge_description: string;
  challenge_difficulty: string;
  challenge_estimated_time_hours: string;
  requirements_summary: string;
  requirements_specifications: string[];
  requirements_constraints: string[];
  starter_code_text: string;
  starter_code_language: string;
  hints: string[];
  learning_objectives: string[];
}

interface TestResult {
  passed: boolean;
  total_tests: number;
  passed_count: number;
  failed_count: number;
  output: string;
  console_output?: string;
  details?: Array<{
    name: string;
    status: 'passed' | 'failed' | 'not_run';
    error?: string;
  }>;
}

interface GradeResult {
  ai_grade: number;
  final_score: number;
  letter_grade: string;
  grades: Record<string, number>;
  feedback: string;
  summary: string;
  strengths: string[];
  improvements: string[];
  penalties: {
    tab_switch: number;
    attempts: number;
  };
}

interface SubmissionResult {
  tests_passed: boolean;
  total_tests: number;
  passed_count: number;
  failed_count: number;
  test_results: Array<{ name: string; status: 'passed' | 'failed' | 'not_run'; error?: string }>;
  grade?: GradeResult;
  submission_id?: string;
  attempt_number?: number;
}

type PanelTab = 'description' | 'tests' | 'results' | 'hints';

function V3MissionDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const { showSnackbar } = useSnackbar();

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  // Anti-cheat refs
  const previousCodeRef = useRef<string>('');
  const isRevertingRef = useRef(false);
  const wasVisibleRef = useRef(true);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const autoSubmitTriggeredRef = useRef(false);
  const submitSolutionRef = useRef<() => Promise<void>>();

  // State
  const [mission, setMission] = useState<V3Mission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [submissionResult, setSubmissionResult] = useState<SubmissionResult | null>(null);
  const [consoleOutput, setConsoleOutput] = useState<string>('');
  const [revealedHints, setRevealedHints] = useState<number[]>([]);
  const [activePanel, setActivePanel] = useState<PanelTab>('description');
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null); // in seconds
  const [timerStarted, setTimerStarted] = useState(false);

  // Fullscreen tracking state (parity with non-technical missions)
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);
  const [showFullscreenWarning, setShowFullscreenWarning] = useState(false);
  const [penaltyPercentage, setPenaltyPercentage] = useState(0);
  const fullscreenTrackingEnabled = useRef(false);

  // Show general instructions before starting mission (enters fullscreen)
  const [showInstructionsModal, setShowInstructionsModal] = useState(true);

  // Check if mission is completed (locked) - completed when graded, regardless of test results
  const isCompleted = mission?.status === 'completed' || !!submissionResult?.grade;

  // Initialize fullscreen tracking when instructions are accepted
  const handleInstructionsAgree = useCallback(() => {
    setShowInstructionsModal(false);
    fullscreenTrackingEnabled.current = true;
  }, []);

  // Fetch mission and submission (if completed)
  useEffect(() => {
    if (!id || typeof id !== 'string') return;

    const fetchMission = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await api.get(`/api/v3/missions/${id}`);
        const data = response.data || response;

        if (data.success && data.mission) {
          setMission(data.mission);
          // Load saved code or use starter code
          const savedCode = localStorage.getItem(`v3_mission_${id}_code`);
          setCode(savedCode || data.mission.starter_code_text || '');

          // If mission is completed, fetch submission data
          if (data.mission.status === 'completed') {
            fetchSubmission(id);
          }
        } else {
          setError(data.error || 'Failed to load mission');
        }
      } catch (err: any) {
        console.error('[V3Mission] Error fetching mission:', err);
        setError(err.message || 'Failed to load mission');
      } finally {
        setIsLoading(false);
      }
    };

    const fetchSubmission = async (missionId: string) => {
      try {
        const response = await api.get(`/api/v3/missions/${missionId}/submission`);
        const data = response.data || response;

        if (data.success && data.submission) {
          const sub = data.submission;
          setSubmissionResult({
            tests_passed: sub.tests_passed,
            total_tests: sub.tests_total,
            passed_count: sub.tests_passed_count,
            failed_count: sub.tests_failed_count,
            test_results: sub.test_results || [],
            grade: {
              ai_grade: sub.ai_grade,
              final_score: sub.final_score,
              letter_grade: sub.letter_grade,
              grades: sub.grades || {},
              feedback: sub.feedback || '',
              summary: sub.summary || '',
              strengths: sub.strengths || [],
              improvements: sub.improvements || [],
              penalties: {
                tab_switch: sub.tab_switch_penalty || 0,
                attempts: sub.attempt_penalty || 0,
              },
            },
            submission_id: sub.id,
            attempt_number: sub.attempt_number,
          });

          // Also load the submitted code
          if (sub.submitted_code) {
            setCode(sub.submitted_code);
          }

          // Switch to results tab to show the grade
          setActivePanel('results');
        }
      } catch (err: any) {
        console.error('[V3Mission] Error fetching submission:', err);
        // Don't set error - mission still loads, just no submission data
      }
    };

    fetchMission();
  }, [id]);

  // Auto-save code
  useEffect(() => {
    if (id && code) {
      localStorage.setItem(`v3_mission_${id}_code`, code);
    }
  }, [id, code]);

  // Fullscreen change detection (exit warnings)
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        // @ts-ignore legacy vendor prefixes
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );

      const wasFullscreen = isFullscreen;
      setIsFullscreen(isCurrentlyFullscreen);

      // Only track exits if tracking is enabled and mission not yet completed
      if (
        fullscreenTrackingEnabled.current &&
        wasFullscreen &&
        !isCurrentlyFullscreen &&
        !isCompleted
      ) {
        const newExitCount = fullscreenExitCount + 1;
        setFullscreenExitCount(newExitCount);

        // Simple penalty visualization mirroring non-technical behavior
        if (newExitCount >= 2) {
          setPenaltyPercentage(50);
        }

        setShowFullscreenWarning(true);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange as any);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange as any);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange as any);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange as any);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange as any);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange as any);
    };
  }, [isFullscreen, fullscreenExitCount, isCompleted]);

  const requestFullscreen = useCallback(async (): Promise<boolean> => {
    try {
      const elem = document.documentElement;

      if (elem.requestFullscreen) {
        await elem.requestFullscreen();
      } else if ((elem as any).webkitRequestFullscreen) {
        await (elem as any).webkitRequestFullscreen();
      } else if ((elem as any).mozRequestFullScreen) {
        await (elem as any).mozRequestFullScreen();
      } else if ((elem as any).msRequestFullscreen) {
        await (elem as any).msRequestFullscreen();
      }

      return true;
    } catch (error) {
      console.error('[V3Mission] Failed to enter fullscreen:', error);
      return false;
    }
  }, []);

  const handleFullscreenViolationSubmit = useCallback(async () => {
    try {
      setShowFullscreenWarning(false);
      // Trigger the same submission flow as auto-submit / manual submit
      if (submitSolutionRef.current) {
        await submitSolutionRef.current();
      }
    } catch (error) {
      console.error('[V3Mission] Fullscreen violation submit error:', error);
    }
  }, []);

  const handleReEnterFullscreen = useCallback(async () => {
    setShowFullscreenWarning(false);
    await requestFullscreen();
  }, [requestFullscreen]);

  // Initialize and run countdown timer
  useEffect(() => {
    if (!mission || isCompleted || !id || typeof id !== 'string') return;

    // Parse estimated time (in hours) and convert to seconds
    const estimatedHours = parseFloat(mission.challenge_estimated_time_hours) || 1;
    const totalSeconds = Math.floor(estimatedHours * 60 * 60);

    // Check for saved timer state
    const savedTimerKey = `v3_mission_${id}_timer`;
    const savedEndTime = localStorage.getItem(savedTimerKey);

    let endTime: number;
    if (savedEndTime) {
      endTime = parseInt(savedEndTime, 10);
    } else {
      // Start new timer
      endTime = Date.now() + totalSeconds * 1000;
      localStorage.setItem(savedTimerKey, endTime.toString());
    }

    // Calculate remaining time
    const calculateRemaining = () => {
      const remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
      return remaining;
    };

    setTimeRemaining(calculateRemaining());
    setTimerStarted(true);

    // Start countdown interval
    timerIntervalRef.current = setInterval(() => {
      const remaining = calculateRemaining();
      setTimeRemaining(remaining);

      if (remaining <= 0) {
        // Time's up - auto submit
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
      }
    }, 1000);

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [mission, isCompleted, id]);

  // Auto-submit when time runs out
  useEffect(() => {
    if (
      timeRemaining === 0 &&
      !isCompleted &&
      !isSubmitting &&
      !autoSubmitTriggeredRef.current &&
      mission
    ) {
      autoSubmitTriggeredRef.current = true;
      showSnackbar('Time is up! Auto-submitting your solution...', 'warning');
      if (submitSolutionRef.current) {
        submitSolutionRef.current();
      }
    }
  }, [timeRemaining, isCompleted, isSubmitting, mission, showSnackbar]);

  // Anti-cheat: Disable right-click context menu globally at document level
  useEffect(() => {
    const handleGlobalContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      showSnackbar('Right-click is disabled during missions', 'error');
      return false;
    };

    document.addEventListener('contextmenu', handleGlobalContextMenu);
    return () => {
      document.removeEventListener('contextmenu', handleGlobalContextMenu);
    };
  }, [showSnackbar]);

  // Anti-cheat: Disable keyboard shortcuts for dev tools and global paste
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Disable F12
      if (e.key === 'F12') {
        e.preventDefault();
        showSnackbar('Developer tools are disabled during missions', 'error');
        return false;
      }

      // Disable Ctrl+Shift+I (Dev Tools)
      if (e.ctrlKey && e.shiftKey && e.key === 'I') {
        e.preventDefault();
        showSnackbar('Developer tools are disabled during missions', 'error');
        return false;
      }

      // Disable Ctrl+Shift+J (Console)
      if (e.ctrlKey && e.shiftKey && e.key === 'J') {
        e.preventDefault();
        showSnackbar('Developer tools are disabled during missions', 'error');
        return false;
      }

      // Disable Ctrl+Shift+C (Element inspector)
      if (e.ctrlKey && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        showSnackbar('Developer tools are disabled during missions', 'error');
        return false;
      }

      // Disable Ctrl+U (View Source)
      if (e.ctrlKey && e.key === 'u') {
        e.preventDefault();
        showSnackbar('View source is disabled during missions', 'error');
        return false;
      }

      // Disable Cmd+Option+I (Mac Dev Tools)
      if (e.metaKey && e.altKey && e.key === 'i') {
        e.preventDefault();
        showSnackbar('Developer tools are disabled during missions', 'error');
        return false;
      }

      // Disable Cmd+Option+J (Mac Console)
      if (e.metaKey && e.altKey && e.key === 'j') {
        e.preventDefault();
        showSnackbar('Developer tools are disabled during missions', 'error');
        return false;
      }

      // Disable Cmd+Option+U (Mac View Source)
      if (e.metaKey && e.altKey && e.key === 'u') {
        e.preventDefault();
        showSnackbar('View source is disabled during missions', 'error');
        return false;
      }

      // Anti-paste commented out so user can paste
      // if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
      //   const target = e.target as HTMLElement;
      //   const isInEditor = target.closest('.monaco-editor');
      //   if (!isInEditor) {
      //     e.preventDefault();
      //     showSnackbar('Paste is disabled during missions', 'error');
      //     return false;
      //   }
      // }
    };

    // Global paste handler commented out so user can paste
    // const handlePaste = (e: ClipboardEvent) => {
    //   if (!isCompleted) {
    //     e.preventDefault();
    //     showSnackbar('Paste is disabled during missions', 'error');
    //   }
    // };

    document.addEventListener('keydown', handleKeyDown);
    // document.addEventListener('paste', handlePaste);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      // document.removeEventListener('paste', handlePaste);
    };
  }, [showSnackbar, isCompleted]);

  // Track tab switches (anti-cheat) - only count when returning from hidden
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        wasVisibleRef.current = false;
      } else {
        // Only count as a tab switch if we were previously hidden
        if (!wasVisibleRef.current) {
          setTabSwitchCount((prev) => prev + 1);
          setShowTabSwitchWarning(true);
          showSnackbar('⚠️ Tab switch detected! This may affect your score.', 'warning');
          setTimeout(() => setShowTabSwitchWarning(false), 3000);
        }
        wasVisibleRef.current = true;
      }
    };

    // Also track window blur (switching to another app)
    const handleWindowBlur = () => {
      wasVisibleRef.current = false;
    };

    const handleWindowFocus = () => {
      if (!wasVisibleRef.current) {
        setTabSwitchCount((prev) => prev + 1);
        setShowTabSwitchWarning(true);
        showSnackbar('⚠️ Window focus change detected! This may affect your score.', 'warning');
        setTimeout(() => setShowTabSwitchWarning(false), 3000);
      }
      wasVisibleRef.current = true;
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [showSnackbar]);

  // Run tests
  const runTests = useCallback(async () => {
    if (!mission) return;

    setIsRunningTests(true);
    setTestResult(null);
    setActivePanel('tests');

    try {
      const response = await api.post('/api/v3/missions/run-tests', {
        mission_id: mission.id,
        user_code: code,
      });

      const data = response.data || response;

      // Always set test result when we have results (even when success is false)
      const hasResults = data.total_tests != null && (data.results?.length ?? 0) > 0;
      if (data.success || hasResults) {
        const result: TestResult = {
          passed: data.passed ?? false,
          total_tests: data.total_tests ?? 0,
          passed_count: data.passed_count ?? 0,
          failed_count: data.failed_count ?? 0,
          output: data.output || data.stderr || data.error || '',
          console_output: data.console_output || '',
          details: data.results ?? [],
        };
        setTestResult(result);
        setConsoleOutput(data.console_output || data.stderr || data.output || '');

        if (data.success && data.passed) {
          showSnackbar('All tests passed!', 'success');
        } else if (data.success) {
          showSnackbar(`${data.passed_count}/${data.total_tests} tests passed`, 'warning');
        } else {
          showSnackbar(data.error || `${data.failed_count ?? 0} test(s) failed`, 'error');
        }
      } else {
        showSnackbar(data.error || 'Failed to run tests', 'error');
      }
    } catch (err: any) {
      console.error('[V3Mission] Error running tests:', err);
      showSnackbar(err.response?.data?.error || err.message || 'Failed to run tests', 'error');
    } finally {
      setIsRunningTests(false);
    }
  }, [mission, code, showSnackbar]);

  // Submit for grading
  const submitSolution = useCallback(async () => {
    if (!mission) return;

    setIsSubmitting(true);
    setActivePanel('results');

    try {
      const response = await api.post('/api/v3/missions/submit', {
        mission_id: mission.id,
        user_code: code,
        tab_switch_count: tabSwitchCount,
      });

      const data = response.data || response;

      if (data.success) {
        setSubmissionResult({
          tests_passed: data.tests_passed,
          total_tests: data.total_tests,
          passed_count: data.passed_count,
          failed_count: data.failed_count,
          test_results: data.test_results || [],
          grade: data.grade,
          submission_id: data.submission_id,
          attempt_number: data.attempt_number,
        });

        // Also update test result for the tests tab
        setTestResult({
          passed: data.tests_passed,
          total_tests: data.total_tests,
          passed_count: data.passed_count,
          failed_count: data.failed_count,
          output: '',
          details: data.test_results,
        });

        // Mark mission as completed locally when graded (regardless of test results)
        if (data.grade) {
          setMission((prev) => prev ? { ...prev, status: 'completed' } : null);
          // Clear timer from localStorage
          if (id && typeof id === 'string') {
            localStorage.removeItem(`v3_mission_${id}_timer`);
          }
          // Stop timer
          if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current);
            timerIntervalRef.current = null;
          }
          setTimeRemaining(null);
          showSnackbar(`Submitted! Score: ${data.grade.final_score}/10`, 'success');
        } else if (data.tests_passed) {
          showSnackbar('All tests passed!', 'success');
        } else {
          showSnackbar(`${data.passed_count}/${data.total_tests} tests passed`, 'warning');
        }
      } else {
        showSnackbar(data.error || 'Submission failed', 'error');
      }
    } catch (err: any) {
      console.error('[V3Mission] Error submitting:', err);
      showSnackbar(err.response?.data?.error || err.message || 'Submission failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [mission, code, tabSwitchCount, showSnackbar]);

  // Update ref for auto-submit
  useEffect(() => {
    submitSolutionRef.current = submitSolution;
  }, [submitSolution]);

  // Reset code
  const handleResetCode = useCallback(() => {
    if (!mission?.starter_code_text) return;

    if (confirm('Are you sure you want to reset the code? This will discard all your changes.')) {
      setCode(mission.starter_code_text);
      if (id && typeof id === 'string') {
        localStorage.removeItem(`v3_mission_${id}_code`);
      }
      if (editorRef.current) {
        editorRef.current.setValue(mission.starter_code_text);
      }
      showSnackbar('Code reset to starter code', 'info');
    }
  }, [mission?.starter_code_text, id, showSnackbar]);

  // Reveal a hint
  const revealHint = (index: number) => {
    if (!revealedHints.includes(index)) {
      setRevealedHints([...revealedHints, index]);
    }
  };

  // Format time remaining for display
  const formatTimeRemaining = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  // Get timer color based on time remaining
  const getTimerColor = (seconds: number): string => {
    const totalSeconds = parseFloat(mission?.challenge_estimated_time_hours || '1') * 3600;
    const percentRemaining = seconds / totalSeconds;

    if (percentRemaining <= 0.1) return 'text-red-500 animate-pulse';
    if (percentRemaining <= 0.25) return 'text-red-400';
    if (percentRemaining <= 0.5) return 'text-yellow-400';
    return 'text-green-400';
  };

  // Anti-cheat: Prevent right-click context menu on left panel
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    showSnackbar('Right-click is disabled during missions', 'error');
    return false;
  }, [showSnackbar]);

  // Anti-cheat: Prevent copy on left panel
  const handleCopy = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault();
    showSnackbar('Copying is disabled during missions', 'error');
    return false;
  }, [showSnackbar]);

  // Anti-cheat: Prevent drag start
  const handleDragStart = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    return false;
  }, []);

  // Monaco editor handlers with anti-cheat measures
  const handleEditorMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.focus();

    // Initialize previous code ref
    previousCodeRef.current = editor.getValue();

    // Disable copy (Ctrl/Cmd + C)
    editor.addCommand(
      // eslint-disable-next-line no-bitwise
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyC,
      () => {
        showSnackbar('❌ Copy is disabled during missions', 'error');
      }
    );

    // Disable cut (Ctrl/Cmd + X)
    editor.addCommand(
      // eslint-disable-next-line no-bitwise
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyX,
      () => {
        showSnackbar('❌ Cut is disabled during missions', 'error');
      }
    );

    // Anti-paste commented out so user can paste
    // editor.addCommand(
    //   monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyV,
    //   () => {
    //     showSnackbar('❌ Paste is not allowed. Please type your code manually.', 'error');
    //   }
    // );
    // editor.onDidPaste(() => {
    //   if (isRevertingRef.current) return;
    //   isRevertingRef.current = true;
    //   const model = editor.getModel();
    //   if (model) {
    //     editor.setValue(previousCodeRef.current);
    //     const lineCount = model.getLineCount();
    //     editor.setPosition({
    //       lineNumber: lineCount,
    //       column: model.getLineMaxColumn(lineCount),
    //     });
    //   }
    //   showSnackbar('❌ Paste is not allowed. Please type your code manually.', 'error');
    //   setTimeout(() => { isRevertingRef.current = false; }, 100);
    // });

    // Disable drag and drop
    editor.getDomNode()?.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showSnackbar('❌ Drag and drop is disabled during missions', 'error');
    });

    editor.getDomNode()?.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    // Disable right-click context menu at DOM level (anti-cheat)
    editor.getDomNode()?.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showSnackbar('Right-click is disabled during missions', 'error');
    });

    // Also add to the editor container (parent element)
    const editorContainer = editor.getDomNode()?.parentElement;
    if (editorContainer) {
      editorContainer.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    }
  };

  const handleEditorChange: OnChange = (value) => {
    // Only update previous code if not reverting (to prevent paste from being saved)
    if (!isRevertingRef.current) {
      previousCodeRef.current = value || '';
    }
    setCode(value || '');
  };

  // Parse difficulty for display
  const getDifficultyInfo = (difficulty: string) => {
    const match = difficulty?.match(/(\d+)\/10/);
    const score = match ? parseInt(match[1]) : 5;

    if (score <= 3) return { label: 'Beginner', color: 'text-green-400', bg: 'bg-green-500/20', border: 'border-green-500/30' };
    if (score <= 6) return { label: 'Intermediate', color: 'text-yellow-400', bg: 'bg-yellow-500/20', border: 'border-yellow-500/30' };
    return { label: 'Advanced', color: 'text-red-400', bg: 'bg-red-500/20', border: 'border-red-500/30' };
  };

  // Go back
  const handleGoBack = () => {
    router.push('/missions');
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
              onClick={() => router.push('/missions')}
              className="px-6 py-3 bg-[#A855F7] text-black rounded-lg font-medium hover:bg-[#9333EA] transition-colors"
            >
              Back to Missions
            </button>
          </div>
        </main>
      </>
    );
  }

  const difficultyInfo = getDifficultyInfo(mission.challenge_difficulty);

  return (
    <>
      <Head>
        <title>{mission.challenge_title} | Velric V3</title>
        <meta name="description" content={mission.challenge_description} />
        {/* Anti-cheat: Prevent text selection and context menu globally */}
        <style>{`
          .mission-protected {
            -webkit-user-select: none;
            -moz-user-select: none;
            -ms-user-select: none;
            user-select: none;
            -webkit-touch-callout: none;
          }
          .mission-protected * {
            -webkit-user-drag: none;
            -khtml-user-drag: none;
            -moz-user-drag: none;
            -o-user-drag: none;
            user-drag: none;
          }
        `}</style>
      </Head>

      {/* General Instructions & Fullscreen modal (only when not completed) */}
      {!isCompleted && (
        <GeneralInstructionsModal
          isOpen={showInstructionsModal}
          onClose={() => router.push('/missions')}
          onAgree={handleInstructionsAgree}
        />
      )}

      <main
        className="bg-[#0D0D0D] text-white h-screen flex flex-col overflow-hidden"
        onContextMenu={handleContextMenu}
      >
        {/* Top Bar */}
        <div className="h-14 bg-[#1C1C1E] border-b border-white/10 flex items-center justify-between px-6 flex-shrink-0 z-10">
          <div className="flex items-center gap-4">
            <button
              onClick={handleGoBack}
              className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm font-medium"
            >
              <ArrowLeft strokeWidth={1.5} className="w-4 h-4" />
              Back
            </button>
            <div className="h-4 w-px bg-white/20" />
            <span className="text-sm text-white font-medium truncate max-w-[300px]">{mission.challenge_title}</span>
            <span className={`px-2 py-0.5 rounded text-xs font-medium border ${difficultyInfo.bg} ${difficultyInfo.color} ${difficultyInfo.border}`}>
              {mission.challenge_difficulty}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Countdown Timer */}
            {!isCompleted && timeRemaining !== null && (
              <span className={`text-sm font-mono font-bold flex items-center gap-1.5 px-3 py-1 rounded-lg border ${
                timeRemaining <= parseFloat(mission.challenge_estimated_time_hours || '1') * 360
                  ? 'bg-red-500/20 border-red-500/30'
                  : timeRemaining <= parseFloat(mission.challenge_estimated_time_hours || '1') * 900
                    ? 'bg-yellow-500/20 border-yellow-500/30'
                    : 'bg-green-500/20 border-green-500/30'
              } ${getTimerColor(timeRemaining)}`}>
                <Timer strokeWidth={2} className="w-4 h-4" />
                {formatTimeRemaining(timeRemaining)}
              </span>
            )}
            {isCompleted && (
              <span className="text-sm text-gray-400 flex items-center gap-1">
                <Clock strokeWidth={1.5} className="w-4 h-4" />
                {mission.challenge_estimated_time_hours}h
              </span>
            )}
            <span className="text-sm text-gray-400 flex items-center gap-1">
              <Code strokeWidth={1.5} className="w-4 h-4" />
              {mission.starter_code_language}
            </span>
            {/* Tab switch count (anti-cheat indicator) */}
            {tabSwitchCount > 0 && (
              <span className={`text-sm flex items-center gap-1 px-2 py-0.5 rounded ${
                tabSwitchCount >= 3
                  ? 'text-red-400 bg-red-500/20'
                  : 'text-yellow-400 bg-yellow-500/20'
              }`}>
                <EyeOff strokeWidth={1.5} className="w-4 h-4" />
                {tabSwitchCount} tab switch{tabSwitchCount !== 1 ? 'es' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Main Content - Two Panel Layout */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Description / Tests / Console / Hints */}
          {/* Anti-cheat: Disable right-click, copy, and text selection */}
          <div
            className="w-[420px] border-r border-white/10 flex-shrink-0 flex flex-col bg-[#1C1C1E] select-none mission-protected"
            onContextMenu={handleContextMenu}
            onCopy={handleCopy}
            onDragStart={handleDragStart}
          >
            {/* Panel Tabs */}
            <div className="flex border-b border-white/10">
              <button
                onClick={() => setActivePanel('description')}
                className={`flex-1 px-3 py-3 text-sm font-medium transition-colors ${
                  activePanel === 'description'
                    ? 'text-white border-b-2 border-[#A855F7] bg-white/5'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Description
              </button>
              <button
                onClick={() => setActivePanel('tests')}
                className={`flex-1 px-3 py-3 text-sm font-medium transition-colors ${
                  activePanel === 'tests'
                    ? 'text-white border-b-2 border-[#A855F7] bg-white/5'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Tests
                {testResult && (
                  <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${
                    testResult.passed
                      ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                      : 'bg-red-500/20 text-red-300 border border-red-500/30'
                  }`}>
                    {testResult.passed_count}/{testResult.total_tests}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActivePanel('results')}
                className={`flex-1 px-3 py-3 text-sm font-medium transition-colors ${
                  activePanel === 'results'
                    ? 'text-white border-b-2 border-[#A855F7] bg-white/5'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Results
                {submissionResult?.grade && (
                  <span className="ml-2 px-1.5 py-0.5 rounded text-xs bg-[#A855F7]/20 text-[#A855F7] border border-[#A855F7]/30">
                    {submissionResult.grade.final_score}/10
                  </span>
                )}
              </button>
              <button
                onClick={() => setActivePanel('hints')}
                className={`flex-1 px-3 py-3 text-sm font-medium transition-colors ${
                  activePanel === 'hints'
                    ? 'text-white border-b-2 border-[#A855F7] bg-white/5'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Hints
              </button>
            </div>

            {/* Panel Content */}
            <div className="flex-1 overflow-y-auto">
              {/* Description Tab */}
              {activePanel === 'description' && (
                <div className="p-5 space-y-5">
                  {/* Challenge */}
                  <div>
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
                      <Target strokeWidth={1.5} className="w-4 h-4 text-[#A855F7]" />
                      Challenge
                    </h3>
                    <p className="text-gray-300 text-sm leading-relaxed">{mission.challenge_description}</p>
                  </div>

                  {/* Requirements */}
                  <div>
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
                      <Zap strokeWidth={1.5} className="w-4 h-4 text-[#A855F7]" />
                      Requirements
                    </h3>
                    <p className="text-gray-400 text-sm mb-3">{mission.requirements_summary}</p>

                    {mission.requirements_specifications?.length > 0 && (
                      <div className="mb-3">
                        <h4 className="text-xs font-medium text-gray-500 uppercase mb-2">Specifications</h4>
                        <ul className="space-y-1.5">
                          {mission.requirements_specifications.map((spec, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                              <CheckCircle strokeWidth={1.5} className="w-3.5 h-3.5 text-green-500 mt-0.5 flex-shrink-0" />
                              <span>{spec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {mission.requirements_constraints?.length > 0 && (
                      <div>
                        <h4 className="text-xs font-medium text-gray-500 uppercase mb-2">Constraints</h4>
                        <ul className="space-y-1.5">
                          {mission.requirements_constraints.map((constraint, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                              <XCircle strokeWidth={1.5} className="w-3.5 h-3.5 text-red-500 mt-0.5 flex-shrink-0" />
                              <span>{constraint}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Learning Objectives */}
                  {mission.learning_objectives?.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
                        <BookOpen strokeWidth={1.5} className="w-4 h-4 text-blue-400" />
                        Learning Objectives
                      </h3>
                      <ul className="space-y-1.5">
                        {mission.learning_objectives.map((obj, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                            <span className="text-blue-400">•</span>
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Tests Tab */}
              {activePanel === 'tests' && (
                <div className="p-5">
                  {isRunningTests ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <Loader2 className="w-8 h-8 animate-spin text-[#A855F7] mb-4" />
                      <p className="text-gray-400 text-sm">Running tests...</p>
                    </div>
                  ) : testResult ? (
                    <div className="space-y-4">
                      {/* Console Output (if any) */}
                      {consoleOutput && (
                        <div className="bg-[#0a0a0a] border border-white/10 rounded-lg overflow-hidden">
                          <div className="px-3 py-2 bg-white/5 border-b border-white/10 flex items-center gap-2">
                            <Terminal strokeWidth={1.5} className="w-3.5 h-3.5 text-[#A855F7]" />
                            <span className="text-xs font-medium text-gray-400">Console Output</span>
                          </div>
                          <pre className="p-3 text-sm text-green-400 font-mono overflow-x-auto max-h-32 overflow-y-auto whitespace-pre-wrap">
                            {consoleOutput}
                          </pre>
                        </div>
                      )}

                      {/* Summary */}
                      <div className={`p-4 rounded-lg border ${
                        testResult.passed
                          ? 'bg-green-500/10 border-green-500/30'
                          : 'bg-red-500/10 border-red-500/30'
                      }`}>
                        <div className="flex items-center gap-3">
                          {testResult.passed ? (
                            <CheckCircle className="w-6 h-6 text-green-500" />
                          ) : (
                            <XCircle className="w-6 h-6 text-red-500" />
                          )}
                          <div>
                            <span className="font-semibold text-white">
                              {testResult.passed_count}/{testResult.total_tests} Tests Passed
                            </span>
                            <p className="text-sm text-gray-400">
                              {testResult.passed ? 'Great job!' : `${testResult.failed_count} tests need attention`}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Individual Test Results */}
                      {testResult.details && testResult.details.length > 0 && (
                        <div className="space-y-2">
                          {testResult.details.map((test, i) => {
                            const isPassed = test.status === 'passed';
                            const isFailed = test.status === 'failed';
                            const isNotRun = test.status === 'not_run';
                            return (
                              <div
                                key={i}
                                className={`p-3 rounded-lg border ${
                                  isPassed
                                    ? 'bg-green-500/5 border-green-500/20'
                                    : isFailed
                                    ? 'bg-red-500/5 border-red-500/20'
                                    : 'bg-gray-500/5 border-gray-500/20'
                                }`}
                              >
                                <div className="flex items-start gap-2">
                                  {isPassed ? (
                                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                                  ) : isFailed ? (
                                    <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                                  ) : (
                                    <MinusCircle className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <span className={`text-sm font-medium ${
                                      isPassed ? 'text-green-400' : isFailed ? 'text-red-400' : 'text-gray-400'
                                    }`}>
                                      {test.name}
                                      {isNotRun && (
                                        <span className="text-gray-500 font-normal ml-1">(not run)</span>
                                      )}
                                    </span>
                                    {test.error && (
                                      <pre className="mt-2 text-xs text-red-300 bg-black/40 p-2 rounded overflow-x-auto whitespace-pre-wrap">
                                        {test.error}
                                      </pre>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Play className="w-12 h-12 text-gray-600 mb-4" />
                      <p className="text-gray-400 text-sm mb-2">No test results yet</p>
                      <p className="text-gray-500 text-xs">Click "Run Tests" to execute your code</p>
                    </div>
                  )}
                </div>
              )}

              {/* Results Tab */}
              {activePanel === 'results' && (
                <div className="p-5">
                  {isSubmitting ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <Loader2 className="w-8 h-8 animate-spin text-[#A855F7] mb-4" />
                      <p className="text-gray-400 text-sm">Submitting and grading...</p>
                    </div>
                  ) : submissionResult?.grade ? (
                    <div className="space-y-4">
                      {/* Grade Summary */}
                      <div className="bg-gradient-to-br from-[#A855F7]/20 to-[#A855F7]/5 border border-[#A855F7]/30 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-14 h-14 rounded-full bg-[#A855F7]/20 flex items-center justify-center">
                              <span className="text-2xl font-bold text-[#A855F7]">
                                {submissionResult.grade.final_score.toFixed(1)}
                              </span>
                            </div>
                            <div>
                              <p className="text-white font-semibold text-lg">
                                {submissionResult.grade.final_score}/10
                              </p>
                              <p className="text-gray-400 text-xs">
                                Attempt #{submissionResult.attempt_number}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-500">Tests</p>
                            <p className={`font-medium ${submissionResult.tests_passed ? 'text-green-400' : 'text-red-400'}`}>
                              {submissionResult.passed_count}/{submissionResult.total_tests}
                            </p>
                          </div>
                        </div>
                        <p className="text-sm text-gray-300">{submissionResult.grade.summary}</p>
                      </div>

                      {/* Category Scores */}
                      <div className="bg-[#0a0a0a] border border-white/10 rounded-lg p-4">
                        <h4 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-[#A855F7]" />
                          Category Scores
                        </h4>
                        <div className="space-y-2">
                          {Object.entries(submissionResult.grade.grades || {})
                            .filter(([key, value]) => key !== 'strengths' && key !== 'improvements' && typeof value === 'number')
                            .map(([category, score]) => {
                              const num = Number(score);
                              return (
                                <div key={category} className="flex items-center justify-between">
                                  <span className="text-sm text-gray-400">{category}</span>
                                  <div className="flex items-center gap-2">
                                    <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-[#A855F7] rounded-full"
                                        style={{ width: `${Math.min(100, Math.max(0, num * 10))}%` }}
                                      />
                                    </div>
                                    <span className="text-sm text-white w-6 text-right">{num}</span>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>

                      {/* Penalties */}
                      {((submissionResult.grade.penalties?.tab_switch ?? 0) > 0 || (submissionResult.grade.penalties?.attempts ?? 0) > 0) && (
                        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                          <p className="text-xs text-yellow-400 font-medium mb-1">Penalties Applied</p>
                          <div className="flex gap-4 text-xs text-gray-400">
                            {(submissionResult.grade.penalties?.tab_switch ?? 0) > 0 && (
                              <span>Tab switches: -{submissionResult.grade.penalties?.tab_switch}%</span>
                            )}
                            {(submissionResult.grade.penalties?.attempts ?? 0) > 0 && (
                              <span>Attempts: -{submissionResult.grade.penalties?.attempts}%</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Strengths */}
                      {(submissionResult.grade.strengths?.length ?? 0) > 0 && (
                        <div className="bg-green-500/5 border border-green-500/20 rounded-lg p-4">
                          <h4 className="text-sm font-medium text-green-400 mb-2 flex items-center gap-2">
                            <Star className="w-4 h-4" />
                            Strengths
                          </h4>
                          <ul className="space-y-1">
                            {(submissionResult.grade.strengths ?? []).map((s, i) => (
                              <li key={i} className="text-sm text-gray-300 flex items-start gap-2">
                                <CheckCircle className="w-3.5 h-3.5 text-green-500 mt-0.5 flex-shrink-0" />
                                {s}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Improvements */}
                      {(submissionResult.grade.improvements?.length ?? 0) > 0 && (
                        <div className="bg-orange-500/5 border border-orange-500/20 rounded-lg p-4">
                          <h4 className="text-sm font-medium text-orange-400 mb-2 flex items-center gap-2">
                            <TrendingUp className="w-4 h-4" />
                            Areas for Improvement
                          </h4>
                          <ul className="space-y-1">
                            {(submissionResult.grade.improvements ?? []).map((s, i) => (
                              <li key={i} className="text-sm text-gray-300 flex items-start gap-2">
                                <AlertCircle className="w-3.5 h-3.5 text-orange-500 mt-0.5 flex-shrink-0" />
                                {s}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Detailed Feedback */}
                      <div className="bg-[#0a0a0a] border border-white/10 rounded-lg p-4">
                        <h4 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
                          <Award className="w-4 h-4 text-[#A855F7]" />
                          Detailed Feedback
                        </h4>
                        <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">
                          {submissionResult.grade.feedback}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Send className="w-12 h-12 text-gray-600 mb-4" />
                      <p className="text-gray-400 text-sm mb-2">No submission yet</p>
                      <p className="text-gray-500 text-xs">Click "Submit" to grade your solution</p>
                    </div>
                  )}
                </div>
              )}

              {/* Hints Tab */}
              {activePanel === 'hints' && (
                <div className="p-5 space-y-3">
                  <div className="flex items-center gap-2 mb-3">
                    <Lightbulb strokeWidth={1.5} className="w-4 h-4 text-yellow-400" />
                    <span className="text-sm font-semibold text-white">Hints</span>
                  </div>
                  {mission.hints && mission.hints.length > 0 ? (
                    <ul className="space-y-2">
                      {mission.hints.map((hint, idx) => (
                        <li key={idx}>
                          {revealedHints.includes(idx) ? (
                            <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-sm text-gray-300">
                              <span className="text-yellow-400 font-medium mr-2">{idx + 1}.</span>
                              {hint}
                            </div>
                          ) : (
                            <button
                              onClick={() => revealHint(idx)}
                              className="w-full text-left p-3 bg-white/5 border border-white/10 rounded-lg text-gray-500 hover:bg-white/10 hover:border-yellow-500/30 transition-colors text-sm"
                            >
                              <span className="text-yellow-400 font-medium mr-2">{idx + 1}.</span>
                              Click to reveal hint
                            </button>
                          )}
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
            {/* Completed Banner */}
            {isCompleted && (
              <div className="px-4 py-2 bg-green-500/20 border-b border-green-500/30 flex items-center justify-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="text-sm font-medium text-green-400">
                  Mission Completed! Your submission has been graded.
                </span>
              </div>
            )}

            {/* Editor Header */}
            <div className="px-4 py-3 bg-[#1C1C1E] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Code strokeWidth={1.5} className="w-4 h-4 text-[#A855F7]" />
                <span className="text-sm font-mono text-gray-300">
                  solution.{mission.starter_code_language === 'javascript' ? 'js' : mission.starter_code_language}
                </span>
                {isCompleted && (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">
                    Read Only
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!isCompleted && (
                  <>
                    {/* Reset Code Button */}
                    <button
                      onClick={handleResetCode}
                      disabled={isRunningTests || isSubmitting}
                      className="px-3 py-1.5 bg-white/5 border border-white/10 text-gray-400 rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RotateCcw strokeWidth={1.5} className="w-4 h-4" />
                      Reset
                    </button>

                    {/* Run Tests Button */}
                    <button
                      onClick={runTests}
                      disabled={isRunningTests || isSubmitting}
                      className="px-4 py-1.5 bg-white/10 border border-white/20 text-white rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isRunningTests ? (
                        <>
                          <Loader2 strokeWidth={1.5} className="w-4 h-4 animate-spin" />
                          Running...
                        </>
                      ) : (
                        <>
                          <Play strokeWidth={1.5} className="w-4 h-4" />
                          Run Tests
                        </>
                      )}
                    </button>

                    {/* Submit Button */}
                    <button
                      onClick={submitSolution}
                      disabled={isRunningTests || isSubmitting}
                      className="px-4 py-1.5 bg-[#A855F7] text-black rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-[#9333EA] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 strokeWidth={1.5} className="w-4 h-4 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <Send strokeWidth={1.5} className="w-4 h-4" />
                          Submit
                        </>
                      )}
                    </button>
                  </>
                )}
                {isCompleted && (
                  <button
                    onClick={() => router.push('/missions')}
                    className="px-4 py-1.5 bg-[#A855F7] text-black rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-[#9333EA] transition-colors"
                  >
                    <ArrowLeft strokeWidth={1.5} className="w-4 h-4" />
                    Back to Missions
                  </button>
                )}
              </div>
            </div>

            {/* Monaco Editor */}
            {/* Anti-cheat: Also block right-click on the editor container */}
            <div
              className="flex-1 overflow-hidden"
              onContextMenu={handleContextMenu}
            >
              <Editor
                height="100%"
                language={mission.starter_code_language || 'javascript'}
                value={code}
                onChange={isCompleted ? undefined : handleEditorChange}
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
                  readOnly: isCompleted,
                  contextmenu: false, // Disable right-click menu (anti-cheat)
                }}
              />
            </div>
          </div>
        </div>
        {/* Fullscreen Exit Warning Modal */}
        <FullscreenExitWarningModal
          isOpen={showFullscreenWarning}
          warningType="intentional"
          exitCount={fullscreenExitCount}
          penaltyPercentage={penaltyPercentage}
          onClose={() => setShowFullscreenWarning(false)}
          onConfirmExit={handleFullscreenViolationSubmit}
          onReEnterFullscreen={handleReEnterFullscreen}
        />
      </main>
    </>
  );
}

// No DashboardLayout - full-screen immersive experience like V2
const V3MissionDetailPageWithLayout: NextPageWithLayout = () => {
  return (
    <ProtectedDashboardRoute>
      <V3MissionDetailPage />
    </ProtectedDashboardRoute>
  );
};

// No getLayout - uses default full-screen layout
export default V3MissionDetailPageWithLayout;

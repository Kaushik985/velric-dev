import { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import {
  Code,
  Play,
  CheckCircle,
  X,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Terminal,
  AlertTriangle,
  Save,
  Clock,
  Lightbulb,
  FileText,
  Keyboard
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSnackbar } from '@/hooks/useSnackbar';
import { api } from '@/utils/apiClient';
import { getCodeTemplate, getMonacoLanguage, CODE_TEMPLATES } from '@/lib/codeTemplates';
import { parseTimeEstimate, formatTimeRemaining, calculateTimeRemaining, getTimerStatus } from '@/lib/timerUtils';
import type { OnMount, OnChange } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';

// Dynamic import for Monaco Editor (SSR disabled)
const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-[#1e1e1e]">
      <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
    </div>
  )
});

interface Example {
  input: string;
  output: string;
}

interface TechnicalInterviewIDEProps {
  interviewId: string;
  // Mission context (new props for side-by-side layout)
  missionTitle?: string;
  missionDescription?: string;
  difficulty?: string;
  timeEstimate?: string;
  startedAt?: string; // ISO timestamp when mission was started
  examples?: Example[];
  hints?: string[];
  constraints?: string[];
  inputFormat?: string;
  outputFormat?: string;
  // Existing props
  initialCode?: string;
  initialLanguage?: string;
  onSubmit?: (data: { submissionText: string; code: string; language: string }) => Promise<void>;
  isSubmitting?: boolean;
}

// Supported programming languages
const PROGRAMMING_LANGUAGES = [
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
  { value: 'c', label: 'C' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'csharp', label: 'C#' },
  { value: 'php', label: 'PHP' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'swift', label: 'Swift' },
];

// Output tab types
type OutputTab = 'all' | 'stdout' | 'stderr';

export default function TechnicalInterviewIDE({
  interviewId,
  missionTitle,
  missionDescription,
  difficulty,
  timeEstimate,
  startedAt,
  examples = [],
  hints = [],
  constraints = [],
  inputFormat,
  outputFormat,
  initialCode = '',
  initialLanguage = 'python',
  onSubmit,
  isSubmitting: isSubmittingProp = false,
}: TechnicalInterviewIDEProps) {
  const { showSnackbar } = useSnackbar();
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  // Core state
  const [code, setCode] = useState(initialCode);
  const [selectedLanguage, setSelectedLanguage] = useState(initialLanguage);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmittingLocal, setIsSubmittingLocal] = useState(false);

  // Timer state
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [timerStatus, setTimerStatus] = useState<'running' | 'low' | 'expired'>('running');
  const [missionStartTime, setMissionStartTime] = useState<string | null>(null);

  // Output state
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [outputStatus, setOutputStatus] = useState<'success' | 'error' | null>(null);
  const [showOutput, setShowOutput] = useState(false);
  const [activeOutputTab, setActiveOutputTab] = useState<OutputTab>('all');

  // Custom test input state
  const [showTestInput, setShowTestInput] = useState(false);
  const [testInput, setTestInput] = useState('');

  // Draft saving state
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(null);
  const [showRestoredBanner, setShowRestoredBanner] = useState(false);

  // Warning state
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');

  // UI state
  const [showHints, setShowHints] = useState(false);

  const isSubmitting = isSubmittingProp || isSubmittingLocal;
  const selectedLang = PROGRAMMING_LANGUAGES.find(l => l.value === selectedLanguage) || PROGRAMMING_LANGUAGES[0];

  const showWarningMessage = useCallback((message: string) => {
    setWarningMessage(message);
    setShowWarning(true);
    setTimeout(() => setShowWarning(false), 3000);
  }, []);

  // Load saved code and language from localStorage
  useEffect(() => {
    const savedCode = localStorage.getItem(`interview_${interviewId}_code`);
    const savedLanguage = localStorage.getItem(`interview_${interviewId}_language`);

    let wasRestored = false;

    if (savedCode) {
      setCode(savedCode);
      wasRestored = true;
    } else if (initialCode) {
      setCode(initialCode);
    } else {
      // Use language template for new sessions
      setCode(getCodeTemplate(savedLanguage || initialLanguage));
    }

    if (savedLanguage) {
      setSelectedLanguage(savedLanguage);
      console.log("[IDE] Loaded language from localStorage:", savedLanguage);
    } else {
      console.log("[IDE] No saved language, using initial:", initialLanguage);
    }

    // Load mission start time from localStorage or prop
    const savedStartTime = localStorage.getItem(`mission_${interviewId}_started_at`);
    const startTime = startedAt || savedStartTime;
    if (startTime) {
      setMissionStartTime(startTime);
      // Also save to localStorage if from prop
      if (startedAt && !savedStartTime) {
        localStorage.setItem(`mission_${interviewId}_started_at`, startedAt);
      }
    }

    // Show restored banner if draft was loaded
    if (wasRestored) {
      setShowRestoredBanner(true);
      setTimeout(() => setShowRestoredBanner(false), 5000);
    }
  }, [interviewId, initialCode, initialLanguage, startedAt]);

  // Timer logic
  useEffect(() => {
    if (!timeEstimate || !missionStartTime) {
      return;
    }

    const durationMs = parseTimeEstimate(timeEstimate);
    if (durationMs === 0) {
      return;
    }

    const updateTimer = () => {
      const remaining = calculateTimeRemaining(missionStartTime, durationMs);
      const status = getTimerStatus(missionStartTime, durationMs);
      
      setTimeRemaining(remaining);
      setTimerStatus(status);

      // Handle expiration
      if (status === 'expired') {
        // Disable editor when expired
        if (editorRef.current) {
          editorRef.current.updateOptions({
            readOnly: true,
          });
        }
      }
    };

    // Update immediately
    updateTimer();

    // Update every second
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [timeEstimate, missionStartTime]);

  // Save code and language to localStorage with feedback
  useEffect(() => {
    if (code) {
      localStorage.setItem(`interview_${interviewId}_code`, code);
      setLastSavedTime(new Date());
    }
    localStorage.setItem(`interview_${interviewId}_language`, selectedLanguage);
    console.log("[IDE] Saved to localStorage:", selectedLanguage);
  }, [code, selectedLanguage, interviewId]);

  // Update editor readOnly state when isSubmitting or timer status changes
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.updateOptions({
        readOnly: isSubmitting || timerStatus === 'expired',
      });
    }
  }, [isSubmitting, timerStatus]);

  // Before unload protection
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (code.trim() && !isSubmitting) {
        e.preventDefault();
        e.returnValue = 'You have unsaved code. Are you sure you want to leave?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [code, isSubmitting]);

  // Handle language change with template
  const handleLanguageChange = (newLanguage: string) => {
    console.log("[IDE] Language changed from", selectedLanguage, "to", newLanguage);
    
    // Get the previous language and template BEFORE updating state
    const previousLanguage = selectedLanguage;
    const previousTemplate = getCodeTemplate(previousLanguage).trim();
    const currentCode = code.trim();
    
    // Normalize strings for comparison (remove extra whitespace)
    const normalizeForComparison = (str: string) => str.replace(/\s+/g, ' ').trim();
    
    // Check if current code matches the previous template
    const normalizedCurrentCode = normalizeForComparison(currentCode);
    const normalizedPreviousTemplate = normalizeForComparison(previousTemplate);
    const matchesPreviousTemplate = normalizedCurrentCode === normalizedPreviousTemplate;
    
    // Check if code matches any template (might be from initial load or different language)
    const allTemplates = Object.values(CODE_TEMPLATES).map(t => normalizeForComparison(t.trim()));
    const matchesAnyTemplate = allTemplates.some(template => {
      return normalizedCurrentCode === template || 
             (normalizedCurrentCode.length < 150 && 
              normalizedCurrentCode.substring(0, 60) === template.substring(0, 60));
    });
    
    // Replace template if:
    // 1. Code is empty, OR
    // 2. Code matches the previous template (user hasn't modified it), OR
    // 3. Code matches any template (still using default template)
    const isEmpty = !currentCode;
    const shouldReplaceTemplate = isEmpty || matchesPreviousTemplate || matchesAnyTemplate;
    
    console.log("[IDE] Language change check:", {
      isEmpty,
      matchesPreviousTemplate,
      matchesAnyTemplate,
      currentCodeLength: currentCode.length,
      shouldReplaceTemplate
    });
    
    // Update language first
    setSelectedLanguage(newLanguage);
    
    // Always replace with new template when changing languages
    // This ensures users see the correct template for the selected language
    const newTemplate = getCodeTemplate(newLanguage);
    setCode(newTemplate);
    console.log("[IDE] ✅ Replaced template from", previousLanguage, "to", newLanguage);
  };

  // Monaco editor mount handler
  const handleEditorMount: OnMount = (editor, monaco) => {
    try {
      editorRef.current = editor;

      // Ensure editor is editable (not read-only) unless submitting
      editor.updateOptions({
        contextmenu: false,
        readOnly: isSubmitting || false,
      });
      
      // Focus the editor so user can start typing immediately
      setTimeout(() => {
        try {
          editor.focus();
        } catch (focusError) {
          console.warn('[IDE] Could not focus editor:', focusError);
        }
      }, 100);
    } catch (mountError) {
      console.error('[IDE] Error mounting Monaco editor:', mountError);
      showSnackbar('Editor initialization error. Please refresh the page.', 'error');
    }

    // Add keyboard shortcuts
    editor.addAction({
      id: 'run-code',
      label: 'Run Code',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => {
        handleRun();
      },
    });

    editor.addAction({
      id: 'submit-code',
      label: 'Submit Code',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter],
      run: () => {
        handleSubmit();
      },
    });

    // Block paste
    editor.onDidPaste(() => {
      // Get the current content and revert to previous
      showWarningMessage('❌ Paste is not allowed');
      // Note: Fully blocking paste requires more complex handling
      // This shows a warning but paste may still work in some cases
    });

    // Block copy via keyboard
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyC, () => {
      showWarningMessage('❌ Copy is not allowed');
    });

    // Block paste via keyboard
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyV, () => {
      showWarningMessage('❌ Paste is not allowed');
    });
  };

  // Editor change handler
  const handleEditorChange: OnChange = (value) => {
    if (isSubmitting) {
      console.warn('[IDE] Editor change blocked - isSubmitting is true');
      return;
    }
    setCode(value || '');
  };

  const handleRun = async (customInput?: string) => {
    if (!code.trim()) {
      showSnackbar('Please write some code before running', 'error');
      return;
    }

    setIsRunning(true);
    setShowOutput(true);
    setStdout('');
    setStderr('');
    setOutputStatus(null);

    try {
      const response = await api.post('/api/code/execute', {
        code,
        language: selectedLanguage,
        input: customInput || testInput,
      });

      if (!response.success) {
        const result = response.data || response;
        setStderr(response.error || result.error || 'Failed to execute code');
        setOutputStatus('error');
        showSnackbar('Code execution failed', 'error');
      } else {
        const result = response.data || response;
        setStdout(result.stdout || result.output || '');
        setStderr(result.stderr || '');
        setOutputStatus(result.stderr ? 'error' : 'success');

        if (result.stderr) {
          showSnackbar('Code executed with warnings', 'info');
        } else {
          showSnackbar('Code executed successfully', 'success');
        }
      }
    } catch (err: unknown) {
      const error = err as Error;
      console.error('Error executing code:', error);
      setStderr(error.message || 'Failed to execute code. Please try again.');
      setOutputStatus('error');
      showSnackbar('Failed to execute code', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!code.trim()) {
      showSnackbar('Please write your solution before submitting', 'error');
      return;
    }

    if (!onSubmit) {
      showSnackbar('Submit handler not configured', 'error');
      return;
    }

    setIsSubmittingLocal(true);
    try {
      // Pass code as both submissionText and code for the API
      await onSubmit({
        submissionText: code,
        code: code,
        language: selectedLanguage,
      });
    } catch (err: unknown) {
      const error = err as Error;
      console.error('Error submitting solution:', error);
      showSnackbar(error.message || 'Failed to submit solution', 'error');
    } finally {
      setIsSubmittingLocal(false);
    }
  };

  // Get output content based on active tab
  const getOutputContent = () => {
    switch (activeOutputTab) {
      case 'stdout':
        return stdout || 'No output';
      case 'stderr':
        return stderr || 'No errors';
      case 'all':
      default:
        if (!stdout && !stderr) return 'No output yet. Click "Run" to execute your code.';
        let content = '';
        if (stdout) content += stdout;
        if (stderr) content += (content ? '\n\n--- Errors ---\n' : '') + stderr;
        return content;
    }
  };

  // Format saved time
  const formatSavedTime = () => {
    if (!lastSavedTime) return null;
    return lastSavedTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const lineCount = code.split('\n').length;

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Code Editor Header */}
      <div className="flex items-center justify-between px-6 py-3 bg-[#1C1C1E]/80 backdrop-blur-sm border-b border-white/10 relative z-10">
        <div className="flex items-center gap-4">
          <span className="text-sm font-semibold text-white">Code Editor</span>
          <div className="flex items-center gap-2">
            <Code className="w-4 h-4 text-purple-400" />
          <select
            value={selectedLanguage}
              onChange={(e) => handleLanguageChange(e.target.value)}
              disabled={isSubmitting || timerStatus === 'expired'}
              className="px-4 py-1.5 text-sm bg-purple-500/20 border border-purple-500/30 text-purple-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400/50 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            {PROGRAMMING_LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value} className="bg-[#1C1C1E] text-white">
                {lang.label}
              </option>
            ))}
          </select>
        </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Timer Display */}
          {timeEstimate && missionStartTime && (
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
          )}
          <button
            onClick={() => handleRun()}
            disabled={isRunning || isSubmitting || timerStatus === 'expired'}
            className="px-4 py-1.5 text-sm bg-green-500/20 border border-green-500/30 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            {isRunning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            Run
          </button>
          {onSubmit && (
            <button
              onClick={handleSubmit}
              disabled={isRunning || isSubmitting}
              className="px-5 py-1.5 text-sm bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg hover:from-purple-600 hover:to-blue-600 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-lg shadow-purple-500/20"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4" />
              )}
              {isSubmitting ? 'Submitting...' : 'Submit Code'}
            </button>
          )}
        </div>
      </div>

        {/* Timer Expired Warning */}
        {timerStatus === 'expired' && (
          <div className="px-6 py-3 bg-red-500/20 border-b border-red-500/30">
            <div className="flex items-center gap-2 text-red-400 text-sm font-medium">
              <AlertTriangle className="w-4 h-4" />
              <span>Time has expired! Your code editor is now read-only. Please submit your work.</span>
            </div>
          </div>
        )}

        {/* Low Time Warning */}
        {timerStatus === 'low' && timeRemaining > 0 && (
          <div className="px-6 py-2 bg-yellow-500/20 border-b border-yellow-500/30">
            <div className="flex items-center gap-2 text-yellow-400 text-xs font-medium">
              <AlertTriangle className="w-3 h-3" />
              <span>Time is running low! {formatTimeRemaining(timeRemaining)} remaining.</span>
            </div>
          </div>
        )}

        {/* Restored Draft Banner */}
      <AnimatePresence>
        {showRestoredBanner && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-blue-500/10 border-b border-blue-500/30 px-4 py-2 flex items-center justify-between"
          >
            <span className="text-sm text-blue-400 flex items-center gap-2">
              <Save className="w-4 h-4" />
              We restored your last draft for this mission.
            </span>
            <button
              onClick={() => setShowRestoredBanner(false)}
              className="text-blue-400 hover:text-blue-300"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content - Code Editor */}
        <div className="flex-1 flex flex-col overflow-hidden">
        {/* Monaco Editor */}
        <div className="flex-1 overflow-hidden">
            <Editor
              height="100%"
              language={getMonacoLanguage(selectedLanguage)}
              value={code}
              onChange={handleEditorChange}
              onMount={handleEditorMount}
              theme="vs-dark"
              loading={
                <div className="flex items-center justify-center h-full bg-[#1C1C1E]">
                  <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                </div>
              }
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
                readOnly: isSubmitting || timerStatus === 'expired', // Disable when submitting or timer expired
                contextmenu: false,
              }}
              beforeMount={(monaco) => {
                // Configure Monaco before it mounts to prevent initialization errors
                try {
                  // Set up Monaco environment
                  monaco.editor.defineTheme('vs-dark', {
                    base: 'vs-dark',
                    inherit: true,
                    rules: [],
                    colors: {
                      'editor.background': '#1e1e1e',
                    },
                  });
                } catch (error) {
                  console.warn('[IDE] Monaco theme configuration warning:', error);
                }
              }}
            />
          </div>

          {/* Custom Test Input (Collapsible) */}
          <div className="border-t border-white/10">
            <button
              onClick={() => setShowTestInput(!showTestInput)}
              className="w-full px-4 py-2 flex items-center justify-between text-sm text-gray-300 hover:text-purple-400 hover:bg-purple-500/10 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Terminal className="w-4 h-4" />
                Custom Test Input
              </span>
              {showTestInput ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
            <AnimatePresence>
              {showTestInput && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-4 bg-[#1C1C1E]/60 backdrop-blur-sm space-y-2">
                    <textarea
                      value={testInput}
                      onChange={(e) => setTestInput(e.target.value)}
                      placeholder="Enter test input here..."
                      className="w-full h-20 bg-[#1C1C1E] border border-purple-500/20 text-white text-sm font-mono p-3 rounded-lg focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-400/20 resize-none"
                    />
                    <button
                      onClick={() => handleRun(testInput)}
                      disabled={isRunning || isSubmitting}
                      className="px-4 py-1.5 text-sm bg-green-500/20 border border-green-500/30 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors flex items-center gap-2 disabled:opacity-50 font-medium"
                    >
                      {isRunning ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                      Run with Input
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
        </div>

        {/* Output Panel */}
          <AnimatePresence>
        {showOutput && (
          <motion.div
                initial={{ height: 0 }}
                animate={{ height: 200 }}
                exit={{ height: 0 }}
                className="border-t border-white/10 bg-[#1C1C1E]/80 backdrop-blur-sm flex flex-col overflow-hidden"
              >
                {/* Output Header with Tabs */}
                <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium text-white flex items-center gap-2">
                      {outputStatus === 'success' && <CheckCircle className="w-4 h-4 text-green-400" />}
                      {outputStatus === 'error' && <AlertCircle className="w-4 h-4 text-red-400" />}
                      Output
                    </span>
                    <div className="flex gap-1">
                      {(['all', 'stdout', 'stderr'] as OutputTab[]).map((tab) => (
                        <button
                          key={tab}
                          onClick={() => setActiveOutputTab(tab)}
                          className={`px-2 py-1 text-xs rounded-lg transition-colors font-medium ${
                            activeOutputTab === tab
                              ? 'bg-purple-500/20 border border-purple-500/30 text-purple-300'
                              : 'text-gray-400 hover:text-purple-300'
                          }`}
                        >
                          {tab === 'all' ? 'All' : tab === 'stdout' ? 'stdout' : 'stderr'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { setStdout(''); setStderr(''); setOutputStatus(null); }}
                      className="text-xs text-gray-400 hover:text-purple-300 transition-colors"
                    >
                      Clear
                    </button>
              <button
                onClick={() => setShowOutput(false)}
                      className="text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
                </div>
                {/* Output Content */}
            <div className="flex-1 overflow-auto p-4">
                  <pre className={`text-sm font-mono whitespace-pre-wrap ${
                    activeOutputTab === 'stderr' || (activeOutputTab === 'all' && stderr && !stdout)
                      ? 'text-red-400'
                      : 'text-gray-200'
                  }`}>
                    {isRunning ? 'Compiling and running code...' : getOutputContent()}
              </pre>
            </div>
          </motion.div>
        )}
          </AnimatePresence>
      </div>

      {/* Test Cases Section - Always visible at bottom */}
      <div className="border-t border-white/10 bg-[#1C1C1E]/80 backdrop-blur-sm flex-shrink-0">
        <div className="flex border-b border-white/10">
          <button className="px-4 py-2 text-sm font-medium text-white border-b-2 border-purple-400">
            Testcase
          </button>
          <button className="px-4 py-2 text-sm font-medium text-gray-400 hover:text-purple-300 transition-colors">
            History
          </button>
        </div>
        <div className="p-4 space-y-3 max-h-48 overflow-y-auto">
          {examples.length > 0 ? (
            examples.map((example, idx) => (
              <div key={idx} className="space-y-2">
                <div className="text-xs text-purple-400 uppercase font-semibold">Testcase {idx + 1}</div>
                <div className="bg-purple-500/10 border border-purple-500/20 rounded-lg p-3 space-y-2">
                  <div>
                    <span className="text-xs text-gray-400">Input:</span>
                    <pre className="text-sm text-green-400 font-mono mt-1 whitespace-pre-wrap">{example.input}</pre>
                  </div>
                  <div>
                    <span className="text-xs text-gray-400">Output:</span>
                    <pre className="text-sm text-purple-300 font-mono mt-1 whitespace-pre-wrap">{example.output}</pre>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-sm text-gray-400">
              No test cases available. Use custom test input to test your code.
            </div>
          )}
        </div>
      </div>

      {/* Warning Message */}
      <AnimatePresence>
      {showWarning && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="fixed top-20 left-1/2 transform -translate-x-1/2 bg-red-500/90 text-white px-6 py-3 rounded-lg flex items-center gap-2 shadow-lg z-50"
        >
          <AlertCircle className="w-5 h-5" />
          <span className="font-medium">{warningMessage}</span>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, ChevronLeft, ChevronRight, Check, Save } from "lucide-react";
import LoadingSpinner from "./LoadingSpinner";
import RichTextEditor from "./RichTextEditor";
import { api } from "@/utils/apiClient";

interface NonTechSubmissionFormProps {
  tasks: string[];
  missionId?: string;
  onSubmit: (data: {
    submissionText: string;
    taskTwo: string;
    taskThree: string;
    taskFour: string;
  }) => void;
  isLoading: boolean;
  tabSwitchCount?: number;
}

// Cache key generator
const getCacheKey = (missionId: string) => `nontech_draft_${missionId}`;
const getTaskIndexCacheKey = (missionId: string) => `nontech_task_index_${missionId}`;

// Debounce delay for immediate save (500ms)
const DEBOUNCE_DELAY = 500;

export default function NonTechSubmissionForm({
  tasks,
  missionId,
  onSubmit,
  isLoading,
  tabSwitchCount = 0,
}: NonTechSubmissionFormProps) {
  // State for each task's response
  const [taskResponses, setTaskResponses] = useState<string[]>(["", "", "", ""]);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(true);
  
  // Refs for auto-save
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const taskResponsesRef = useRef(taskResponses);
  const currentTaskIndexRef = useRef(currentTaskIndex);
  
  // Keep refs in sync - update immediately, not via useEffect
  // (useEffect runs after render, which can be too late for beforeunload)

  // Load saved drafts on mount
  useEffect(() => {
    const loadDrafts = async () => {
      if (!missionId) {
        // Don't set isLoadingDrafts to false here - wait for missionId
        return;
      }

      // Set loading to true when we start loading with a valid missionId
      setIsLoadingDrafts(true);
      
      console.log("[NonTechForm] Loading drafts for mission:", missionId);

      try {
        // First, try to load from localStorage (fastest)
        const cacheKey = getCacheKey(missionId);
        const taskIndexKey = getTaskIndexCacheKey(missionId);
        const cached = localStorage.getItem(cacheKey);
        const cachedTaskIndex = localStorage.getItem(taskIndexKey);
        
        console.log("[NonTechForm] localStorage key:", cacheKey);
        console.log("[NonTechForm] localStorage raw value:", cached);
        
        let localStorageHasContent = false;
        
        if (cached) {
          try {
            const parsedCache = JSON.parse(cached);
            if (Array.isArray(parsedCache) && parsedCache.length === 4) {
              const hasContent = parsedCache.some(d => d && d.length > 0);
              if (hasContent) {
                setTaskResponses(parsedCache);
                taskResponsesRef.current = parsedCache;
                localStorageHasContent = true;
                console.log("[NonTechForm] Loaded from localStorage cache:", parsedCache);
              }
            }
          } catch (e) {
            console.warn("[NonTechForm] Failed to parse localStorage cache:", e);
          }
        }
        
        // Restore task index
        if (cachedTaskIndex) {
          const idx = parseInt(cachedTaskIndex, 10);
          if (!isNaN(idx) && idx >= 0 && idx <= 3) {
            setCurrentTaskIndex(idx);
            currentTaskIndexRef.current = idx;
            console.log("[NonTechForm] Restored task index:", idx);
          }
        }

        // Then, try to load from database (more reliable)
        // But ONLY overwrite if DB has MORE content than localStorage
        try {
          const response = await api.get(`/api/user/missions/${missionId}/drafts`);
          if (response.success && response.drafts) {
            const { task1, task2, task3, task4 } = response.drafts;
            const dbDrafts = [task1 || "", task2 || "", task3 || "", task4 || ""];
            
            // Count non-empty tasks in DB vs localStorage
            const dbFilledCount = dbDrafts.filter(d => d.length > 0).length;
            const localFilledCount = taskResponsesRef.current.filter(d => d && d.length > 0).length;
            
            console.log("[NonTechForm] DB drafts count:", dbFilledCount, "Local count:", localFilledCount);
            
            // Only use DB drafts if they have MORE content than localStorage
            if (dbFilledCount > localFilledCount) {
              setTaskResponses(dbDrafts);
              taskResponsesRef.current = dbDrafts;
              localStorage.setItem(cacheKey, JSON.stringify(dbDrafts));
              console.log("[NonTechForm] DB has more content, using DB drafts");
            } else if (localStorageHasContent) {
              console.log("[NonTechForm] Keeping localStorage data (more recent)");
            }
          }
        } catch (dbError) {
          console.warn("[NonTechForm] DB fetch failed, using localStorage:", dbError);
        }
      } catch (error) {
        console.error("[NonTechForm] Error loading drafts:", error);
      } finally {
        setIsLoadingDrafts(false);
      }
    };

    loadDrafts();
  }, [missionId]);

  // Save to localStorage (cache) - immediate save
  const saveToCache = useCallback((dataToSave?: string[]) => {
    if (!missionId) return;
    
    const cacheKey = getCacheKey(missionId);
    const data = dataToSave || taskResponsesRef.current;
    localStorage.setItem(cacheKey, JSON.stringify(data));
    setLastSaved(new Date());
    console.log("[NonTechForm] Saved to localStorage");
  }, [missionId]);

  // Debounced save - called on every keystroke, but debounced
  const debouncedSaveToCache = useCallback((newResponses: string[]) => {
    if (!missionId) return;
    
    // Clear existing timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    // Set new timer to save after debounce delay
    debounceTimerRef.current = setTimeout(() => {
      const cacheKey = getCacheKey(missionId);
      localStorage.setItem(cacheKey, JSON.stringify(newResponses));
      setLastSaved(new Date());
      console.log("[NonTechForm] Debounced save to localStorage");
    }, DEBOUNCE_DELAY);
  }, [missionId]);

  // Save current task to database
  const saveTaskToDatabase = useCallback(async (taskIndex: number, content: string) => {
    if (!missionId) return;

    try {
      setIsSaving(true);
      const response = await api.post("/api/user/missions/save-draft", {
        missionId,
        taskNumber: taskIndex + 1, // Convert 0-indexed to 1-indexed
        content,
      });

      if (response.success) {
        setLastSaved(new Date());
        console.log(`[NonTechForm] Saved task ${taskIndex + 1} to database`);
      } else {
        console.warn("[NonTechForm] Failed to save to database:", response.error);
      }
    } catch (error) {
      console.error("[NonTechForm] Error saving to database:", error);
    } finally {
      setIsSaving(false);
    }
  }, [missionId]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Save to cache on page unload - synchronous save
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (missionId) {
        // Cancel any pending debounce and save immediately
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        // Synchronously save to localStorage
        const cacheKey = getCacheKey(missionId);
        localStorage.setItem(cacheKey, JSON.stringify(taskResponsesRef.current));
        console.log("[NonTechForm] Saved on beforeunload");
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [missionId]);

  const showWarningMessage = (message: string) => {
    setWarningMessage(message);
    setShowWarning(true);
    setTimeout(() => setShowWarning(false), 3000);
  };

  // Helper to check if HTML content is empty (strips HTML tags)
  const isContentEmpty = (html: string): boolean => {
    if (!html) return true;
    const text = html.replace(/<[^>]*>/g, "").trim();
    return text.length === 0;
  };

  const updateTaskResponse = useCallback((index: number, value: string) => {
    // Create updated array
    const updated = [...taskResponsesRef.current];
    updated[index] = value;
    
    // Update ref IMMEDIATELY (before React render cycle)
    taskResponsesRef.current = updated;
    
    // Also save to localStorage IMMEDIATELY (synchronously) - critical for refresh
    if (missionId) {
      const cacheKey = getCacheKey(missionId);
      localStorage.setItem(cacheKey, JSON.stringify(updated));
      console.log("[NonTechForm] Immediate save to localStorage, key:", cacheKey, "task:", index, "length:", value.length);
    } else {
      console.warn("[NonTechForm] Cannot save - missionId is undefined");
    }
    
    // Update React state
    setTaskResponses(updated);
    
    // Trigger debounced save to update lastSaved indicator
    debouncedSaveToCache(updated);
  }, [debouncedSaveToCache, missionId]);

  // Save task index to localStorage
  const saveTaskIndex = useCallback((index: number) => {
    if (!missionId) return;
    currentTaskIndexRef.current = index;
    localStorage.setItem(getTaskIndexCacheKey(missionId), index.toString());
  }, [missionId]);

  const handleNext = async () => {
    if (currentTaskIndex < 3) {
      // Save current task to database before moving to next
      const currentContent = taskResponses[currentTaskIndex];
      if (currentContent && !isContentEmpty(currentContent)) {
        await saveTaskToDatabase(currentTaskIndex, currentContent);
      }
      // Also save to cache immediately
      saveToCache();
      const newIndex = currentTaskIndex + 1;
      setCurrentTaskIndex(newIndex);
      saveTaskIndex(newIndex);
    }
  };

  const handlePrevious = async () => {
    if (currentTaskIndex > 0) {
      // Save current task to database before moving to previous
      const currentContent = taskResponses[currentTaskIndex];
      if (currentContent && !isContentEmpty(currentContent)) {
        await saveTaskToDatabase(currentTaskIndex, currentContent);
      }
      // Also save to cache immediately
      saveToCache();
      const newIndex = currentTaskIndex - 1;
      setCurrentTaskIndex(newIndex);
      saveTaskIndex(newIndex);
    }
  };

  // Handle direct task index click (from progress bar or indicators)
  const handleTaskIndexChange = (index: number) => {
    setCurrentTaskIndex(index);
    saveTaskIndex(index);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Check if all tasks have responses
    const allTasksCompleted = taskResponses.every((response) => !isContentEmpty(response));
    if (!allTasksCompleted) {
      showWarningMessage("Please complete all tasks before submitting");
      return;
    }

    onSubmit({
      submissionText: taskResponses[0].trim(),
      taskTwo: taskResponses[1].trim(),
      taskThree: taskResponses[2].trim(),
      taskFour: taskResponses[3].trim(),
    });
  };

  const currentTask = tasks[currentTaskIndex] || `Task ${currentTaskIndex + 1}`;
  const isCurrentTaskComplete = !isContentEmpty(taskResponses[currentTaskIndex]);
  const allTasksComplete = taskResponses.every((response) => !isContentEmpty(response));
  const isLastTask = currentTaskIndex === 3;

  // Progress indicators
  const completedTasks = taskResponses.filter((r) => !isContentEmpty(r)).length;

  // Format last saved time
  const formatLastSaved = () => {
    if (!lastSaved) return null;
    const now = new Date();
    const diff = Math.floor((now.getTime() - lastSaved.getTime()) / 1000);
    if (diff < 5) return "just now";
    if (diff < 60) return `${diff}s ago`;
    return `${Math.floor(diff / 60)}m ago`;
  };

  // Show loading screen while loading drafts
  if (isLoadingDrafts) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white/5 rounded-xl p-8 border border-white/10 flex items-center justify-center"
        style={{ minHeight: "400px" }}
      >
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="text-gray-400 mt-4">Loading your progress...</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/5 rounded-xl p-6 border border-white/10 space-y-6"
    >
      {/* Header with Progress */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-xl font-bold text-white">
            Task {currentTaskIndex + 1} of 4
          </h3>
          <p className="text-sm text-gray-400 mt-1">
            {completedTasks} of 4 tasks completed
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Auto-save indicator */}
          {lastSaved && (
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-1 px-2 py-1 bg-green-500/10 border border-green-500/30 rounded text-green-400 text-xs"
            >
              {isSaving ? (
                <>
                  <div className="w-3 h-3 border-2 border-green-400/30 border-t-green-400 rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3 h-3" />
                  <span>Saved {formatLastSaved()}</span>
                </>
              )}
            </motion.span>
          )}
          {tabSwitchCount > 0 && (
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="px-2 py-1 bg-yellow-500/20 border border-yellow-500/40 rounded text-yellow-400 text-xs font-medium"
            >
              {tabSwitchCount} tab switch{tabSwitchCount !== 1 ? "es" : ""} detected
            </motion.span>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex gap-2 mb-6">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="flex-1 h-2 rounded-full overflow-hidden bg-white/10 cursor-pointer border border-white/10"
            onClick={() => handleTaskIndexChange(index)}
          >
            <motion.div
              className={`h-full ${
                index === currentTaskIndex
                  ? "bg-purple-500"
                  : !isContentEmpty(taskResponses[index])
                  ? "bg-green-500"
                  : "bg-white/5"
              }`}
              initial={false}
              animate={{
                width: index === currentTaskIndex || !isContentEmpty(taskResponses[index])
                  ? "100%"
                  : "0%",
              }}
              transition={{ duration: 0.3 }}
            />
          </div>
        ))}
      </div>

      {/* Task Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentTaskIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          {/* Task Description */}
          <div className="bg-white/5 rounded-lg p-4 mb-6 border border-white/10">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                <span className="text-purple-400 font-semibold text-sm">
                  {currentTaskIndex + 1}
                </span>
              </div>
              <p className="text-gray-200 leading-relaxed">{currentTask}</p>
            </div>
          </div>

          {/* Rich Text Editor */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-white">
                Your Response *
              </label>
              {isCurrentTaskComplete && (
                <span className="flex items-center gap-1 text-green-400 text-xs">
                  <Check className="w-3 h-3" />
                  Completed
                </span>
              )}
            </div>
            <RichTextEditor
              value={taskResponses[currentTaskIndex]}
              onChange={(value) => updateTaskResponse(currentTaskIndex, value)}
              placeholder={`Write your solution for Task ${currentTaskIndex + 1}...`}
              disabled={isLoading}
              onCopyPasteBlock={() => showWarningMessage("❌ Copy/Paste is not allowed")}
              onRightClickBlock={() => showWarningMessage("❌ Right-click is disabled")}
            />
            <p className="text-xs text-gray-500 mt-2">
              Format your response with headings, lists, and emphasis. Copy/paste is disabled.
            </p>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/10">
        <motion.button
          type="button"
          onClick={handlePrevious}
          disabled={currentTaskIndex === 0 || isLoading}
          className={`
            flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all duration-300 border border-white/10
            ${
              currentTaskIndex === 0 || isLoading
                ? "bg-white/5 text-gray-500 cursor-not-allowed"
                : "bg-white/5 text-white hover:bg-white/10"
            }
          `}
          whileHover={currentTaskIndex !== 0 && !isLoading ? { scale: 1.02 } : {}}
          whileTap={currentTaskIndex !== 0 && !isLoading ? { scale: 0.98 } : {}}
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </motion.button>

        <div className="flex items-center gap-2">
          {/* Task indicators */}
          {[0, 1, 2, 3].map((index) => (
            <button
              key={index}
              type="button"
              onClick={() => handleTaskIndexChange(index)}
              className={`
                w-8 h-8 rounded-full text-sm font-medium transition-all duration-200 border border-white/10
                ${
                  index === currentTaskIndex
                    ? "bg-purple-500 text-white"
                    : !isContentEmpty(taskResponses[index])
                    ? "bg-green-500/20 text-green-400 border border-green-500/40"
                    : "bg-white/5 text-gray-400 hover:bg-white/10"
                }
              `}
            >
              {!isContentEmpty(taskResponses[index]) && index !== currentTaskIndex ? (
                <Check className="w-4 h-4 mx-auto" />
              ) : (
                index + 1
              )}
            </button>
          ))}
        </div>

        {isLastTask ? (
          <motion.button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading || !allTasksComplete}
            className={`
              flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all duration-300 border border-white/10
              ${
                allTasksComplete && !isLoading
                  ? "bg-purple-600 text-white hover:bg-purple-500 hover:border-purple-500/50"
                  : "bg-white/5 text-gray-400 cursor-not-allowed"
              }
            `}
            whileHover={allTasksComplete && !isLoading ? { scale: 1.02 } : {}}
            whileTap={allTasksComplete && !isLoading ? { scale: 0.98 } : {}}
          >
            {isLoading ? (
              <LoadingSpinner size="sm" />
            ) : (
              <>
                Submit All Tasks
                <Check className="w-4 h-4" />
              </>
            )}
          </motion.button>
        ) : (
          <motion.button
            type="button"
            onClick={handleNext}
            disabled={isLoading}
            className={`
              flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all duration-300 border border-white/10
              ${
                !isLoading
                  ? "bg-purple-600 text-white hover:bg-purple-500"
                  : "bg-white/5 text-gray-400 cursor-not-allowed"
              }
            `}
            whileHover={!isLoading ? { scale: 1.02 } : {}}
            whileTap={!isLoading ? { scale: 0.98 } : {}}
          >
            Next Task
            <ChevronRight className="w-4 h-4" />
          </motion.button>
        )}
      </div>

      {/* Incomplete Tasks Warning (on last page) */}
      {isLastTask && !allTasksComplete && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-yellow-400 font-medium text-sm">
                Complete all tasks to submit
              </p>
              <p className="text-yellow-400/70 text-xs mt-1">
                Tasks remaining:{" "}
                {taskResponses
                  .map((r, i) => (isContentEmpty(r) ? i + 1 : null))
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Warning Message Toast */}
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
    </motion.div>
  );
}

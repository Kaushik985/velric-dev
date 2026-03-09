import { useState, useEffect, useCallback, useRef } from "react";

export interface FullscreenState {
  isFullscreen: boolean;
  exitCount: number;
  penaltyPercentage: number;
  shouldAutoSubmit: boolean;
  isEnabled: boolean;
}

export interface UseFullscreenReturn extends FullscreenState {
  requestFullscreen: () => Promise<boolean>;
  exitFullscreen: () => void;
  resetFullscreenState: () => void;
  enableFullscreenMode: () => void;
  disableFullscreenMode: () => void;
}

export function useFullscreen(): UseFullscreenReturn {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exitCount, setExitCount] = useState(0);
  const [penaltyPercentage, setPenaltyPercentage] = useState(0);
  const [shouldAutoSubmit, setShouldAutoSubmit] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  
  // Track if fullscreen was user-initiated (clicking X button)
  const userInitiatedExitRef = useRef(false);
  // Track if we're currently in fullscreen tracking mode
  const trackingRef = useRef(false);

  // Check if fullscreen is supported
  const isFullscreenSupported = useCallback(() => {
    return !!(
      document.fullscreenEnabled ||
      (document as any).webkitFullscreenEnabled ||
      (document as any).mozFullScreenEnabled ||
      (document as any).msFullscreenEnabled
    );
  }, []);

  // Request fullscreen
  const requestFullscreen = useCallback(async (): Promise<boolean> => {
    if (!isFullscreenSupported()) {
      console.warn("[Fullscreen] Fullscreen is not supported in this browser");
      return false;
    }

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
      
      trackingRef.current = true;
      setIsFullscreen(true);
      console.log("[Fullscreen] Entered fullscreen mode");
      return true;
    } catch (error) {
      console.error("[Fullscreen] Failed to enter fullscreen:", error);
      return false;
    }
  }, [isFullscreenSupported]);

  // Exit fullscreen (user-initiated via X button)
  const exitFullscreen = useCallback(() => {
    userInitiatedExitRef.current = true;
    
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else if ((document as any).webkitFullscreenElement) {
      (document as any).webkitExitFullscreen?.();
    } else if ((document as any).mozFullScreenElement) {
      (document as any).mozCancelFullScreen?.();
    } else if ((document as any).msFullscreenElement) {
      (document as any).msExitFullscreen?.();
    }
  }, []);

  // Reset state (for cleanup or after submission)
  const resetFullscreenState = useCallback(() => {
    setExitCount(0);
    setPenaltyPercentage(0);
    setShouldAutoSubmit(false);
    trackingRef.current = false;
    userInitiatedExitRef.current = false;
  }, []);

  // Enable fullscreen tracking mode
  const enableFullscreenMode = useCallback(() => {
    setIsEnabled(true);
  }, []);

  // Disable fullscreen mode (e.g., after submission)
  const disableFullscreenMode = useCallback(() => {
    setIsEnabled(false);
    trackingRef.current = false;
    
    // Exit fullscreen if we're in it
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Handle fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );

      const wasFullscreen = isFullscreen;
      setIsFullscreen(isCurrentlyFullscreen);

      // Only track exits if we're in tracking mode and fullscreen was enabled
      if (trackingRef.current && wasFullscreen && !isCurrentlyFullscreen && isEnabled) {
        const newExitCount = exitCount + 1;
        setExitCount(newExitCount);

        console.log(`[Fullscreen] Exit detected (count: ${newExitCount}), user-initiated: ${userInitiatedExitRef.current}`);

        // Calculate penalty based on exit count
        // User-initiated exits (clicking X) trigger immediate auto-submit
        if (userInitiatedExitRef.current) {
          // User clicked X button - will be handled by the modal confirmation
          console.log("[Fullscreen] User-initiated exit via X button");
        } else {
          // Accidental exit (ESC key, etc.)
          if (newExitCount === 1) {
            // First accidental exit - warning only, no penalty
            console.log("[Fullscreen] First accidental exit - warning only");
          } else if (newExitCount === 2) {
            // Second accidental exit - 50% penalty
            setPenaltyPercentage(50);
            console.log("[Fullscreen] Second accidental exit - 50% penalty");
          } else if (newExitCount >= 3) {
            // Third+ exit - auto-submit with 0 grade
            setShouldAutoSubmit(true);
            console.log("[Fullscreen] Third exit - auto-submit triggered");
          }
        }

        // Reset user-initiated flag
        userInitiatedExitRef.current = false;
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, [isFullscreen, exitCount, isEnabled]);

  // Listen for Escape key to potentially re-enter fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F11 should not be blocked - it's the browser's fullscreen toggle
      // We only track exits, not prevent them
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return {
    isFullscreen,
    exitCount,
    penaltyPercentage,
    shouldAutoSubmit,
    isEnabled,
    requestFullscreen,
    exitFullscreen,
    resetFullscreenState,
    enableFullscreenMode,
    disableFullscreenMode,
  };
}

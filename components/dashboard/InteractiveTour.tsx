import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/router';
import {
  X,
  ArrowRight,
  ArrowLeft,
  SkipForward,
  HelpCircle
} from 'lucide-react';
import { GradientButton } from '../v2/ui/gradient-button';

export interface TourStep {
  id: string;
  target: string; // CSS selector or element ID
  title: string;
  description: string;
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  action?: () => void; // Optional action to perform when step is shown
}

interface InteractiveTourProps {
  userType: 'candidate' | 'recruiter';
  steps: TourStep[];
  tourCompleted?: boolean;
  onComplete?: () => void;
  onSkip?: () => void;
}

export function InteractiveTour({ 
  userType, 
  steps,
  tourCompleted = false,
  onComplete, 
  onSkip 
}: InteractiveTourProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<{ top: number; left: number } | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const updateHighlightRef = useRef<((stepIndex: number) => Promise<void>) | null>(null);

  // Function to update tour completion in database
  const updateTourCompletion = useCallback(async () => {
    try {
      const token = localStorage.getItem('velric_token');
      if (!token) {
        console.warn('[InteractiveTour] No token found, skipping database update');
        return;
      }

      const response = await fetch('/api/user/tour-complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('[InteractiveTour] Failed to update tour completion:', error);
      }
    } catch (error) {
      console.error('[InteractiveTour] Error updating tour completion:', error);
    }
  }, []);

  // Define handleComplete - update API and hide tour
  const handleComplete = useCallback(async () => {
    setIsVisible(false);
    
    // Update tour completion in database
    try {
      await updateTourCompletion();
    } catch (error) {
      console.error('[InteractiveTour] Error updating tour completion:', error);
    }
    
    onComplete?.();
    
    // Redirect candidates to docverify page after completing tour
    if (userType === 'candidate') {
      router.push('/docverify');
    }
  }, [userType, onComplete, router, updateTourCompletion]);

  const findElementWithRetry = (selector: string, retries = 20, delay = 500): Promise<HTMLElement | null> => {
    return new Promise((resolve) => {
      let attempts = 0;
      const tryFind = () => {
        attempts++;
        const element = document.querySelector(selector) as HTMLElement;
        if (element) {
          // Check if element is visible (not just in DOM)
          const rect = element.getBoundingClientRect();
          const isVisible = rect.width > 0 && rect.height > 0 && 
                          element.offsetParent !== null &&
                          window.getComputedStyle(element).visibility !== 'hidden' &&
                          window.getComputedStyle(element).display !== 'none';
          
          if (isVisible) {
            resolve(element);
            return;
          }
        }
        
        if (attempts < retries) {
          setTimeout(tryFind, delay);
        } else {
          console.warn(`[InteractiveTour] Element not found after ${retries} attempts: ${selector}`);
          resolve(null);
        }
      };
      tryFind();
    });
  };

  // Define updateHighlight with useCallback
  const updateHighlight = useCallback(async (stepIndex: number) => {
    if (stepIndex >= steps.length) {
      handleComplete();
      return;
    }

    const step = steps[stepIndex];
    
    // Try to find element with retry logic (increased retries for slow-loading elements)
    const targetElement = await findElementWithRetry(step.target, 20, 500);
    
    if (!targetElement) {
      console.warn(`[InteractiveTour] Step ${stepIndex + 1} (${step.id}): Element not found: ${step.target}`);
      // Try next step after a short delay
      if (stepIndex < steps.length - 1) {
        setTimeout(() => {
          setCurrentStep(stepIndex + 1);
          updateHighlight(stepIndex + 1);
        }, 500);
      } else {
        // If this is the last step and element not found, complete the tour
        console.warn('[InteractiveTour] Last step element not found, completing tour');
        handleComplete();
      }
      return;
    }

    // Scroll element into view
    targetElement.scrollIntoView({ 
      behavior: 'smooth', 
      block: 'center',
      inline: 'center'
    });

    // Wait for scroll to complete and layout to settle (smooth scroll + transforms)
    const applyHighlight = () => {
      const rect = targetElement.getBoundingClientRect();
      
      // Check if element is still in viewport
      if (rect.width === 0 || rect.height === 0) {
        if (stepIndex < steps.length - 1) {
          setCurrentStep(stepIndex + 1);
          updateHighlight(stepIndex + 1);
        } else {
          handleComplete();
        }
        return;
      }

      setHighlightRect(rect);
      
      // Calculate tooltip position
      const position = step.position || 'bottom';
      const tooltipWidth = 384; // max-w-sm = 384px
      const tooltipHeight = 300; // approximate height
      let top = 0;
      let left = 0;

      switch (position) {
        case 'top':
          top = Math.max(20, rect.top - tooltipHeight - 20);
          left = Math.max(tooltipWidth / 2, Math.min(window.innerWidth - tooltipWidth / 2, rect.left + rect.width / 2));
          break;
        case 'bottom':
          top = Math.min(window.innerHeight - tooltipHeight - 20, rect.bottom + 20);
          left = Math.max(tooltipWidth / 2, Math.min(window.innerWidth - tooltipWidth / 2, rect.left + rect.width / 2));
          break;
        case 'left':
          top = Math.max(tooltipHeight / 2, Math.min(window.innerHeight - tooltipHeight / 2, rect.top + rect.height / 2));
          left = Math.max(20, rect.left - tooltipWidth - 20);
          break;
        case 'right':
          top = Math.max(tooltipHeight / 2, Math.min(window.innerHeight - tooltipHeight / 2, rect.top + rect.height / 2));
          left = Math.min(window.innerWidth - tooltipWidth - 20, rect.right + 20);
          break;
        case 'center':
          top = window.innerHeight / 2;
          left = window.innerWidth / 2;
          break;
      }

      setTooltipPosition({ top, left });
      setCurrentStep(stepIndex);

      // Execute step action if provided
      if (step.action) {
        step.action();
      }

      // Observe element for position changes
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
      observerRef.current = new ResizeObserver(() => {
        const newRect = targetElement.getBoundingClientRect();
        if (newRect.width > 0 && newRect.height > 0) {
          setHighlightRect(newRect);
          // Recalculate tooltip position
          const newPosition = step.position || 'bottom';
          const tooltipWidth = 384; // max-w-sm = 384px
          const tooltipHeight = 300; // approximate height
          let newTop = 0;
          let newLeft = 0;
          switch (newPosition) {
            case 'top':
              newTop = Math.max(20, newRect.top - tooltipHeight - 20);
              newLeft = Math.max(tooltipWidth / 2, Math.min(window.innerWidth - tooltipWidth / 2, newRect.left + newRect.width / 2));
              break;
            case 'bottom':
              newTop = Math.min(window.innerHeight - tooltipHeight - 20, newRect.bottom + 20);
              newLeft = Math.max(tooltipWidth / 2, Math.min(window.innerWidth - tooltipWidth / 2, newRect.left + newRect.width / 2));
              break;
            case 'left':
              newTop = Math.max(tooltipHeight / 2, Math.min(window.innerHeight - tooltipHeight / 2, newRect.top + newRect.height / 2));
              newLeft = Math.max(20, newRect.left - tooltipWidth - 20);
              break;
            case 'right':
              newTop = Math.max(tooltipHeight / 2, Math.min(window.innerHeight - tooltipHeight / 2, newRect.top + newRect.height / 2));
              newLeft = Math.min(window.innerWidth - tooltipWidth - 20, newRect.right + 20);
              break;
            case 'center':
              newTop = window.innerHeight / 2;
              newLeft = window.innerWidth / 2;
              break;
          }
          setTooltipPosition({ top: newTop, left: newLeft });
        }
      });
      observerRef.current.observe(targetElement);
    };

    // Wait for smooth scroll and layout, then read rect (double rAF ensures layout is painted)
    const afterScroll = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          applyHighlight();
        });
      });
    };
    setTimeout(afterScroll, 600);
  }, [steps, handleComplete]);

  // Store updateHighlight in ref for use in effects
  useEffect(() => {
    updateHighlightRef.current = updateHighlight;
  }, [updateHighlight]);

  useEffect(() => {
    // Check tour completion status from user state (API)
    const checkTourStatus = () => {
      // If tour is completed (from database), don't show it
      if (tourCompleted === true) {
        return;
      }

      // Show tour if not completed and there are steps
      if (steps.length > 0) {
        setIsVisible(true);
        // Start tour after DOM is fully ready - wait for all elements
        const startTour = async () => {
          // Wait for page to be fully loaded
          if (document.readyState !== 'complete') {
            window.addEventListener('load', () => {
              setTimeout(() => {
                if (updateHighlightRef.current) {
                  updateHighlightRef.current(0);
                }
              }, 1500);
            });
            return;
          }
          
          // Check if at least one element exists with retry
          const firstElement = await findElementWithRetry(steps[0]?.target, 15, 500);
          if (firstElement && updateHighlightRef.current) {
            updateHighlightRef.current(0);
          } else {
            // If first element not found, try starting anyway (it will skip if needed)
            if (updateHighlightRef.current) {
              setTimeout(() => {
                updateHighlightRef.current?.(0);
              }, 1000);
            }
          }
        };
        // Wait longer for initial page load
        setTimeout(startTour, 2000);
      }
    };

    checkTourStatus();

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userType, steps.length, tourCompleted]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      updateHighlight(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      updateHighlight(currentStep - 1);
    }
  };

  const handleSkip = () => {
    // Skip the entire tour
    handleSkipAll();
  };

  const handleSkipAll = useCallback(async () => {
    setIsVisible(false);
    
    // Update tour completion in database when skipping
    try {
      await updateTourCompletion();
    } catch (error) {
      console.error('[InteractiveTour] Error updating tour completion on skip:', error);
    }
    
    onSkip?.();
    
    // Redirect candidates to docverify page after skipping tour
    if (userType === 'candidate') {
      router.push('/docverify');
    }
  }, [userType, onSkip, router, updateTourCompletion]);

  // Update highlight on window resize
  useEffect(() => {
    const handleResize = () => {
      if (isVisible && currentStep < steps.length) {
        updateHighlight(currentStep);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isVisible, currentStep, steps, updateHighlight]);

  if (!isVisible || currentStep >= steps.length) return null;

  const currentStepData = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] pointer-events-auto">
        {/* Dark Overlay with cutout for highlighted element */}
        {highlightRect ? (
          <>
            {/* Top overlay */}
            <div
              className="absolute backdrop-blur-sm pointer-events-auto"
              style={{
                top: 0,
                left: 0,
                right: 0,
                height: `${highlightRect.top - 8}px`,
                zIndex: 9999,
                backgroundColor: 'rgba(0, 0, 0, 0.4)',
              }}
            />
            {/* Bottom overlay */}
            <div
              className="absolute backdrop-blur-sm pointer-events-auto"
              style={{
                top: `${highlightRect.bottom + 8}px`,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 9999,
                backgroundColor: 'rgba(0, 0, 0, 0.4)',
              }}
            />
            {/* Left overlay */}
            <div
              className="absolute backdrop-blur-sm pointer-events-auto"
              style={{
                top: `${highlightRect.top - 8}px`,
                left: 0,
                width: `${highlightRect.left - 8}px`,
                height: `${highlightRect.height + 16}px`,
                zIndex: 9999,
                backgroundColor: 'rgba(0, 0, 0, 0.4)',
              }}
            />
            {/* Right overlay */}
            <div
              className="absolute backdrop-blur-sm pointer-events-auto"
              style={{
                top: `${highlightRect.top - 8}px`,
                left: `${highlightRect.right + 8}px`,
                right: 0,
                height: `${highlightRect.height + 16}px`,
                zIndex: 9999,
                backgroundColor: 'rgba(0, 0, 0, 0.4)',
              }}
            />
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 backdrop-blur-sm pointer-events-auto"
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.4)',
            }}
            ref={overlayRef}
            onClick={(e) => {
              e.stopPropagation();
            }}
          />
        )}

        {/* Highlighted Area Border */}
        {highlightRect && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute border-2 border-purple-500 rounded-lg pointer-events-none"
            style={{
              top: highlightRect.top - 4,
              left: highlightRect.left - 4,
              width: highlightRect.width + 8,
              height: highlightRect.height + 8,
              boxShadow: '0 0 20px rgba(147, 51, 234, 0.3)',
              zIndex: 10000,
            }}
          >
            {/* Pulse Animation */}
            <motion.div
              className="absolute inset-0 border-2 border-purple-500 rounded-lg"
              animate={{
                opacity: [0.5, 1, 0.5],
                scale: [1, 1.05, 1],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          </motion.div>
        )}

        {/* Tooltip */}
        {tooltipPosition && currentStepData && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="absolute z-[10001] max-w-sm"
            style={{
              top: `${tooltipPosition.top}px`,
              left: `${tooltipPosition.left}px`,
              transform: 'translate(-50%, 0)',
            }}
          >
            <div className="bg-[#1C1C1E] rounded-xl p-6 shadow-2xl border border-white/10">
              {/* Progress Indicator */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-purple-400" />
                  <span className="text-sm font-semibold text-gray-400">
                    Step {currentStep + 1} of {steps.length}
                  </span>
                </div>
                <button
                  onClick={handleSkipAll}
                  className="p-1 rounded-lg hover:bg-white/10 transition-colors text-gray-400 hover:text-white"
                  aria-label="Skip all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Progress Bar */}
              <div className="h-1.5 bg-white/10 rounded-full overflow-hidden mb-4">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.3 }}
                  className="h-full bg-purple-600"
                />
              </div>

              {/* Content */}
              <h3 className="text-xl font-bold text-white mb-2">
                {currentStepData.title}
              </h3>
              <p className="text-gray-400 mb-6 leading-relaxed">
                {currentStepData.description}
              </p>

              {/* Actions */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {currentStep > 0 && (
                    <button
                      onClick={handlePrevious}
                      className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white transition-colors flex items-center gap-2"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Previous
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSkip}
                    className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-gray-400 hover:text-white transition-colors flex items-center gap-2"
                  >
                    <SkipForward className="w-4 h-4" />
                    Skip
                  </button>
                  <GradientButton
                    onClick={handleNext}
                    className="h-10"
                  >
                    {currentStep < steps.length - 1 ? (
                      <>
                        Next
                        <ArrowRight className="w-4 h-4" />
                      </>
                    ) : (
                      'Finish'
                    )}
                  </GradientButton>
                </div>
              </div>
            </div>

            {/* Arrow pointing to highlighted element */}
            {currentStepData.position !== 'center' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute w-0 h-0"
                style={{
                  [currentStepData.position === 'top' ? 'bottom' : 'top']: '-8px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  borderLeft: '8px solid transparent',
                  borderRight: '8px solid transparent',
                  [currentStepData.position === 'top'
                    ? 'borderBottom'
                    : 'borderTop']: '8px solid rgba(255, 255, 255, 0.1)',
                }}
              />
            )}
          </motion.div>
        )}
      </div>
    </AnimatePresence>
  );
}


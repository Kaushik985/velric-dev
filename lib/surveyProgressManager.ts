/**
 * Survey Progress Save Manager
 * 
 * Handles debounced saving of survey progress to prevent excessive API calls
 * Batches updates and saves periodically or when threshold is met
 */

interface SaveItem {
  fieldName: string;
  fieldValue: any;
  timestamp: number;
}

class SurveyProgressManager {
  private saveQueue: SaveItem[] = [];
  private debounceTimer: NodeJS.Timeout | null = null;
  private currentStep: number = 1;
  private readonly DEBOUNCE_DELAY = 1500; // 1.5 seconds - shorter for faster saves
  private readonly BATCH_SIZE = 3; // Save after 3 fields changed - lower threshold
  private readonly MAX_WAIT_TIME = 5000; // Force save after 5 seconds - shorter wait
  private lastSaveTime: number = 0;
  private isSaving: boolean = false;
  private onSave?: (data: any) => Promise<any>;
  private maxWaitTimer: NodeJS.Timeout | null = null;

  constructor(onSave?: (data: any) => Promise<any>) {
    this.onSave = onSave;
    this.startMaxWaitTimer();
  }

  /**
   * Queue a field update for batched saving
   */
  public queueUpdate(fieldName: string, fieldValue: any) {
    this.saveQueue.push({
      fieldName,
      fieldValue,
      timestamp: Date.now(),
    });

    console.log(`[SurveyProgressManager] Queued: ${fieldName}, queue size: ${this.saveQueue.length}`);

    // If batch size reached, save immediately
    if (this.saveQueue.length >= this.BATCH_SIZE) {
      console.log(`[SurveyProgressManager] Batch size reached (${this.BATCH_SIZE}), flushing now`);
      this.flush();
    } else {
      // Otherwise debounce
      this.resetDebounceTimer();
    }
  }

  /**
   * Set current step (used to track which step user is on)
   */
  public setCurrentStep(step: number) {
    this.currentStep = step;
    console.log(`[SurveyProgressManager] Current step set to: ${step}`);
  }

  /**
   * Flush all queued updates to the save handler
   */
  public async flush() {
    if (this.saveQueue.length === 0 || this.isSaving) {
      return;
    }

    // Clear timers
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    this.isSaving = true;
    const queuedItems = [...this.saveQueue];
    this.saveQueue = [];

    try {
      if (this.onSave) {
        // Convert array of updates to object
        const updates: any = {};
        queuedItems.forEach((item) => {
          updates[item.fieldName] = item.fieldValue;
        });

        console.log(
          `[SurveyProgressManager] Flushing ${Object.keys(updates).length} field(s) for step ${this.currentStep}`
        );

        await this.onSave({
          step: this.currentStep,
          partialFormData: updates,
        });

        this.lastSaveTime = Date.now();
        console.log("[SurveyProgressManager] ✅ Progress saved successfully");
      }
    } catch (error) {
      console.error("[SurveyProgressManager] ❌ Error saving progress:", error);
      // Re-queue failed items
      this.saveQueue = [...queuedItems, ...this.saveQueue];
      console.log(`[SurveyProgressManager] Re-queued ${queuedItems.length} items due to save failure`);
    } finally {
      this.isSaving = false;
    }
  }

  /**
   * Reset debounce timer
   */
  private resetDebounceTimer() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      console.log("[SurveyProgressManager] Debounce timer triggered, flushing");
      this.flush();
    }, this.DEBOUNCE_DELAY);
  }

  /**
   * Start max wait timer - forces save after MAX_WAIT_TIME even if queue not full
   */
  private startMaxWaitTimer() {
    this.maxWaitTimer = setInterval(() => {
      if (
        this.saveQueue.length > 0 &&
        Date.now() - this.lastSaveTime > this.MAX_WAIT_TIME
      ) {
        console.log("[SurveyProgressManager] Force save triggered (max wait time reached)");
        this.flush();
      }
    }, this.MAX_WAIT_TIME / 2);
  }

  /**
   * Destroy the manager and flush any remaining items
   */
  public async destroy() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    if (this.maxWaitTimer) {
      clearInterval(this.maxWaitTimer);
    }
    console.log("[SurveyProgressManager] Destroying manager, flushing remaining items");
    await this.flush();
  }
}

export default SurveyProgressManager;

// Velric Wrapped - Zustand State Management

import { create } from 'zustand';
import { WrappedAnalysis } from '@/types/wrapped';

interface WrappedStore {
  // Data
  analysis: WrappedAnalysis | null;

  // UI State
  currentSlide: number;
  totalSlides: number;
  isLoading: boolean;
  error: string | null;
  hasMinimumActivity: boolean;

  // Actions
  setAnalysis: (data: WrappedAnalysis | null) => void;
  setHasMinimumActivity: (has: boolean) => void;
  nextSlide: () => void;
  prevSlide: () => void;
  goToSlide: (index: number) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const TOTAL_SLIDES = 8;

export const useWrappedStore = create<WrappedStore>((set, get) => ({
  // Initial state
  analysis: null,
  currentSlide: 0,
  totalSlides: TOTAL_SLIDES,
  isLoading: false,
  error: null,
  hasMinimumActivity: false,

  // Actions
  setAnalysis: (data) => set({ analysis: data }),

  setHasMinimumActivity: (has) => set({ hasMinimumActivity: has }),

  nextSlide: () =>
    set((state) => ({
      currentSlide: Math.min(state.currentSlide + 1, state.totalSlides - 1),
    })),

  prevSlide: () =>
    set((state) => ({
      currentSlide: Math.max(state.currentSlide - 1, 0),
    })),

  goToSlide: (index) =>
    set((state) => ({
      currentSlide: Math.max(0, Math.min(index, state.totalSlides - 1)),
    })),

  setLoading: (isLoading) => set({ isLoading }),

  setError: (error) => set({ error }),

  reset: () =>
    set({
      analysis: null,
      currentSlide: 0,
      isLoading: false,
      error: null,
      hasMinimumActivity: false,
    }),
}));

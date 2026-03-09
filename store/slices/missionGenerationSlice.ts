import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface MissionGenerationState {
  isGenerating: boolean;
  generatingMessage: string;
  totalMissionsAvailable: number;
  lastGenerationTime: number | null;
  generationError: string | null;
}

const initialState: MissionGenerationState = {
  isGenerating: false,
  generatingMessage: 'Generating missions for you. This may take a moment...',
  totalMissionsAvailable: 0,
  lastGenerationTime: null,
  generationError: null,
};

const missionGenerationSlice = createSlice({
  name: 'missionGeneration',
  initialState,
  reducers: {
    startMissionGeneration: (state) => {
      state.isGenerating = true;
      state.generationError = null;
    },
    completeMissionGeneration: (state, action: PayloadAction<{ missionCount: number }>) => {
      state.isGenerating = false;
      state.totalMissionsAvailable = action.payload.missionCount;
      state.lastGenerationTime = Date.now();
    },
    failMissionGeneration: (state, action: PayloadAction<{ error: string }>) => {
      state.isGenerating = false;
      state.generationError = action.payload.error;
    },
    setTotalMissionsAvailable: (state, action: PayloadAction<number>) => {
      state.totalMissionsAvailable = action.payload;
    },
    resetMissionGeneration: (state) => {
      state.isGenerating = false;
      state.generationError = null;
    },
    setGeneratingMessage: (state, action: PayloadAction<string>) => {
      state.generatingMessage = action.payload;
    },
  },
});

export const {
  startMissionGeneration,
  completeMissionGeneration,
  failMissionGeneration,
  setTotalMissionsAvailable,
  resetMissionGeneration,
  setGeneratingMessage,
} = missionGenerationSlice.actions;

export default missionGenerationSlice.reducer;

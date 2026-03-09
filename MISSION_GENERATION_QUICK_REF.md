# Mission Generation Optimization - Quick Reference

## How It Works

### Automatic Background Generation
When a user lands on the dashboard:
1. If they have **0 missions available**, the system automatically starts generating 3 new missions
2. This happens in the **background** - user can continue browsing the dashboard
3. The **Missions button** is disabled with a loading spinner
4. A **snackbar message** displays: "Please wait till the missions are being generated for you"
5. Once complete, the button re-enables and missions are available

### User Experience Timeline

```
User Navigates to Dashboard
           ↓
    Dashboard Loads
           ↓
    Survey Data Fetched
           ↓
    [0 missions check]
           ↓
    ✓ Generation Starts (background)
    ✓ Snackbar appears
    ✓ Missions button disabled
           ↓
    User can view:
    • Velric Score
    • Analytics
    • Stats & Performance
    • etc.
           ↓
    [~30 seconds later]
           ↓
    ✓ Missions Generated
    ✓ Success Snackbar
    ✓ Missions Button Enabled
    ✓ Dashboard Data Refreshed
```

## Code Architecture

### 1. Redux State (`store/slices/missionGenerationSlice.ts`)
```typescript
{
  isGenerating: boolean,           // Currently generating?
  generatingMessage: string,       // Status message
  totalMissionsAvailable: number,  // Count of generated missions
  lastGenerationTime: number|null, // When generated
  generationError: string|null     // Error details if failed
}
```

### 2. Hook Logic (`hooks/useDashboardMissionGeneration.ts`)
- Monitors: `userId`, `userType`, `surveyData`, `missionCount`
- When `missionCount === 0`:
  1. Dispatch `startMissionGeneration()`
  2. Show snackbar
  3. Call appropriate API endpoint:
     - `/api/v2/missions/generate` (technical users)
     - `/api/missions/generate` (non-technical users)
  4. On success: Dispatch `completeMissionGeneration()`, refetch data
  5. On error: Dispatch `failMissionGeneration()`, show error

### 3. UI Updates
- **TopBar.tsx**: Disable missions nav button when `isGenerating || isProcessing`
- **Sidebar.tsx**: Same disable logic
- Visual indicators:
  - Spinner animation
  - Reduced opacity (50%)
  - Tooltip with status
  - Disabled cursor

## Integration Points

### Dashboard (`pages/user-dashboard.tsx`)
```typescript
// 1. Fetch survey data
const [userType, setUserType] = useState<'technical' | 'non-technical' | null>(null);
const [surveyData, setSurveyData] = useState<any>(null);

// 2. Use the generation hook
const { isGenerating } = useDashboardMissionGeneration({
  userId: user?.id,
  userType,
  surveyData,
  missionCount: analyticsMissions.length,
  onGenerationComplete: async () => {
    // Refetch dashboard data
  }
});
```

### Navigation Components
```typescript
// TopBar & Sidebar both use:
const { isGenerating } = useSelector((state: RootState) => state.missionGeneration);

// Combined with existing processing status
const { isProcessing } = useMissionProcessingStatus(user?.id);

// Disable when either is true
const isMissionProcessing = item.id === 'missions' && (isProcessing || isGenerating);
```

## Snackbar Messages

| Event | Message | Type |
|-------|---------|------|
| Generation starts | "Please wait till the missions are being generated for you" | info |
| Generation succeeds | "Successfully generated missions!" | success |
| Generation fails | [Error message from API] | error |

## Performance Impact

| Metric | Before | After |
|--------|--------|-------|
| Dashboard load time | ~30s+ (blocked) | Immediate (background) |
| User wait time | 30+ seconds | ~5 seconds (can use dashboard) |
| Timeout risk | High (504 errors) | Eliminated |
| UX Quality | Poor (blank screen) | Excellent (full dashboard) |

## Deployment Notes

1. **No breaking changes** - existing code continues to work
2. **Backward compatible** - manual generation on missions page still works
3. **Build succeeds** - no compilation errors
4. **Redux persisted** - mission state is transient (not saved)
5. **Fallback logic** - if auto-generation fails, user can still manually generate

## Troubleshooting

### Missions button still showing as disabled after generation
- Check if API response succeeded
- Verify missions count increased
- Check console for errors in `failMissionGeneration()`

### Snackbar not appearing
- Verify Redux store is properly configured
- Check `useSnackbar()` hook is imported correctly
- Ensure `SnackbarContext` provider is in app wrapper

### Generation not starting automatically
- Verify user has completed survey (`userType` set)
- Check `missionCount` is 0
- Look for errors in browser console

### Missions button staying disabled
- Check `isGenerating` state in Redux DevTools
- Verify `completeMissionGeneration()` action dispatched
- Check for errors preventing state reset

## Future Enhancements

1. **Polling for updates** - Periodically check generation status instead of fire-and-forget
2. **Retry logic** - Automatically retry if generation fails
3. **Progressive loading** - Show 1-2 missions as they're generated instead of all at once
4. **Analytics** - Track generation success/failure rates for optimization
5. **User preference** - Allow users to opt-in/out of auto-generation

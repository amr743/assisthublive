

# Add Robust Plan History for All Users

## Current State
- The "Plan History" tab already exists in the Planner page and is visible to all roles (agents, senior agents, team leaders, etc.)
- Auto-archival of yesterday's plan only runs client-side when the PlanHistoryTab component mounts -- meaning if a user never opens that tab, their plan doesn't get archived
- The `PlanHistoryTab` component only fetches the current user's own past plans

## What Needs to Change

### 1. Auto-Archive Plans on Dashboard Load (Not Just Plan History Tab)
Move the `archiveYesterdayPlan` logic so it runs when any user logs in or visits the Dashboard, not only when they open the Plan History tab. This ensures every user's plans get archived daily regardless of which pages they visit.

**File: `src/pages/Dashboard.tsx`**
- Import `subDays` and `format` from `date-fns`
- Add an `archiveYesterdayPlan` function (same logic as in `PlanHistoryTab`) that runs on mount
- This ensures the archival happens for agents and trainees who primarily use the Dashboard

### 2. Auto-Archive on Planner Page Load (Top Level)
Move the archival call from inside `PlanHistoryTab` to the parent `Planner` page's `useEffect`, so it runs regardless of which tab is active.

**File: `src/pages/Planner.tsx`**
- Add `archiveYesterdayPlan` logic in the main component's `useEffect` (alongside `fetchTodaysPlan`)
- Remove the archival from `PlanHistoryTab` to avoid duplication

### 3. Keep PlanHistoryTab as Read-Only History Viewer
**File: `src/components/planner/PlanHistoryTab.tsx`**
- Remove the `archiveYesterdayPlan` function and its `useEffect` call (moved to parent)
- Keep only the `fetchPastPlans` data loading and rendering logic

## Technical Details

### Archive Logic (runs on Dashboard + Planner mount)
```text
1. Get current user
2. Calculate yesterday's date
3. Check if a daily_game_plan exists for yesterday
4. If yes, check if an 'archive' event already exists in daily_game_plan_history
5. If not archived, fetch all tasks for that plan and insert an archive record
```

### Files Modified
| File | Change |
|------|--------|
| `src/pages/Dashboard.tsx` | Add archiveYesterdayPlan on mount |
| `src/pages/Planner.tsx` | Add archiveYesterdayPlan on mount |
| `src/components/planner/PlanHistoryTab.tsx` | Remove archival logic, keep display only |

### No Database Changes Needed
The `daily_game_plan_history` table and RLS policies already support this flow for all authenticated users.


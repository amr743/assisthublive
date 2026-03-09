

# Update Task Cards to Show Start/End Times and Correct Status Labels

## What Changes

### 1. Compute end time and refine status labels in `renderTaskCard` (Planner.tsx)

Currently each task card shows only the scheduled start time and duration. The logic also marks any task past its start time as "Overdue" which is incorrect per the new rules.

**New status logic:**
- Compute `endTime = scheduled_time + estimated_duration_minutes`
- Display both start and end time: e.g. "9:00 AM - 9:30 AM"
- **Past Due**: Task was started (`actual_start_time` exists) AND `actual_start_time > scheduled_time`. Only show while task is not completed.
- **Overdue**: Task is NOT completed AND current time > endTime. 
- **No label**: If task duration hasn't elapsed yet (current time <= endTime) and it was started on time (or not started yet but endTime hasn't passed).

**Files to change:**

| File | Change |
|------|--------|
| `src/pages/Planner.tsx` | Update `is_overdue` computation in `fetchTodaysPlan` and `fetchTeamPlans` to use end time. Add `is_past_due` flag. Update `renderTaskCard` to show start-end time range and correct badges. |
| `src/components/planner/PlannerCalendar.tsx` | Show start-end time on calendar task chips. Update overdue/past-due badge logic. |
| `src/components/home/ActiveTaskCard.tsx` | Show end time alongside start time. Apply same Past Due / Overdue logic. |

### 2. Detailed changes in Planner.tsx

**In `fetchTodaysPlan` (around line 262-270):**
Replace the `is_overdue` computation. For each task, calculate end time from `scheduled_time + estimated_duration_minutes`. Set:
- `is_past_due`: `actual_start_time && scheduled_time && actual_start_time > scheduled_time_as_iso && status !== 'completed'`
- `is_overdue`: `scheduled_time && status !== 'completed' && now > endTime`

**In `renderTaskCard` (around line 887-1038):**
- Replace the single "Overdue" badge with two possible badges: "Past Due" (yellow/warning) and "Overdue" (red/destructive)
- In the time display section, compute and show end time: `{formatTime(scheduled_time)} - {formatTime(endTime)}`
- Remove the standalone duration display since start-end already implies it

**In `fetchTeamPlans` (around line 358-371):**
Apply the same `is_past_due` / `is_overdue` logic for team member tasks.

### 3. PlannerCalendar.tsx

- Replace the duration badge (`{task.estimated_duration_minutes}m`) with a time range badge: `{startTime} - {endTime}`
- Apply the same two-badge system for Past Due and Overdue

### 4. ActiveTaskCard.tsx

- Show end time computed from `scheduled_time + estimated_duration_minutes`
- Apply the same Past Due / Overdue badge logic

### Task interface update

Add `is_past_due?: boolean` to the Task interface in Planner.tsx (line 45-62) and propagate to PlannerCalendar and ActiveTaskCard interfaces.


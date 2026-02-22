

## Plan History Table + Daily Archival + Agent Self-View Scores

### 1. Create `daily_game_plan_history` Table

The code already references this table via `(supabase as any)` casts, but it does not exist in the database. We need to create it.

**Schema:**
```text
daily_game_plan_history
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid()
  plan_id         UUID (nullable, references daily_game_plans)
  task_id         UUID (nullable)
  user_id         UUID NOT NULL
  event_type      TEXT NOT NULL (create, update, delete, status_change, archive)
  before_state    JSONB
  after_state     JSONB
  changed_by      UUID
  changed_at      TIMESTAMPTZ DEFAULT now()
```

**RLS Policies:**
- Users can view history for their own plans (`user_id = auth.uid()`)
- Management (TL+) can view history for hierarchy members
- Authenticated users can insert history entries
- Admin can manage all

### 2. Add a "Plan History" Tab to the Planner

Currently, the plan history is shown inline under "My Plan" only for today's plan. We will add a new tab called **"Plan History"** that:
- Lists all past daily plans (not just today), grouped by date
- For each date, shows the plan's tasks as a read-only summary (task title, type, scheduled time, status, actual start/end)
- Allows browsing previous days to review what was planned and completed

**Data source:** Query `daily_game_plans` for the current user ordered by `plan_date DESC`, then for each plan load its `game_plan_tasks`.

### 3. End-of-Day Plan Archival

When a user views the Planner and there are plans from previous days that haven't been archived, insert an "archive" event into `daily_game_plan_history` capturing the final state of all tasks for that day. This is a client-side check:
- On Planner load, check if yesterday's plan exists and has no "archive" event in history
- If so, insert an archive record with the full task snapshot as `after_state`

This ensures every completed day's plan is preserved in history with its time details.

### 4. Wire Up Agent Self-View Scores in AgentMetricsView.tsx

The `selfScores` state already exists with `{ productivity: 0, conformance: 0 }`. We need to:

**Fetch logic (added to `useEffect` alongside existing fetches):**
- Query `task_productivity_metrics` for the user's most recent date to get `productivity_score`, `tasks_on_time`, `tasks_planned` (conformance = tasks_on_time / tasks_planned * 100)
- Query `shift_schedules` + `user_status` for today to compute utilization (productive time / shift duration)
- Fall back to computing from today's `game_plan_tasks` if no `task_productivity_metrics` row exists

**Render: Add 3 score cards** in the KPI grid:
- Productivity Score (tasks completed / total tasks)
- Conformance Score (tasks started on time / total tasks)
- Utilization Score (productive AUX time / shift time) -- shows "N/A" if no shift schedule exists

### Technical Details

**Database Migration:**
- Create `daily_game_plan_history` table with RLS
- Add to Supabase realtime publication (optional, for live history updates)

**Files Modified:**
- `src/pages/Planner.tsx` -- Add "Plan History" tab, end-of-day archival logic, remove `(supabase as any)` casts for history table
- `src/components/dashboard/AgentMetricsView.tsx` -- Add `fetchSelfScores` function, render 3 new MetricCard components
- `src/integrations/supabase/types.ts` -- Will auto-update after migration

**No edge function changes needed.** All logic is client-side queries against existing tables.

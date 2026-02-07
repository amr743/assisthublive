

# Phase 3: Notifications, Calendar, Action Audit, Productivity KPI

This phase adds the monitoring and audit infrastructure layer. It covers 5 sub-features: a real-time notification system, sound alerts, a calendar view for tasks, action audit logging, and a productivity KPI tab on the Metrics Dashboard.

---

## 3A. Notification System

**What changes:** A new `notifications` table stores system-generated alerts, and a `NotificationBell` component in the header replaces the current static bell icon with a live, clickable notification panel.

**Database (new table):**

```text
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'system',
    -- types: 'task_due', 'plan_published', 'ticket_assigned', 'coaching_booked', 'follow_up_due', 'system'
  source_type TEXT,
    -- e.g. 'game_plan_tasks', 'tickets', 'coaching_tickets'
  source_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS: users see their own; management can insert for hierarchy
-- Enable realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
```

**New component:** `src/components/layout/NotificationBell.tsx`
- Replaces the hardcoded bell in `MainLayout.tsx`
- Queries `notifications` where `user_id = auth.uid()` and `is_read = false` for the badge count
- On click, opens a popover/dropdown with recent notifications (last 20)
- Each notification shows title, message, time ago, and a "Mark read" button
- "Mark all read" button at the top
- Uses Supabase Realtime to subscribe to new notifications in real time
- When a new notification arrives, updates the unread count badge instantly

**Notification creation logic (server-side):**
- Modify `publish-team-plan` edge function: after creating plans, insert a notification for each target user ("Your daily plan has been published")
- Modify `generate-game-plan` edge function: if coaching tickets are auto-integrated, insert a notification for both the agent and the coach
- Client-side: when a ticket is assigned (in Tickets page), insert a notification for the assignee
- The nightly `process-daily-tasks` function: insert notifications for overdue tasks when it runs

---

## 3B. Sound Alerts

**What changes:** When a new notification arrives via Realtime, play a short browser audio alert if the user's `sound_alerts` setting is enabled.

**Implementation in `NotificationBell.tsx`:**
- Read the user's `sound_alerts` preference from `user_settings` table (column already exists, defaults to `false`)
- When the Realtime subscription fires a new notification:
  - If `sound_alerts === true`, play a notification sound using the Web Audio API (generate a short beep tone programmatically -- no external audio file needed)
- The `SystemSettings.tsx` page already has a toggle for `sound_alerts`; no UI changes needed there

---

## 3C. Calendar Integration

**What changes:** Add a calendar view to the Planner page as a third tab ("Calendar"), showing today's tasks as time-slot events.

**New component:** `src/components/planner/PlannerCalendar.tsx`
- Uses the existing `react-day-picker` Calendar component for date selection
- Below the calendar, renders a vertical time-slot grid (6 AM to 10 PM in 30-min increments)
- Tasks from `game_plan_tasks` are positioned in the grid based on `scheduled_time` and `estimated_duration_minutes`
- Color-coded by task type (same colors as existing: blue for lead_work, green for follow_up, orange for ticket, purple for coaching)
- Clicking a task shows its detail (same expand/collapse as in the task list view)
- Booked (locked) tasks show with a lock icon overlay
- Overdue tasks show with a red border

**Frontend changes in `src/pages/Planner.tsx`:**
- Add a "Calendar" tab trigger after "My Game Plan" and "Team Plans"
- Calendar tab content renders the `PlannerCalendar` component, passing the current tasks array
- Date selection in the calendar re-fetches tasks for the selected date

---

## 3D. Action Audit Logging

**What changes:** A new `user_action_log` table tracks all significant user operations, and a `useAuditLog` hook provides a simple interface for components to log actions.

**Database (new table):**

```text
CREATE TABLE public.user_action_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  action_type TEXT NOT NULL,
    -- 'button_click', 'form_submit', 'status_change', 'data_change', 'navigation'
  action_detail TEXT NOT NULL,
    -- Human-readable description, e.g. "Completed task: Call Zero Pool Students"
  target_entity TEXT,
    -- 'ticket', 'customer', 'task', 'coaching', 'plan', 'user'
  target_id UUID,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS: Users can insert their own; Admins can view all; Management can view hierarchy
```

**New hook:** `src/hooks/useAuditLog.ts`
- Exposes `logAction(actionType, actionDetail, targetEntity?, targetId?, metadata?)` function
- Automatically includes the current user's ID from AuthContext
- Inserts into `user_action_log` asynchronously (fire-and-forget, no blocking)
- Silently catches errors to avoid disrupting user experience

**Integration points (add `logAction` calls to existing components):**
- `Planner.tsx`: Log task complete, task start, plan generate, plan publish
- `Tickets.tsx`: Log ticket create, ticket assign, status change
- `StartLiveCall.tsx`: Log call start, call end, remark submit
- `Monitor.tsx`: Log audit start, audit submit, coaching ticket create
- `MyCustomers.tsx`: Log customer profile create, update
- `AdminDashboard.tsx`: Log user create, user delete, profile edit

**Admin visibility:**
- Extend the existing `AdminActivityHistory.tsx` component to ALSO query `user_action_log` and show it in a second sub-tab ("All User Actions") alongside the existing admin-only audit log
- Add new action type configs for the user action types

---

## 3E. Productivity KPI on Metrics Dashboard

**What changes:** Add a "Productivity" tab to the MetricsDashboard page (visible for Team Leaders and above) that reads from the existing `task_productivity_metrics` table.

**New component:** `src/components/dashboard/ProductivityKPIView.tsx`
- Fetches `task_productivity_metrics` for the date range (last 7 days and last 30 days toggleable)
- For Team Leaders: shows metrics for all team members (via hierarchy query)
- For Seniors: shows metrics for small team members only
- Displays:
  - Summary cards: Avg Tasks Planned, Avg Tasks Completed, On-Time Rate %, Avg Productivity Score
  - Per-agent breakdown table: Agent Name, Tasks Planned, Completed, On-Time, Overdue, Rolled Over, Productivity Score
  - Trend chart (using existing Recharts): daily productivity_score over time, with lines per agent or aggregated team view
  - Duration analysis: total_estimated_minutes vs total_actual_minutes comparison (bar chart)

**Frontend changes in `src/pages/MetricsDashboard.tsx`:**
- Add "Productivity" tab trigger to the TL+/Manager/Trainer views (3 existing tabs + 1 new)
- Tab content renders the `ProductivityKPIView` component

---

## Database Migration Summary

```text
-- 1. Notifications table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'system',
  source_type TEXT,
  source_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can view their own notifications
CREATE POLICY "Users can view own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

-- Users can update (mark read) their own notifications
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- Authenticated users can insert notifications (for cross-user notification creation)
CREATE POLICY "Authenticated can insert notifications" ON public.notifications
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Admin can delete notifications
CREATE POLICY "Admin can delete notifications" ON public.notifications
  FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Restrictive base policy
CREATE POLICY "Require auth for notifications" ON public.notifications
  AS RESTRICTIVE FOR ALL USING (auth.uid() IS NOT NULL);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- 2. User action log table
CREATE TABLE public.user_action_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  action_type TEXT NOT NULL,
  action_detail TEXT NOT NULL,
  target_entity TEXT,
  target_id UUID,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.user_action_log ENABLE ROW LEVEL SECURITY;

-- Users can insert their own logs
CREATE POLICY "Users can insert own action logs" ON public.user_action_log
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can view their own logs
CREATE POLICY "Users can view own action logs" ON public.user_action_log
  FOR SELECT USING (auth.uid() = user_id);

-- Admin can view all logs
CREATE POLICY "Admin can view all action logs" ON public.user_action_log
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

-- Management can view hierarchy logs
CREATE POLICY "Management can view hierarchy logs" ON public.user_action_log
  FOR SELECT USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

-- Restrictive base policy
CREATE POLICY "Require auth for action logs" ON public.user_action_log
  AS RESTRICTIVE FOR ALL USING (auth.uid() IS NOT NULL);
```

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `supabase/migrations/...` | CREATE | notifications + user_action_log tables with RLS |
| `src/components/layout/NotificationBell.tsx` | CREATE | Live notification bell with popover, realtime subscription, sound alerts |
| `src/components/layout/MainLayout.tsx` | MODIFY | Replace static bell with NotificationBell component |
| `src/components/planner/PlannerCalendar.tsx` | CREATE | Calendar time-slot view for daily tasks |
| `src/pages/Planner.tsx` | MODIFY | Add Calendar tab |
| `src/hooks/useAuditLog.ts` | CREATE | Action logging hook |
| `src/components/dashboard/ProductivityKPIView.tsx` | CREATE | Productivity metrics with charts and per-agent breakdown |
| `src/pages/MetricsDashboard.tsx` | MODIFY | Add Productivity tab for TL+ roles |
| `src/components/admin/AdminActivityHistory.tsx` | MODIFY | Add sub-tab for user action logs |
| `supabase/functions/publish-team-plan/index.ts` | MODIFY | Insert notifications on plan publish |
| `supabase/functions/generate-game-plan/index.ts` | MODIFY | Insert notifications for coaching auto-integration |
| `src/pages/Planner.tsx` | MODIFY | Add audit logging calls for task actions |

---

## Implementation Sequence

1. Database migration (create notifications + user_action_log tables)
2. Create `NotificationBell.tsx` with realtime + sound alerts, update `MainLayout.tsx`
3. Create `useAuditLog.ts` hook, integrate into key pages
4. Create `PlannerCalendar.tsx`, add Calendar tab to `Planner.tsx`
5. Create `ProductivityKPIView.tsx`, add Productivity tab to `MetricsDashboard.tsx`
6. Update edge functions (publish-team-plan, generate-game-plan) to create notifications
7. Extend `AdminActivityHistory.tsx` with user action log sub-tab



# Ticketing System Overhaul, Metrics Dashboard Enhancements, and AUX Scheduling System

This is a large set of changes spanning the ticketing flow, metrics dashboard, task/plan status logic, and a new shift-based AUX scheduling system. Here is the breakdown:

---

## Part 1: Ticketing System Rework

### Current State
- The Tickets page has different views for agents vs seniors/coaches vs management, but lacks a clear "Queue" vs "Closed" tab structure.
- Ticket creation form has no screenshot upload field.
- The `tickets` table is missing a `screenshot_url` column.
- The ticket detail dialog does not display screenshots or the assigned-to user info to submitters.
- The storage bucket `ticket-screenshots` exists but is private.

### Changes

**Database Migration:**
- Add `screenshot_url TEXT` column to the `tickets` table.
- Make the `ticket-screenshots` bucket public so screenshots are viewable in the detail dialog.

**Ticket Creation Form (`src/pages/Tickets.tsx`):**
- Add the `TicketScreenshotUploader` component to the "Create Ticket" dialog.
- Save the uploaded screenshot URL into the new `screenshot_url` field on insert.

**Tickets Page Tab Structure:**
- Restructure ALL role views to have two consistent tabs:
  - **Tab 1 - "Tickets on Queue"**: Shows tickets with status `open` or `in_progress`.
  - **Tab 2 - "Closed Tickets"**: Shows tickets with status `resolved` or `closed`.
- Remove the separate seniors/coaches "My Tickets" / "Assigned to Me" split (merge into the queue/closed pattern).
- For agents: show "My Requests" as the page title, same two-tab structure filtered to their own submitted tickets plus tickets assigned to them.
- For Team Leaders and above: show all accessible tickets.

**Ticket List Enhancements:**
- Show "Assigned to: [CRM Name]" badge on each ticket card when a ticket is assigned, visible to all viewers including the submitter.
- When status changes to resolved/closed, the ticket automatically moves from the Queue tab to the Closed tab (no special logic needed -- it is just filtered by status).

**Ticket Detail Dialog (`src/components/tickets/TicketDetailDialog.tsx`):**
- Display the screenshot image if `screenshot_url` is present.
- Display the submitter CRM name, customer ID, and full description.
- Show the "Assigned to" user's CRM name.
- Realtime updates: add a Supabase realtime subscription on the `tickets` table so status/assignment changes reflect immediately for the submitter.

---

## Part 2: Planner Task Status Logic

### Current State
- Tasks have `scheduled_time`, `actual_start_time`, `actual_end_time`, `is_overdue`, `estimated_duration_minutes`, and `completed_at` fields.
- The overdue/past-due distinction is not clearly enforced in the UI.

### Changes

**Task Status Display Rules (Planner page and dashboard):**
- **On Time**: Task started at or before `scheduled_time` -- do NOT show any overdue indicator.
- **Past Due**: Task started AFTER `scheduled_time` -- show a "Past Due" badge (started late).
- **Overdue**: Task did not complete by the expected end time (`scheduled_time + estimated_duration_minutes`) -- show an "Overdue" badge.
- These badges will be added to the task card rendering in the Planner page.

---

## Part 3: Conformance and Productivity Tabs (Metrics Dashboard)

### Conformance Tab Enhancements
- Show per-agent breakdown: for each user, display:
  - Tasks started on time vs total assigned tasks (conformance rate).
  - Tasks completed on time vs total tasks (on-time completion rate).
- Calculate conformance as: `(tasks started on time) / (total assigned tasks) * 100`.
- Show this in a table with each agent's CRM name, tasks on time, tasks late, and conformance percentage.

### Productivity Tab Enhancements
- Calculate productivity as: `(tasks completed) / (total tasks assigned) * 100`.
- Already partially implemented; will ensure the per-agent table shows this clearly.

---

## Part 4: AUX Scheduling and Utilization System

### New Database Table: `shift_schedules`
```text
id              UUID PRIMARY KEY
user_id         UUID NOT NULL
shift_date      DATE NOT NULL
shift_start     TIME NOT NULL
shift_end       TIME NOT NULL
created_by      UUID
created_at      TIMESTAMPTZ DEFAULT now()
```
- Unique constraint on `(user_id, shift_date)`.
- RLS: Users can view own, TL can view team, Management can view all, TL+ can insert/update.

### AUX Monitoring View
- New component `AUXScheduleView` under the Productivity tab or as a sub-section in Conformance.
- Each user sees their shift timeline with AUX status slots and a real-time seconds counter showing elapsed time in current AUX status.
- Team Leaders see all agents from their team with live AUX status and elapsed time.

### Utilization Calculation
- **Utilization** = `(Total time in productive statuses) / (Total shift duration) * 100`
- Productive statuses: `available`, `coaching`, `management_activity`.
- Non-productive: `break_15`, `lunch_60`, `unavailable`.
- This will be calculated from `user_status.status_started_at` transitions throughout the shift.
- Display under the Productivity tab as a per-agent utilization percentage.

### Real-Time Seconds Counter
- Each user's AUX status card will show a live ticking seconds counter (using `setInterval` with 1-second updates) showing how long they have been in the current status.

---

## Part 5: Team Leader Visibility and Export

### Team Leader Full Agent Visibility
- Ensure the Metrics Dashboard (all tabs: Performance, Leadership, Conformance, Productivity) scopes data to the TL's team via `get_team_member_ids` RPC.
- Already partially implemented; will verify and fix any gaps.

### Export Capabilities for Team Leaders
- Add export buttons to the Conformance and Productivity tabs:
  - **Conformance Report CSV**: Agent, Tasks Assigned, Started On Time, Completed On Time, Conformance %, On-Time Rate %.
  - **Utilization Report CSV**: Agent, Shift Hours, Productive Time, Non-Productive Time, Utilization %.
  - **Productivity Report CSV**: Agent, Tasks Planned, Tasks Completed, Completion Rate %, Productivity Score.

---

## Part 6: Agent Self-View Scores

### Agent Metrics View Enhancement (`AgentMetricsView.tsx`)
- Add three new score cards visible to every agent on their own dashboard:
  - **Productivity Score**: Tasks completed / total tasks.
  - **Utilization Score**: Productive time / shift time.
  - **Conformance Score**: Tasks started on time / total tasks.
- These are calculated from the same data sources used by the management views.

---

## Technical Summary

### Database Changes
1. Add `screenshot_url TEXT` to `tickets` table.
2. Make `ticket-screenshots` bucket public.
3. Create `shift_schedules` table with RLS.
4. Enable realtime on `tickets` table.

### Files Modified
- `src/pages/Tickets.tsx` -- Two-tab restructure, screenshot in create form, assigned-to badges, realtime subscription.
- `src/components/tickets/TicketDetailDialog.tsx` -- Show screenshot, submitter/assignee CRM names.
- `src/components/dashboard/ConformanceDashboard.tsx` -- Per-agent conformance breakdown table, export button.
- `src/components/dashboard/ProductivityKPIView.tsx` -- Utilization section, export buttons.
- `src/components/dashboard/AgentMetricsView.tsx` -- Add productivity/utilization/conformance score cards.
- `src/pages/MetricsDashboard.tsx` -- Minor tab label adjustments if needed.

### New Files
- `src/components/dashboard/AUXScheduleView.tsx` -- Shift schedule + real-time AUX monitoring with seconds counter.
- `src/components/dashboard/UtilizationCard.tsx` -- Utilization calculation and display component.

### No Edge Function Changes Required
All calculations are client-side from existing Supabase tables. The shift schedule is a simple CRUD table.

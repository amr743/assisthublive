
# Phase 2: Planner Overhaul -- Pool-Based Tasks, Plan Publishing, Coaching Integration

This phase transforms the Planner from a basic task generator into a full team workflow engine. It covers 5 sub-features: pool-based lead breakdown, team plan publishing, follow-up auto-inclusion, coaching/ticket integration, and the "My Game Plan" tab for seniors/TLs.

---

## 2A. Pool-Based Task Generation with Lead Breakdown

**What changes:** When a plan specifies "70% zero pool", the system queries the `leads_database` for students assigned to the target user (by CRM name), filters by pool category (using `class_consumption_this_month`), calculates the count (e.g., 70% of zero-pool students), and creates a task with specific Student IDs listed as action items.

**Backend (Edge Function):** `supabase/functions/generate-game-plan/index.ts`
- After authorization, query `leads_database` where `cm_name = targetUserCrmName`
- For each pool distribution entry:
  - Pool 0: filter `class_consumption_this_month = 0`
  - Pool 1-7: filter `class_consumption_this_month BETWEEN 1 AND 7`
  - Pool 8+: filter `class_consumption_this_month >= 8`
- Calculate percentage: e.g., 70% of 50 zero-pool students = 35 students
- Select the first N students (ordered by `last_contact_date ASC` to prioritize least-recently-contacted)
- Store selected Student IDs and names as structured JSON in the task description
- Each pool task gets an `action_items` JSONB field with the student list

**Database:** Add `action_items` column (JSONB, nullable) to `game_plan_tasks` table to store the breakdown of specific students per task.

---

## 2B. Plan Publishing (Team Leader to Team)

**What changes:** Team Leaders can create a plan template with pool distributions and manual tasks, then "Publish to Team" to generate individual plans for each team member. They can exclude specific agents. Senior Agents get a "Publish to Small Team" option limited to their assigned small team members.

**New component:** `src/components/planner/TeamPlanPublisher.tsx`
- Renders a dialog with:
  - Pool distribution sliders (same as existing Manual Plan)
  - Manual tasks section
  - Team member checkbox list (fetched via `get_team_member_ids` for TLs or `get_small_team_members` for Seniors)
  - "Select All" / "Deselect All" controls
  - "Publish" button
- On publish, calls a new edge function `publish-team-plan`

**New edge function:** `supabase/functions/publish-team-plan/index.ts`
- Accepts: `planDate`, `poolDistributions`, `manualTasks`, `targetUserIds[]` (array of selected team members), `excludedUserIds[]`
- Authentication: requires TL+ role
- Authorization: verifies all target users are in caller's hierarchy
- For each target user:
  1. Resolves their CRM name from profiles
  2. Calls the same pool-based logic as `generate-game-plan` (queries leads_database, calculates student breakdowns)
  3. Auto-includes follow-ups and coaching tickets (logic from 2C and 2D below)
  4. Creates/updates `daily_game_plans` and `game_plan_tasks` for that user
- Returns summary of plans created per user

**Frontend changes:** `src/pages/Planner.tsx`
- Add "Publish to Team" button (visible for TL+) next to existing buttons
- Integrate `TeamPlanPublisher` dialog
- In the "Team Plans" tab (currently placeholder), show a list of published plans with status per team member

---

## 2C. Follow-Up Auto-Inclusion

**What changes:** The `generate-game-plan` edge function automatically checks for customer follow-ups due on the plan date and inserts them as priority tasks.

**Backend logic in `generate-game-plan/index.ts`:**
- Current code already queries `follow_up_schedules` -- enhance it to ALSO check `customers` table:
  - Query `customers` where `created_by = userId` AND `follow_up_day` matches the day-of-week for `planDate` (e.g., "Monday")
  - For each matching customer, create a follow-up task with `scheduled_time = follow_up_time`
  - These tasks get `priority = 0` (highest) to appear at top of the schedule
- Deduplicate: if a follow-up already exists in `follow_up_schedules` for the same customer and date, don't create a duplicate

---

## 2D. Coaching Ticket and Ticket Auto-Integration

**What changes:** Open coaching tickets and support tickets assigned to a user are automatically included as booked tasks in their daily plan.

**Backend logic in `generate-game-plan/index.ts`:**
- Query `coaching_tickets` where `agent_id = userId` AND `status = 'pending'` AND (`scheduled_date = planDate` OR `scheduled_date IS NULL`)
  - Create a "coaching" task for the agent
  - ALSO create a corresponding task for the coach (`created_by` field) -- requires creating/updating their plan too
- Query `tickets` where `assigned_to = userId` AND `status IN ('open', 'in_progress')`
  - Current code queries `submitted_by` -- change to `assigned_to` for correct behavior
  - Create a "ticket" task for each open ticket
- Coaching and ticket tasks appear as "booked" (non-deletable) slots in the plan

**Frontend:** In the task card rendering in `Planner.tsx`, add a "Booked" badge for coaching and ticket tasks, and prevent deletion of auto-generated tasks.

---

## 2E. "My Game Plan" Tab for Seniors/TLs

**What changes:** Seniors and TLs see two tabs: "My Game Plan" (their personal daily workflow) and "Team Plans" (plans they created/manage for their team).

**Frontend changes in `src/pages/Planner.tsx`:**
- Rename existing tabs:
  - For Seniors/TLs: "My Game Plan" + "Team Plans"
  - For Agents/Trainees: Only "My Daily Workflow"
- "Team Plans" tab content:
  - Fetch all `daily_game_plans` for today where `created_by = currentUser` or `user_id` is in hierarchy
  - Show a card per team member with task summary (total tasks, completed, overdue)
  - Click a member card to expand and see their task list (read-only for agents' tasks, editable for plans they published)
  - Seniors see only their small team members; TLs see the full team

---

## Database Migration

```text
ALTER TABLE game_plan_tasks ADD COLUMN IF NOT EXISTS action_items JSONB DEFAULT '[]';
ALTER TABLE game_plan_tasks ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;
ALTER TABLE game_plan_tasks ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT 'manual';
-- source_type: 'manual', 'pool_distribution', 'follow_up', 'coaching', 'ticket', 'published'
```

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `supabase/migrations/...` | CREATE | Add action_items, is_locked, source_type to game_plan_tasks |
| `supabase/functions/generate-game-plan/index.ts` | MODIFY | Pool-based lead breakdown, follow-up auto-inclusion, coaching/ticket integration, fix ticket query to use assigned_to |
| `supabase/functions/publish-team-plan/index.ts` | CREATE | New edge function for batch plan publishing to team |
| `supabase/config.toml` | MODIFY | Add publish-team-plan entry |
| `src/components/planner/TeamPlanPublisher.tsx` | CREATE | Team plan publishing dialog with member selection |
| `src/pages/Planner.tsx` | MODIFY | Add Publish button, enhance Team Plans tab, add task detail view with action items breakdown |
| `src/components/planner/AIPlannerChat.tsx` | MINOR | No major changes needed -- AI generate already produces structured tasks |
| `src/components/planner/TargetUserSelector.tsx` | MINOR | Already works for single-user selection; TeamPlanPublisher handles multi-select separately |

---

## Implementation Sequence

1. Database migration (add columns to game_plan_tasks)
2. Modify `generate-game-plan` edge function (pool breakdown, follow-ups, coaching, tickets)
3. Create `publish-team-plan` edge function + config.toml update
4. Create `TeamPlanPublisher.tsx` component
5. Update `Planner.tsx` (Publish button, Team Plans tab, task detail with action items)

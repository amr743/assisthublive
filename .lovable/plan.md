

# Admin Permission Management + Team Plan Creation + Plan Linking

## Overview

Three interconnected features will be implemented:
1. **Admin Permission Editor** -- Admins can grant/revoke action permissions to roles directly from the Admin Dashboard Permissions tab, with realtime system-wide refresh after every change.
2. **Team Plan Creation Flow** -- Team leaders, senior agents, and BLMs get a functional "Create Plan" flow in the Team Plans tab to generate and assign plans to their team members.
3. **Plan Linking** -- Plans created by team leaders are properly linked and instantly visible to team members via the existing realtime subscriptions.

---

## Part 1: Admin Permission Editor in Permissions Tab

### What You'll See
- A new "Grant Permission" button in the Permissions Detail View to add an action permission for the selected role.
- A "Revoke" button on each action row to remove a specific permission grant.
- A "Change Scope" dropdown on each action row (all / team / small_team / self).
- After any change (grant, revoke, or scope change), the entire system refreshes via realtime for all connected users.

### Technical Approach

**Modify: `src/components/admin/RolePermissionsSummary.tsx`**

1. Add a "Grant Permission" button that opens a dialog listing all system actions NOT yet assigned to the selected role.
2. Add inline "Revoke" and "Scope Selector" controls to each `ActionRow`.
3. On grant: INSERT into `action_permissions` with `role`, `action_id`, `scope_type`, `can_execute: true`.
4. On revoke: DELETE from `action_permissions` matching `role + action_id`.
5. On scope change: UPDATE `action_permissions.scope_type` for the matching row.
6. After each mutation, call `fetchPermissions()` to refresh the local view.
7. Toast success/error for each operation.

**Database: Enable Realtime for `action_permissions`**

A migration will add `action_permissions` to the `supabase_realtime` publication so all connected clients can detect permission changes.

**Modify: `src/pages/AdminDashboard.tsx`**

Add a realtime subscription to `action_permissions` that triggers a re-fetch of dashboard data when any permission row changes. This ensures all admin sessions stay synchronized.

**Modify: Core layout components**

Add a global realtime listener in `MainLayout.tsx` or `AuthContext.tsx` that listens for changes on `action_permissions`. When a change is detected, any component using `useActionAccess` will have its cached permissions invalidated and re-fetched. This is accomplished by:
- Adding a `permissionsVersion` counter in AuthContext that increments on realtime events.
- Having `useActionAccess` include this version in its dependency array, triggering a re-fetch.

This means that if an admin grants a team leader the "AI Generate" permission at 10:03am, the team leader's interface will reflect this within seconds without reloading.

---

## Part 2: Team Plan Creation in Team Plans Tab

### Current State
- The Team Plans tab already shows team members with their plan status.
- An "AI" (Wand) button exists per agent for AI plan generation.
- The "Publish to Team" button opens the `TeamPlanPublisher` dialog.

### What Will Be Added

**"Create Plan" per-agent action in `src/pages/Planner.tsx`**

Each team member row in the Team Plans tab will get a "Create Plan" button (alongside the existing AI button) that:
1. Opens the existing `TeamPlanPublisher` dialog pre-filtered to just that one agent.
2. OR opens a dedicated lightweight "Quick Plan" dialog with:
   - Task type selector (all 9 categories).
   - Multiple task entry (add/remove rows).
   - Scheduled time and duration for each.
   - A "Save and Publish" button that creates the `daily_game_plans` record and inserts `game_plan_tasks`.

**"AI Generate for Team" button in the Team Plans tab header**

A prominent button that opens the AI Planner Chat with the target set to the entire team (or selected members via checkboxes):
1. Add checkboxes to team member rows for multi-select.
2. "AI Generate for Selected" button that opens `AIPlannerChat`.
3. After AI generates tasks, iterate through selected members and create plans for each.

**Senior Agent + Coach scoping**

The existing code already correctly scopes senior agents to `get_small_team_members`. This will be maintained. Coaches will also use `get_small_team_members` to see their assigned small team.

### Technical Changes

**Modify: `src/pages/Planner.tsx`**

- Add a `selectedTeamMembers` state (Set of user IDs) for multi-selection.
- Add checkboxes to each team member row.
- Add "Select All" / "Deselect All" toggle.
- Add a "Create Plan" button per member that opens a new `QuickPlanDialog`.
- Add "AI Generate for Selected" button in the team plans header.
- The `handleTeamAIPlanGenerated` handler already supports creating plans for individual members -- it will be extended to support batch creation for multiple selected members.

**New Component: Quick Plan Creator (inline in Planner.tsx)**

A dialog for creating a manual plan for a specific team member:
- Header shows target agent name and CRM name.
- Task list with add/remove functionality.
- Each task row: title, type dropdown, time, duration.
- On submit: Creates `daily_game_plans` + `game_plan_tasks` for the target user.
- Automatically marks tasks with `source_type: 'published'`.

---

## Part 3: Plan Linking and Real-time Visibility

### Current State
- Realtime subscriptions on `game_plan_tasks` and `daily_game_plans` are already enabled (from the previous implementation).
- When a team leader publishes a plan, the tasks are inserted with `user_id` set to the target agent's ID.

### What Needs to Be Verified/Fixed

1. **`source_type` marking**: Ensure all plans created via Team Plans tab set `source_type: 'published'` on tasks, so agents can distinguish between self-created and TL-assigned tasks.

2. **Dashboard "Active Task" card**: Already subscribes to `game_plan_tasks` changes via realtime. Confirmed working -- published tasks will appear automatically.

3. **Homepage "Active Tasks" panel**: The `ActiveTaskCard` component in `src/components/home/ActiveTaskCard.tsx` fetches from `game_plan_tasks`. With the existing realtime subscription in `Dashboard.tsx`, this will auto-refresh.

4. **Notification integration**: The `publish-team-plan` edge function already sends notification entries. The `NotificationBell` component has its own realtime subscription. No changes needed.

### Data Flow After Team Leader Creates a Plan

```text
Team Leader creates plan in Team Plans tab
  |
  v
INSERT into daily_game_plans (user_id = agent)
INSERT into game_plan_tasks (user_id = agent, source_type = 'published')
  |
  v
Supabase Realtime broadcasts changes
  |
  +-- Agent's Planner.tsx receives event --> fetchTodaysPlan() auto-fires
  +-- Agent's Dashboard.tsx receives event --> fetchHomeData() auto-fires
  +-- Team Leader's Team Plans tab receives event --> fetchTeamPlans() auto-fires
  +-- Global permission listener --> no action needed for plan changes
```

---

## File Change Summary

| File | Change Type | Description |
|------|-------------|-------------|
| SQL Migration | Database | Add `action_permissions` to `supabase_realtime` publication |
| `src/components/admin/RolePermissionsSummary.tsx` | Major enhancement | Add grant/revoke/scope-edit UI with mutation handlers |
| `src/contexts/AuthContext.tsx` | Enhancement | Add `permissionsVersion` counter with realtime listener for `action_permissions` |
| `src/hooks/useActionAccess.ts` | Enhancement | Add `permissionsVersion` dependency to trigger re-fetch on permission changes |
| `src/pages/Planner.tsx` | Enhancement | Add multi-select team members, "Create Plan" per-agent, "AI Generate for Selected", Quick Plan dialog |
| `src/pages/AdminDashboard.tsx` | Minor | Add realtime subscription for permission changes |

### Existing RLS Policies Are Sufficient

- `action_permissions` already has: "Admins can manage action permissions" (ALL) and "All authenticated users can view permissions" (SELECT). No policy changes needed.
- `game_plan_tasks` and `daily_game_plans` already have proper RLS for hierarchy-based access. Plans created by team leaders with `user_id = target agent` will be visible to the agent via the "Users can view their own tasks" policy.




# Activate Team Leader Hierarchy Access Across the System

## Overview

This plan connects the team leader's logged-in account to the full hierarchy of features: viewing team members' actions, performance metrics, customer profiles, and ensuring every action taken by the team leader is logged and visible. Several pages currently restrict team leader access or do not properly scope data to their team.

## Current Issues Found

1. **Role Overview page blocked for team leaders**: The sidebar `tabPermissions` for `role-overview` only allows `admin`, `business_line_manager`, and `operation_manager`. Team leaders cannot access it at all, yet they need to see their team composition, member profiles, and small team structure.

2. **Customer Feedback page blocked for team leaders**: The sidebar restricts `customer-feedback` to management above TL level, plus `reporting_team`, `trainer`, and `quality`. Team leaders should see feedback for their team's agents.

3. **TeamPerformanceDashboard not scoped to team leader's team**: The `fetchTeamMetrics` and `fetchAgentPerformance` functions in `TeamPerformanceDashboard.tsx` query `agent_metrics` and `profiles` without filtering -- they show all data returned by RLS. While RLS on `agent_metrics` correctly limits results for team leaders, the `profiles` query fetches up to 20 profiles without team-based filtering, resulting in showing unrelated agents if RLS allows broader read access (the `profiles` RLS policies are more open for name lookups). The component should explicitly filter to team members.

4. **LeadershipDashboard not scoped to team leader's team**: `LeadershipDashboard.tsx` queries `coaching_tickets` and `call_audits` globally without filtering by the team leader's team. It counts all completed coaching tickets and all audits across the entire org.

5. **Audit logging gaps**: Only the Planner page uses `useAuditLog`. Key team leader actions on other pages (creating coaching tickets in Monitor, assigning tickets in Tickets page, viewing customer profiles, exporting reports) are not logged.

6. **Dashboard for team leaders lacks team overview**: The Dashboard (Home page) shows only the TL's own active task and personal interactions. Team leaders should also see a summary of team plan progress and pending coaching items.

## What Will Change

### For Team Leaders Specifically
- Access to the Role Overview page (scoped to their team only)
- Access to the Customer Feedback page (scoped to their team's agents)
- Team Performance Dashboard scoped to only show agents in their team
- Leadership Dashboard scoped to coaching tickets and audits for their team's agents only
- Comprehensive audit logging for all key actions (coaching creation, ticket management, customer profile views, report exports)
- Dashboard summary card showing team plan completion for the day

## Technical Plan

### 1. Grant Sidebar Access to Team Leaders

**File: `src/components/layout/AppSidebar.tsx`**

Update `tabPermissions`:
- `role-overview`: Add `team_leader` to the allowed roles array
- `customer-feedback`: Add `team_leader` to the allowed roles array

These are simple additions to the existing arrays at lines 97 and 94 respectively.

### 2. Scope Role Overview for Team Leaders

**File: `src/pages/RoleOverview.tsx`**

Currently, the page fetches all profiles and shows all business units and teams. For team leaders:
- Filter `fetchData()` to only show profiles within the TL's own team (matching `profile.team_id`)
- Hide the Business Unit creation UI (only admins/BLMs can manage BUs)
- Hide the "Move Agent" and "Move Team Leader" buttons (team leaders cannot reassign)
- Show the Team Profile and Small Team Manager tabs since TLs already have access via the component-level checks

The key change is wrapping the profiles query with a team filter when role is `team_leader`:
```
if (role === 'team_leader' && currentProfile?.team_id) {
  query = query.eq('team_id', currentProfile.team_id);
}
```

### 3. Scope TeamPerformanceDashboard to Team

**File: `src/components/dashboard/TeamPerformanceDashboard.tsx`**

In `fetchAgentPerformance()`:
- For team leaders: use the RPC `get_team_member_ids` to get team member IDs, then filter the profiles query to only those IDs
- The `agent_metrics` query already benefits from RLS scoping, but add explicit `.in('user_id', teamMemberIds)` for clarity and performance

In `fetchTeamMetrics()`:
- Same approach: restrict to team member IDs for the metrics aggregation

### 4. Scope LeadershipDashboard to Team

**File: `src/components/dashboard/LeadershipDashboard.tsx`**

In `fetchLeadershipMetrics()`:
- For team leaders: fetch team member IDs first, then filter coaching_tickets to those where `agent_id` is in the team member list
- Similarly filter `call_audits` to where `agent_id` is in the team member list
- This ensures the coaching attainment % and monitor attainment % reflect only the TL's own team

### 5. Add Audit Logging to Key Pages

Add `useAuditLog` and `logAction()` calls to the following pages:

**`src/pages/Monitor.tsx`**: Log when a coaching ticket is submitted (via `handleCoachingSubmit`)

**`src/pages/Tickets.tsx`**: Log when a ticket is created, when a ticket is assigned, and when a ticket is deleted

**`src/pages/MyCustomers.tsx`**: Log when a customer profile is opened (navigation to `/customer/:id`)

**`src/pages/CustomerFeedback.tsx`**: Log when sentiment analysis is triggered

**`src/pages/CoachingHub.tsx`**: Log when a coaching ticket is acknowledged/completed

**`src/pages/MetricsDashboard.tsx`**: Log when a data import or export is triggered

Each log call follows the existing pattern:
```
logAction('action_type', 'Human-readable detail', 'entity_type', 'entity_id', { metadata });
```

### 6. Add Team Summary Card to Dashboard

**File: `src/pages/Dashboard.tsx`**

For team leaders (and higher management):
- Add a "Team Plan Progress" summary card in the left column
- Fetch today's `game_plan_tasks` for all team members using the hierarchy function
- Display: total tasks, completed tasks, overdue tasks, completion percentage
- This gives the TL an at-a-glance view of their team's daily progress on the home page

### 7. Scope Customer Feedback Page for Team Leaders

**File: `src/pages/CustomerFeedback.tsx`**

For team leaders:
- The `customer_feedback` table's RLS already restricts to management level 2+, but team leaders (level 3) are included via `has_role_or_higher(auth.uid(), 2)`. Since team leaders are level 3 and `has_role_or_higher` checks if the user's level is <= the given threshold, TLs at level 3 are NOT included when threshold is 2.
- Check if the RLS policy needs updating: the "Management can view all feedback" policy uses `has_role_or_higher(auth.uid(), 2)` which only includes levels 0-2 (admin, BLM, OM). Team leaders at level 3 are excluded.
- Add a new RLS policy: "Team leaders can view team feedback" allowing team leaders to view feedback where `agent_id` is in their team member list.

**Database Migration (SQL):**
```text
CREATE POLICY "Team leaders can view team feedback"
ON public.customer_feedback FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) AND
  agent_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);
```

Similarly for `customer_sentiment_analysis`:
```text
CREATE POLICY "Team leaders can view team sentiment"
ON public.customer_sentiment_analysis FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) AND
  agent_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);
```

---

## File Change Summary

| File | Change Type | Description |
|------|-------------|-------------|
| SQL Migration | Database | Add RLS policies for team leader access to `customer_feedback` and `customer_sentiment_analysis` |
| `src/components/layout/AppSidebar.tsx` | Minor edit | Add `team_leader` to `role-overview` and `customer-feedback` sidebar permissions |
| `src/pages/RoleOverview.tsx` | Enhancement | Scope data fetching and hide management-only controls for team leaders |
| `src/components/dashboard/TeamPerformanceDashboard.tsx` | Enhancement | Filter metrics and profiles to team member IDs for team leaders |
| `src/components/dashboard/LeadershipDashboard.tsx` | Enhancement | Scope coaching and audit queries to team member IDs |
| `src/pages/Dashboard.tsx` | Enhancement | Add team plan progress summary card for management roles |
| `src/pages/CustomerFeedback.tsx` | No code changes needed (RLS handles visibility after migration) |
| `src/pages/Monitor.tsx` | Minor | Add audit logging for coaching ticket submission |
| `src/pages/Tickets.tsx` | Minor | Add audit logging for ticket create/assign/delete |
| `src/pages/MyCustomers.tsx` | Minor | Add audit logging for customer profile navigation |
| `src/pages/CoachingHub.tsx` | Minor | Add audit logging for ticket acknowledgment |
| `src/pages/MetricsDashboard.tsx` | Minor | Add audit logging for import/export actions |


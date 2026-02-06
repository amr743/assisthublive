

# Grant Senior Agents Full Level-4 Access on Credential Creation

## Problem

When admin credentials are created for a Senior Agent, the user gets the `senior_agent` role in the `user_roles` table, but the **action permissions** in the `action_permissions` table are incomplete. Currently, Senior Agents are missing 4 key permissions that Coaches (same hierarchy level 4) already have:

| Action | Coach Has? | Senior Agent Has? |
|--------|-----------|-------------------|
| `audit.create` (Create Audit) | Yes (small_team) | **No** |
| `audit.view` (View Audit) | Yes (small_team) | **No** |
| `coaching.create_ticket` (Create Coaching Ticket) | Yes (small_team) | **No** |
| `coaching.complete_ticket` (Complete Coaching Ticket) | Yes (small_team) | **No** |

Additionally, there is a structural gap: when the `create-user-credentials` edge function creates a new user, it only inserts a row into `user_roles` -- but it does **not** verify or seed any missing `action_permissions` entries. This means if new system actions are added later, they won't automatically apply to newly created users unless the permissions table is pre-populated for each role.

## What Already Works

The frontend tab visibility and RLS policies are already correctly configured for Senior Agents:

- **Sidebar access** (`AppSidebar.tsx`): Senior Agents can see Monitor, Metrics Dashboard, Coaching Hub, Audit History, and all agent-level tabs.
- **Metrics Dashboard** (`MetricsDashboard.tsx`): Already treats `senior_agent` the same as `coach` with "My Performance" + "My Small Team" tabs.
- **RLS policies**: Senior Agents can view small team metrics, calls, and customer data via `get_small_team_members()`.
- **Role hierarchy**: Senior Agent is Level 4, reporting to Team Leader, same as Coach.

The **only gap** is in the `action_permissions` table data.

## Solution

### Step 1: Insert Missing Action Permissions for Senior Agent Role

Add 4 missing permission rows to `action_permissions` via a database migration:

| Action Code | Action ID | Scope |
|------------|-----------|-------|
| `audit.create` | `5ad5f797-9816-4602-a0ac-cbac67850e83` | `small_team` |
| `audit.view` | `c5ea2c9a-bfe1-4058-8267-65ff89033c51` | `small_team` |
| `coaching.create_ticket` | `8e213620-4f58-479c-8fee-3ba2f25aa5e2` | `small_team` |
| `coaching.complete_ticket` | `11e13288-6043-4505-98b5-98ee73eb5818` | `small_team` |

This is a data INSERT into `action_permissions` -- no schema changes needed.

### Step 2: Add Permission Auto-Seeding to the Edge Function

Update `create-user-credentials/index.ts` to **verify and seed** action permissions for the newly created user's role after inserting into `user_roles`. This ensures that:
- Every new user immediately gets all the action permissions their role is entitled to.
- If new actions are added to the system later, the edge function will pick them up automatically.

The logic will:
1. After inserting the role in `user_roles`, query `action_permissions` for all permissions matching that role.
2. If the role already has permissions seeded (which it will, since they're per-role not per-user), no additional work is needed -- the system already queries by role, not user ID.

**Important realization**: The `action_permissions` table stores permissions **per role**, not per user. So the 4 missing entries just need to be inserted once for the `senior_agent` role, and ALL senior agents (existing and future) will immediately gain those permissions. No changes to the edge function are actually needed for this.

### Step 3: Add `metrics.view_team` Permission for Senior Agent

Looking more closely at what Coaches and Senior Agents should both have access to, `metrics.view_team` (for viewing team-level metrics in the Small Team view) should also be granted to Senior Agents with `small_team` scope. This ensures the SmallTeamView component works correctly when checking action permissions.

## Files to Modify

| File | Change |
|------|--------|
| Database migration | INSERT 5 action_permissions rows for `senior_agent` role |

## No Frontend Changes Needed

The frontend already handles Senior Agents correctly:
- `AppSidebar.tsx` tab permissions already include `senior_agent` for Monitor, Coaching Hub, Audit History, and Metrics Dashboard.
- `MetricsDashboard.tsx` already groups `senior_agent` with `coach` for the small team view.
- `useActionAccess` hook queries permissions by role from the database, so new permissions are picked up automatically.

## End Result

After this migration:
- When an Admin creates Senior Agent credentials, the new user logs in and immediately has full Level-4 access.
- Senior Agents can create/view audits for their small team members.
- Senior Agents can create/complete coaching tickets for their small team.
- Senior Agents can view team metrics for their small team.
- All existing Senior Agent accounts also gain these permissions immediately (since permissions are role-based, not user-based).


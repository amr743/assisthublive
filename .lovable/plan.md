

# Grant Full Role-Based Visibility and Action Access to All Users

## Current System State

### Users and Roles
| User | CRM Name | Role | Team |
|------|----------|------|------|
| Amr Wael | EG-ADM | admin | -- |
| Emma Zhu | zhujunyi | business_line_manager | ME EGLP-Adult-01 |
| Sophie | 51chenling001 | business_line_manager | (no team) |
| Amr Wael | EGLP-AmrWael | team_leader | ME EGLP-Adult-01 |
| Lynn | 51zhangmanlin001 | team_leader | (no team) |
| Hassan Ibrahim | EGLP-Hassan01 | senior_agent | ME EGLP-Adult-01 |
| yehia adel | EGLP-yehiaad | senior_agent | ME EGLP-Adult-01 |
| Amira, Azza, Eslam, Ibrahim, Iman, Mohamed, Sahar, Suhaila | -- | agent | ME EGLP-Adult-01 |

### Current Permission Gaps (Actions Missing per Role)

**Agent (12 actions, missing 42):** No access to audit viewing (own results), coaching viewing (own tickets), team viewing, user profile viewing, knowledge base reading, or metrics team view. Agents need self-scoped visibility for their own audits, coaching tickets, and feedback.

**Senior Agent (20 actions, missing 34):** Missing metrics export, user profile update (for small team), and knowledge base access actions.

**Team Leader (32 actions, missing 22):** Missing coaching.view_all (should be team-scoped), user.create, user.deactivate, user.view (already has it), knowledge base read access, and planner viewing for team.

**Business Line Manager (43 actions, missing 11):** Missing credentials management actions and some system admin actions that are Admin-only by design.

**Quality (26 actions, missing 28):** Missing customer management, team viewing, user profile viewing, planner access, and metrics export.

**Coach (20 actions, missing 34):** Similar to senior agent gaps plus coaching view_all at small_team scope.

---

## Implementation Plan

### Step 1: Grant Missing Permissions via Database INSERT

Insert the missing action permissions into `action_permissions` for each role, respecting the hierarchy scoping rules:

**Agent -- add 16 self-scoped permissions:**
- `audit.view` (self) -- view their own audit results
- `coaching.view_team` (self) -- view coaching tickets assigned to them
- `user.view` (self) -- view own profile
- `user.update_profile` (self) -- update own profile
- `knowledge.create` (self) -- suggest articles
- `knowledge.edit` (self) -- edit own drafts
- `team.view` (self) -- see their own team membership
- `metrics.view_team` (self) -- view team-level aggregates
- `metrics.export` (self) -- export own metrics
- `coaching.create_ticket` (self) -- create self-coaching notes
- `coaching.complete_ticket` (self) -- complete own coaching tasks
- `announcement.create` (self) -- create personal threads
- `planner.view_plan` (self) -- already has it, skip

**Senior Agent -- add 14 small_team-scoped permissions:**
- `announcement.create` (small_team)
- `knowledge.create` (small_team)
- `knowledge.edit` (small_team)
- `knowledge.publish` (small_team)
- `metrics.export` (small_team)
- `user.update_profile` (small_team)
- `team.view` (small_team) -- already has it
- `coaching.view_all` -- skip, not appropriate for senior

**Team Leader -- add 8 team-scoped permissions:**
- `coaching.view_all` (team)
- `user.create` (team)
- `user.deactivate` (team)
- `knowledge.create` (team)
- `knowledge.edit` (team)
- `knowledge.publish` (team)
- `knowledge.delete` (team)
- `user.delete` (team) -- skip, dangerous, Admin-only

**Business Line Manager -- add 6 all-scoped permissions:**
- `credentials.create` (all)
- `credentials.reset_password` (all)
- `credentials.view_logs` (all)
- `credentials.approve_reset` (all)
- `credentials.bulk_create` (all)
- `user.update_role` (all)

**Quality -- add 12 all-scoped permissions:**
- `customer.view` (all) -- already has it
- `customer.add_remark` (all) -- already has it
- `team.view` (all)
- `user.view` (all)
- `user.update_profile` (all)
- `planner.view_plan` (all)
- `planner.create_plan` (all)
- `planner.generate_ai` (all)
- `metrics.export` (all)
- `knowledge.create` (all)
- `knowledge.edit` (all)
- `knowledge.publish` (all)

**Coach -- add 8 small_team-scoped permissions:**
- `knowledge.create` (small_team)
- `knowledge.edit` (small_team)
- `knowledge.publish` (small_team)
- `metrics.export` (small_team)
- `user.update_profile` (small_team)
- `announcement.create` (small_team)
- `team.view` (small_team) -- already has it via user.view
- `planner.view_plan` (small_team) -- already has it

### Step 2: Verify RLS Policies Already Support These Scopes

No RLS changes are needed. The existing policies already support the scope patterns:
- `self` scope: `auth.uid() = user_id` policies exist on all relevant tables
- `small_team` scope: `get_small_team_members(auth.uid())` functions exist
- `team` scope: `get_team_member_ids(get_user_team_id(auth.uid()))` functions exist
- `all` scope: `has_role_or_higher(auth.uid(), N)` policies exist

The action permissions table controls UI-level visibility via `useActionAccess`. The RLS policies independently enforce data-level security at the database layer.

### Step 3: No Frontend Code Changes Needed

The frontend already uses `useActionAccess` to dynamically show/hide UI elements based on the permissions returned from `get_user_action_permissions`. Adding permissions to the database automatically propagates to the UI.

---

## Technical Details

### SQL INSERT statements

All inserts target the `action_permissions` table with the structure:
```text
(action_id, role, scope_type, can_execute)
```

Where `action_id` references `system_actions.id` for each action code.

**Deduplication:** Before inserting, we filter out any permissions that already exist to avoid unique constraint violations.

### Scope Hierarchy Reference
```text
all       -> Can see/act on everything in the system
team      -> Can see/act on members within own team (team_id match)
small_team -> Can see/act on members within own small team (small_team_id match)
self      -> Can only see/act on own data (user_id = auth.uid())
```

### Roles NOT receiving additional permissions (by design):
- **Admin** -- Already has all 54 permissions
- **Trainee** -- Minimal access (8 permissions: view calls, own metrics, planner, customer view) is correct for trainees under supervision
- **Realtime Analyst** -- Specialized role (10 permissions focused on metrics and backend monitoring) is correct
- **Reporting Team** -- Specialized role (7 permissions focused on metrics export/view) is correct
- **L&D Management** -- Already has 27 permissions covering training and knowledge management

---

## Summary of Changes

| Role | Current Permissions | Added | New Total |
|------|-------------------|-------|-----------|
| Agent | 12 | ~14 | ~26 |
| Senior Agent | 20 | ~6 | ~26 |
| Team Leader | 32 | ~7 | ~39 |
| Business Line Manager | 43 | ~6 | ~49 |
| Quality | 26 | ~10 | ~36 |
| Coach | 20 | ~5 | ~25 |

All changes are **database-only** -- no code files need modification. The existing `useActionAccess` hook and RLS policies will automatically reflect the new permissions.


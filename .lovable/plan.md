

# Complete Action Permissions for All Roles

## Problem

After auditing the entire `action_permissions` table against the sidebar access rules and role hierarchy, I found significant gaps across most roles. When credentials are created for these roles, the new user will log in but be blocked from actions their role should allow because the corresponding `action_permissions` entries are missing.

## Current State vs Expected

| Role | Level | Current Permissions | Missing | After Fix |
|------|-------|-------------------|---------|-----------|
| Admin (L0) | 0 | 54 | 0 | 54 -- Complete |
| Business Line Manager (L1) | 1 | 43 | 0 | 43 -- Complete |
| Operation Manager (L2) | 2 | 19 | 10 | 29 |
| Team Leader (L3) | 3 | 25 | 1 | 26 |
| Quality (L3) | 3 | 12 | 14 | 26 |
| L&D Management (L3) | 3 | 8 | 19 | 27 |
| Realtime Analyst (L3) | 3 | 5 | 5 | 10 |
| Reporting Team (L3) | 3 | 4 | 3 | 7 |
| Trainer (L4) | 4 | 18 | 7 | 25 |
| Coach (L4) | 4 | 15 | 5 | 20 |
| Senior Agent (L4) | 4 | 16 | 4 | 20 |
| Agent (L5) | 5 | 10 | 2 | 12 |
| Trainee (L5) | 5 | 6 | 2 | 8 |

**Total: 72 missing permission rows to insert.**

## Missing Permissions by Role

### Operation Manager (Level 2, scope: business_unit) -- 10 missing

| Action | Why Needed |
|--------|-----------|
| call.start | Has sidebar access to Start Live Call |
| call.end | Has sidebar access to Start Live Call |
| call.transcribe | Has sidebar access to Monitor |
| coaching.complete_ticket | Manages teams, should complete coaching |
| customer.add_remark | Has sidebar access to Customer Feedback |
| customer.create | Manages operations |
| customer.update | Manages operations |
| metrics.view_own | All users should see own metrics |
| metrics.view_team | Manages multiple teams |
| announcement.edit | Management role, can edit announcements |

### Team Leader (Level 3, scope: team) -- 1 missing

| Action | Why Needed |
|--------|-----------|
| metrics.view_own | All users should see own performance |

### Quality (Level 3, scope: all) -- 14 missing

| Action | Why Needed |
|--------|-----------|
| call.start | Has sidebar access to Start Live Call |
| call.end | Has sidebar access to Start Live Call |
| coaching.complete_ticket | Quality oversees coaching process |
| coaching.view_team | Quality monitors team coaching |
| customer.view | Has sidebar access to Customer Feedback |
| customer.add_remark | Quality adds remarks during audits |
| metrics.view_own | All users should see own metrics |
| metrics.view_team | Quality monitors team performance |
| metrics.export | Quality exports reports |
| planner.create_plan | Has sidebar access to Planner |
| planner.generate_ai | Has sidebar access to Planner |
| planner.view_plan | Has sidebar access to Planner |
| knowledge.delete | Quality manages knowledge content |
| announcement.create | Quality posts announcements |

### L&D Management (Level 3, scope: all) -- 19 missing

| Action | Why Needed |
|--------|-----------|
| call.start | Has sidebar access to Start Live Call |
| call.end | Has sidebar access to Start Live Call |
| call.view | Has sidebar access to Monitor |
| call.transcribe | Has sidebar access to Monitor |
| audit.create | Has sidebar access to Audit History |
| audit.view | Has sidebar access to Audit History |
| audit.submit | Has sidebar access to Audit History |
| coaching.create_ticket | Has sidebar access to Coaching Hub |
| coaching.complete_ticket | Has sidebar access to Coaching Hub |
| coaching.view_team | Manages training teams |
| customer.view | Needs to view student data |
| metrics.view_own | All users should see own metrics |
| metrics.view_team | Manages training metrics |
| metrics.view_all | L&D sees org-wide training metrics |
| metrics.export | Exports training reports |
| planner.create_plan | Has sidebar access to Planner |
| planner.generate_ai | Has sidebar access to Planner |
| planner.view_plan | Has sidebar access to Planner |
| announcement.delete | Management can remove announcements |

### Trainer (Level 4, scope: small_team) -- 7 missing

| Action | Why Needed |
|--------|-----------|
| planner.create_plan | Has sidebar access to Planner |
| planner.generate_ai | Has sidebar access to Planner |
| metrics.view_team | Needs to see trainees' metrics |
| coaching.view_team | Needs to see trainees' coaching |
| knowledge.publish | Creates and publishes training content |
| audit.submit | Can create audits, should submit them |

### Coach (Level 4, scope: small_team) -- 5 missing

| Action | Why Needed |
|--------|-----------|
| metrics.view_team | Needs to see small team metrics |
| planner.create_plan | Has sidebar access to Planner |
| planner.generate_ai | Has sidebar access to Planner |
| coaching.view_team | Needs to see small team coaching |
| audit.submit | Can create audits, should submit them |

### Senior Agent (Level 4, scope: small_team) -- 4 missing

| Action | Why Needed |
|--------|-----------|
| planner.create_plan | Has sidebar access to Planner |
| planner.generate_ai | Has sidebar access to Planner |
| coaching.view_team | Needs to see small team coaching |
| audit.submit | Can create audits, should submit them |

### Agent (Level 5, scope: self) -- 2 missing

| Action | Why Needed |
|--------|-----------|
| planner.create_plan | Has sidebar access to Planner / My Daily Workflow |
| planner.generate_ai | Can use AI to generate plans |

### Trainee (Level 5, scope: self) -- 2 missing

| Action | Why Needed |
|--------|-----------|
| planner.create_plan | Has sidebar access to Planner / My Daily Workflow |
| planner.generate_ai | Can use AI to generate plans |

### Realtime Analyst (Level 3, scope: all) -- 5 missing

| Action | Why Needed |
|--------|-----------|
| metrics.view_own | All users should see own metrics |
| metrics.view_team | RTA monitors team-level data |
| planner.create_plan | Has sidebar access to Planner |
| planner.generate_ai | Has sidebar access to Planner |
| planner.view_plan | Has sidebar access to Planner |

### Reporting Team (Level 3, scope: all) -- 3 missing

| Action | Why Needed |
|--------|-----------|
| metrics.view_own | All users should see own metrics |
| planner.create_plan | Has sidebar access to Planner |
| planner.generate_ai | Has sidebar access to Planner |

## Solution

### Single Database Data Insert

One SQL INSERT with all 72 missing permission rows. Uses `ON CONFLICT DO NOTHING` to safely skip any that might already exist. No schema changes needed -- this is purely data.

### No Frontend or Edge Function Changes

The permission system is role-based, not user-based. The `useActionAccess` hook and `can_perform_action` RPC both look up permissions by querying `action_permissions` WHERE role = user's role. So:
- All **existing** users of each role immediately gain the new permissions
- All **future** users created via credentials get them automatically
- No code changes are required anywhere

## Technical Details

The SQL will insert 72 rows into `action_permissions` with the following structure per row:
- `role`: The app_role enum value
- `action_id`: UUID from system_actions table
- `scope_type`: Matches the role's hierarchy level (all, business_unit, team, small_team, self)
- `can_execute`: true

The scope assignments follow the established hierarchy pattern:
- Admin/BLM/Quality/L&D/RTA/Reporting: `all`
- Operation Manager: `business_unit`
- Team Leader: `team`
- Coach/Senior Agent/Trainer: `small_team`
- Agent/Trainee: `self`


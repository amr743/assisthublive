

## Admin Shift Schedule Management + Small Team Access Fix

### Part 1: Admin Schedule Tab in Admin Dashboard

**What it does:** Adds a new "Schedule" tab to the Admin Dashboard where admins can create and publish shift schedules (with AUX types and times) for team members.

**New file: `src/components/admin/ShiftScheduleManager.tsx`**
- A component rendered under the new "Schedule" tab in Admin Dashboard
- Features:
  - Select a team to schedule
  - Select a date (or date range for bulk scheduling)
  - For each team member, set shift start time, shift end time
  - Define required AUX slots within the shift (e.g., Break at 10:00, Lunch at 12:00) -- stored as a JSONB column on `shift_schedules`
  - "Publish to Team" button that bulk-upserts `shift_schedules` rows for each selected user
  - View existing published schedules by date/team
- Uses the existing `shift_schedules` table (already has RLS for TL+ insert/update)

**Database migration:**
- Add `aux_schedule JSONB DEFAULT '[]'` column to `shift_schedules` table to store the planned AUX slots (e.g., `[{type: "break_15", start: "10:00", end: "10:15"}, {type: "lunch_60", start: "12:00", end: "13:00"}]`)
- This allows admins to define when each AUX should happen during the shift

**Modified file: `src/pages/AdminDashboard.tsx`**
- Add a new "Schedule" tab trigger and content section
- Import and render `ShiftScheduleManager` under the tab

### Part 2: Open Small Team Access to Admin and Team Leader

**Current issue:** The Small Teams tab in Role Overview is shown to admins and TLs, but the tab rendering condition at line 661 only shows it for `admin` and `team_leader`, while the broader condition at line 479 includes more roles. The `SmallTeamManager` component itself gates actions via `useActionAccess` (TEAM_CREATE, TEAM_ADD_MEMBER, TEAM_REMOVE_MEMBER), which should already be configured for admin and TL.

**What needs to change:**
- The SmallTeamManager component currently relies on `useActionAccess` which checks the `action_permissions` table. If Admin and TL already have these permissions configured, the buttons will show. If not, the action permissions need to be inserted.
- Ensure the `SmallTeamManager` is always accessible (not gated by the collapsible condition at line 661 which already allows admin + TL)

**Modified file: `src/components/role-overview/SmallTeamManager.tsx`**
- Add a role-based fallback: if the user is `admin` or `team_leader`, always show the create/add/remove buttons regardless of `useActionAccess` results (in case action_permissions rows are missing)
- For TLs, auto-select their own team as the big team instead of requiring manual selection

### Technical Details

**Database Migration:**
```text
ALTER TABLE shift_schedules ADD COLUMN aux_schedule JSONB DEFAULT '[]';
```

**Files Modified:**
- `src/pages/AdminDashboard.tsx` -- Add "Schedule" tab
- `src/components/role-overview/SmallTeamManager.tsx` -- Ensure admin/TL always have management access

**New Files:**
- `src/components/admin/ShiftScheduleManager.tsx` -- Schedule creation/publishing UI

**No edge function changes needed.**


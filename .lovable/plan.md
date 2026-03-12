

# Plan: Grant Full Team View to Access-Granted Users

## Problem
The `isManager` flag is hardcoded to role-based checks. Users granted edit access via "Edit Access Management" only get `canEdit=true` but never see:
- The "Team Entries" tab (all team numbers)
- The Export button
- The ability to act on all entries

They're stuck seeing only "My Entries."

## Solution
Introduce a `hasGrantedAccess` state that, when true, gives the user the same UI experience as a manager — team entries tab, export, edit on all rows — without showing the Access Management panel (that stays TL+ only).

### Changes to `src/components/dashboard/ReferralFollowUpBank.tsx`

1. **Add `hasGrantedAccess` state** — set during `checkEditAccess` when user has a matching row in `referral_followup_access`

2. **Derive `hasTeamView`** = `isManager || hasGrantedAccess` — controls whether team tab, export, and full entry editing are shown

3. **Update `useEffect`** — when `hasGrantedAccess` is true, also call `fetchTeamEntries()` and `fetchAccessGrants()` (read-only for granted users)

4. **Update `fetchTeamEntries`** — for granted users who may not have `profile.team_id`, look up the granting TL's team via `referral_followup_access.granted_by` → `profiles.team_id`, then fetch all team member entries

5. **Update rendering conditions**:
   - Team/My tabs: show when `hasTeamView` (not just `isManager`)
   - Export button: show when `hasTeamView`
   - Edit button on entries: show when `hasTeamView || entry.submitted_by === user.id`
   - Access Management card: stays `isManager` only (TL+ privilege)

### Files Modified
- `src/components/dashboard/ReferralFollowUpBank.tsx`


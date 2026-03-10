

# Plan: Coaching Ticket Closure Flow with History & Realtime

## Problem
Currently all tickets (active and closed) appear in the same list. When an agent submits a closing remark, the status updates but the ticket stays in the same view. There's no "Coaching History" section, and no realtime sync — the team leader must refresh to see the change.

## Changes

### 1. `src/pages/CoachingHub.tsx`
- **Split tickets** into active (`pending`, `scheduled`) and history (`coached`, `completed`, `closed`)
- Add a **"Coaching History"** sub-tab within each coaching tab showing closed/coached tickets as read-only
- Add **Supabase realtime subscription** to `coaching_tickets` table — on any INSERT/UPDATE, re-fetch tickets so both agent and team leader see changes instantly
- Update KPI cards to reflect the split (pending = active only, completed = history only)

### 2. Database migration
- Add `coaching_tickets` to `supabase_realtime` publication

### Result
When an agent enters a closing remark and submits:
1. Status changes from `pending` → `coached`
2. Ticket immediately moves from the active list to Coaching History
3. Team leader's view updates in realtime without refresh
4. The closing remark is visible in the history entry


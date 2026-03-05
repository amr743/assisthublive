

## Root Cause Analysis: Notification Sound Alerts Not Working

### Issues Found

**Issue 1: Missing Database Triggers (Critical)**
The previous migration that was supposed to create `notify_ticket_event` and `notify_task_time` triggers **was never applied**. Querying `pg_trigger` confirms:
- `tickets` table: only has `update_tickets_updated_at` -- NO notification trigger
- `game_plan_tasks` table: NO triggers at all
- `leads_database` table: only has `trg_sync_lead_to_customer` -- NO notification trigger

Only `chat_messages` has the `on_chat_message_notify` trigger. This means **ticket assignments, task status changes, and lead reallocations never generate notification rows**, so the bell has nothing to ring for.

**Issue 2: `sound_alerts` defaults to `false` for new settings rows**
The `user_settings` table defaults `sound_alerts` to `false` when no row exists yet. The NotificationBell loads it with `setSoundEnabled(data.sound_alerts ?? false)` -- so for users without a settings row, sound is always off. However, the logged-in user **does** have `sound_alerts: true` per network response, so this isn't the main blocker for them.

**Issue 3: AudioContext requires user gesture**
The `AudioContext` is created lazily inside `playAlertSound()`, which is called from a Realtime callback (no user gesture). Browsers suspend `AudioContext` created without a user gesture. The current `try/catch` silently swallows the error, so the sound fails without any indication.

**Issue 4: Lead reallocation logic not in `sync_lead_to_customer`**
The current `sync_lead_to_customer` function always overwrites `created_by` to the matched user but never checks if the CRM name changed from a previous owner, and never inserts `lead_reallocated` notifications.

---

### Plan

#### 1. Database Migration: Create Missing Notification Triggers

Create three trigger functions and attach them:

**a) `notify_ticket_event()`** on `tickets` table (AFTER INSERT OR UPDATE):
- On INSERT: insert notification for `submitted_by` ("Ticket Created") 
- On INSERT with `assigned_to` set: also notify assignee ("Ticket Assigned")
- On UPDATE where `assigned_to` changed: notify new assignee ("Ticket Assigned to You")
- On UPDATE where `status` changed: notify `submitted_by` ("Ticket Status Updated")

**b) `notify_task_time()`** on `game_plan_tasks` table (AFTER UPDATE):
- When `status` changes to `in_progress`: notify `user_id` ("Task Started: {title}")
- When `status` changes to `completed`: notify `user_id` ("Task Completed: {title}")

**c) Update `sync_lead_to_customer()`** to detect CRM name changes:
- Before updating `created_by`, check if old `created_by` differs from new matched user
- If different, insert two `lead_reallocated` notifications (old user + new user)

#### 2. Fix AudioContext User Gesture Requirement

**File: `NotificationBell.tsx`**

- Resume suspended AudioContext before playing: add `if (ctx.state === 'suspended') await ctx.resume();`
- Add a one-time user gesture unlock: on first click of the bell button, create/resume the AudioContext so subsequent realtime sounds work
- Add `console.warn` instead of silent catch so issues are debuggable

#### 3. Add Notification Preferences Panel

**File: `SystemSettings.tsx`** (Notifications tab)

Add per-type toggle switches below the existing sound/email/push toggles:
- Chat Messages (type: `chat_message`)
- Ticket Updates (types: `ticket_assigned`, `ticket_update`, `ticket_submitted`)
- Task Alerts (types: `task_start`, `task_due`)
- Lead Imports & Reallocations (types: `lead_imported`, `lead_reallocated`)

**Database: Add columns to `user_settings`**
```sql
ALTER TABLE user_settings 
  ADD COLUMN IF NOT EXISTS notify_chat boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_tickets boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_tasks boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_leads boolean DEFAULT true;
```

**File: `NotificationBell.tsx`**

- Load these preference columns alongside `sound_alerts`
- Filter incoming realtime notifications: if a notification type is disabled, skip adding it to the visible list and skip playing sound
- Still store the notification in DB (per user's preference for "filter in UI only")

#### 4. Update `useUserSettings` Hook

Add the four new fields (`notify_chat`, `notify_tickets`, `notify_tasks`, `notify_leads`) to the settings interface and load/save logic.

---

### Summary of Changes

| Change | Location |
|--------|----------|
| Create `notify_ticket_event` trigger function + trigger | DB migration |
| Create `notify_task_time` trigger function + trigger | DB migration |
| Update `sync_lead_to_customer` with reallocation notifications | DB migration |
| Add `notify_chat/tickets/tasks/leads` columns | DB migration |
| Fix AudioContext suspension + user gesture unlock | `NotificationBell.tsx` |
| Add per-type notification preference toggles | `SystemSettings.tsx` |
| Add new settings fields | `useUserSettings.ts` |


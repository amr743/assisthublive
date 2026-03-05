

## Plan: Notification Sound Bell + Lead Reallocation System

This plan covers two connected features: (1) firing notifications with sound for five event types, and (2) automatic customer profile reallocation when the CRM name changes for a student ID during lead import.

---

### Part 1: Database Triggers for Missing Notification Events

Currently only **chat messages** have a DB trigger (`notify_chat_message`) that inserts into `notifications`. We need three more DB triggers:

**Migration SQL:**

1. **`notify_ticket_event`** -- trigger on `tickets` table:
   - On INSERT: notify `submitted_by` with "Ticket Created" confirmation, and if `assigned_to` is set, notify assignee with "Ticket Assigned to You"
   - On UPDATE where `assigned_to` changed: notify new assignee with "Ticket Assigned to You" (type `ticket_assigned`)
   - On UPDATE where `status` changed: notify `submitted_by` with "Ticket Status Updated" (type `ticket_update`)

2. **`notify_task_time`** -- trigger on `game_plan_tasks` table:
   - On UPDATE where `status` changes to `in_progress`: notify the task's user with "Task Started: {title}" (type `task_start`)
   - On UPDATE where `status` changes to `completed`: notify the task's user with "Task Completed: {title}" (type `task_due`)

3. **`notify_lead_import`** -- trigger on `leads_database` table:
   - On INSERT: notify the matched user (via CRM name lookup in `profiles`) with "New Lead Assigned: {student_name}" (type `lead_imported`)

4. **`notify_lead_reallocation`** -- handled as part of the reallocation logic (see Part 2)

---

### Part 2: Lead Reallocation on CRM Name Change

When the admin imports a new Excel file and a `student_id` already exists but the `cm_name` has changed, the system must:
1. Detect the CRM name change
2. Look up the new user by CRM name
3. Update `customers.created_by` to the new user
4. Notify both old and new users

**Implementation: Modify `sync_lead_to_customer()` DB function**

Update the existing trigger function to detect when the `cm_name` for an existing `student_id` differs from the previous value. When it does:
- Find the old owner via the existing `customers.created_by`
- Find the new owner via `profiles.crm_name` matching the new `cm_name`
- Update `customers.created_by` to the new owner
- Insert two notifications:
  - Old user: "Student {name} reallocated to {new_user}" (type `lead_reallocated`)
  - New user: "New student {name} assigned to you" (type `lead_reallocated`)

This is done entirely in the DB trigger, so the reallocation happens automatically during upsert.

---

### Part 3: Update NotificationBell UI

**File: `src/components/layout/NotificationBell.tsx`**

- Add new type icons:
  - `lead_imported`: '📥'
  - `lead_reallocated`: '🔄'
  - `ticket_update`: '🎫'
  - `task_start`: '▶️'
  - `ticket_submitted`: '📨'

- Fix the `playAlertSound` dependency: currently `soundEnabled` is referenced but not in the realtime callback's closure properly. Ensure the sound plays correctly on every new notification.

---

### Part 4: Frontend Notification Inserts (for non-trigger events)

The LeadsImporter already runs client-side. After a successful import, insert a batch notification for each unique CRM name user:
- **File: `src/components/sharepoint/LeadsImporter.tsx`** -- after Phase 1 import completes, group imported leads by `cm_name`, look up the user_id from `profiles`, and insert one notification per user: "X new leads imported for you" (type `lead_imported`).

---

### Summary of Changes

| Change | Location |
|--------|----------|
| Add `notify_ticket_event` trigger | DB migration |
| Add `notify_task_time` trigger | DB migration |
| Update `sync_lead_to_customer()` for reallocation + notifications | DB migration |
| Add new notification type icons | `NotificationBell.tsx` |
| Insert per-user lead import notifications | `LeadsImporter.tsx` |




# Plan: IUR Slots Bulk Import + Booking-to-Plan Auto-Generation

## Overview

Three connected features:
1. **Admin bulk import of IUR slots** from the Excel report (useraccount → CRM name, name → unit, start_time → slot date/time)
2. **Customer ID visibility** in IUR page slots when booked, and in planner task details
3. **Auto-generate IUR tasks** in daily game plans based on booked slots (no AI prompt needed)

## Data Flow

```text
Excel Upload → match useraccount to profiles.crm_name → parse unit from "name" column
→ parse date+time from start_time(ymdhms) → insert into iur_slots for each matched user

Customer books via IUR Booking Dialog → iur_bookings row created
→ IUR page shows customer name/ID on the slot
→ Game plan generator queries iur_bookings for plan_date → auto-creates IUR tasks with student details
```

## Changes

### 1. New Component: `src/components/sharepoint/IURSlotsImporter.tsx`

An admin-only importer component (similar pattern to existing IURImporter) that:
- Parses the uploaded Excel file
- Extracts columns: `useraccount` (CRM name), `name` (e.g. "Level 1 Unit 2" → extract unit number), `start_time(ymdhms)` (e.g. "20260308 23:00:00" → date "2026-03-08", time "23:00")
- Handles rows where `useraccount` or `name` is empty by carrying forward the last non-empty value (the Excel has merged cells)
- Matches `useraccount` to `profiles.crm_name` to get `user_id`
- Shows preview table with match status
- Bulk inserts into `iur_slots` (slot_date, slot_time, unit_number, user_id)

### 2. Add "IUR Slots" tab in SharePoint Import section (`SharePointDatabase.tsx`)

Add a new tab trigger "IUR Slots" next to existing Leads/IUR/Referral tabs, rendering `<IURSlotsImporter />`.

### 3. Update IUR Page to show booked customer info (`IntensiveUnitReview.tsx`)

Currently bookings are fetched with `eq('booked_by', user.id)`. The customer info (name, student_id) is already joined. Ensure the slot card displays the customer name and student ID prominently when a booking exists.

### 4. Update Game Plan Generator (`generate-game-plan/index.ts`)

Add a new step (after follow-ups, before coaching) in `buildGamePlanTasks`:
- Query `iur_bookings` joined with `iur_slots` and `customers` where `booked_by = userId` and `slot_date = planDate`
- For each booked slot, auto-create a task with `task_type: 'follow_up'` (or a dedicated type), title "IUR Class: Unit X", scheduled_time from slot, and action_items containing the student details
- These tasks are auto-generated without needing AI prompt input

### 5. Update Publish Team Plan (`publish-team-plan/index.ts`)

Mirror the same IUR booking task logic from step 4 so published plans also include IUR tasks.

## Files Modified

- **New**: `src/components/sharepoint/IURSlotsImporter.tsx` — bulk Excel importer for IUR slots
- `src/pages/SharePointDatabase.tsx` — add IUR Slots import tab
- `src/pages/IntensiveUnitReview.tsx` — display customer ID/name on booked slots more prominently
- `supabase/functions/generate-game-plan/index.ts` — auto-generate IUR tasks from bookings
- `supabase/functions/publish-team-plan/index.ts` — same IUR task auto-generation for published plans


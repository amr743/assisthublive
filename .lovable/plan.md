

# Plan: Coaching Ticket Close Flow with "Coached" Status

## Problem

1. When an agent closes a coaching ticket, the closing remark is not persisted to the database — `handleSubmitAndClose` updates status but doesn't save the remark text.
2. The ticket doesn't appear under "closed" for both agent and team leader — tickets with status `closed` are not shown because `statusColors` only maps `pending`, `scheduled`, `completed`.
3. Team leaders cannot see the closing remark or the customer ID from the monitor audit.
4. No "coached" status exists in the enum.

## Changes

### 1. Database Migration

- Add `coached` value to the `coaching_status` enum
- Add `closing_remark` text column to `coaching_tickets` table (to persist the agent's remark)

### 2. `src/pages/CoachingHub.tsx`

**Save closing remark on close:**
- Update `handleSubmitAndClose` to persist `closingRemarks[ticketId]` into the new `closing_remark` column and set status to `'closed'`

**Show closed/coached tickets for both agent and team leader:**
- Add `statusColors` entries for `closed` and `coached`
- In `renderTicketList`, show the closing remark when present (read-only for team leaders)
- Show customer ID from the linked `call_audits` record (already fetched via `auditArtifacts`)
- Fetch `student_id` and `customer_id` alongside existing audit artifact fields

**Agent "Mark as Coached" flow:**
- For the agent's own pending tickets, show "Complete & Close" button that sets status to `'coached'`
- This replaces the current `handleMarkAsReviewed` which sets `completed`

**Team leader view:**
- Display the closing remark (read-only) and customer ID on expanded coached/closed tickets
- Team leader can view but the close action remains on agent side

### 3. Files Modified

- **Database migration** — add `coached` to `coaching_status` enum, add `closing_remark` column
- `src/pages/CoachingHub.tsx` — persist remark, show customer info, handle coached status, display remark to TL


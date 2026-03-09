

# Plan: Show Audio & Screenshot in Coaching Hub + Fix Audit Detail Audio Bucket

## Problem

1. **Audio bucket mismatch in AuditDetailDialog**: Audio files are uploaded to `audit-uploads` bucket, but the dialog fetches signed URLs from `call-recordings`. Audio never loads.
2. **CoachingHub lacks audit artifacts**: Tickets show coaching points/action items but no audio player, no remark screenshot, and no way to add a closing remark before completing.
3. **No "View Audit" action in CoachingHub**: Viewers cannot see the full audit context before marking a ticket complete.

## Changes

### 1. Fix `AuditDetailDialog.tsx` — Audio bucket

Change the audio signed URL fetch from `call-recordings` to `audit-uploads` (line 73-76), matching where files are actually stored.

### 2. Update `CoachingHub.tsx` — Add audit detail viewing

- Import and render `AuditDetailDialog`
- Fetch `audit_id` alongside each coaching ticket (already stored as FK)
- Replace the simple "Mark as Reviewed & Complete" button with a "View Audit & Close" button that opens `AuditDetailDialog` with the `coachingTicketId`, allowing the viewer to:
  - Listen to the uploaded audio
  - See the remark screenshot
  - Read the AI analysis report
  - Write a closing remark
  - Submit & close the ticket from within the dialog
- Keep the existing collapsible coaching points/action items display

### 3. Update coaching ticket query

Add `audit_id` to the `CoachingTicket` interface and the Supabase select query so we can pass it to `AuditDetailDialog`.

## Files Modified

- `src/components/audit/AuditDetailDialog.tsx` — fix audio bucket from `call-recordings` to `audit-uploads`
- `src/pages/CoachingHub.tsx` — add `audit_id` to ticket type/query, integrate `AuditDetailDialog`, replace "Mark as Reviewed" with "View Audit & Close" button that opens the dialog


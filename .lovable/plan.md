

# Plan: Audit History Detail View with Audio, Screenshot, Report, and Close Flow

## Summary

When a coaching ticket is submitted from the Monitor tab, save a `call_audits` record with the audio URL, remark screenshot, transcript, AI analysis, and scorecard data. Link the coaching ticket to that audit via `audit_id`. In the Audit History page, the "View Details" button opens a dialog showing all attached artifacts and a remark + submit flow that closes the coaching ticket.

## Database Changes

1. **Add `closed` to `coaching_status` enum** -- so tickets can be marked `closed` (distinct from `completed` which means "reviewed by agent").

```sql
ALTER TYPE public.coaching_status ADD VALUE IF NOT EXISTS 'closed';
```

## Code Changes

### 1. `src/components/monitor/CoachingTicketTab.tsx` -- Save audit record on submit

Before inserting the coaching ticket, insert a `call_audits` record with all the Monitor tab state (audio URL, remark screenshot URL, transcript, AI analysis, scorecard data, overall score). Then link the returned `audit_id` to the coaching ticket insert.

The parent `Monitor.tsx` already passes `auditData` with `audioUrl`, `analysis`, `transcript`, plus we need to also pass `remarkData.screenshotUrl`, `remarkData.remarkAnalysis`, and `scorecardData` down to `CoachingTicketTab`. Update the props interface to accept these additional fields.

### 2. `src/pages/Monitor.tsx` -- Pass remark/scorecard data to CoachingTicketTab

Extend the `auditData` prop passed to `CoachingTicketTab` to include `audioUrl`, `transcript`, `remarkScreenshotUrl`, `remarkAnalysis`, `scorecardData` so the submit handler can persist everything.

### 3. New component: `src/components/audit/AuditDetailDialog.tsx`

A dialog that:
- Fetches `call_audits` record by ID (with audio_url, remark_screenshot_url, ai_analysis, transcript, scorecard_data)
- Shows an audio player for the call recording
- Shows the remark screenshot as an image
- Renders the AI analysis report using `AIAnalysisReport` component
- Shows a remark textarea + submit button
- On submit: updates the linked `coaching_tickets` status to `closed`, sets `completed_at`, saves the remark text, and closes the dialog

### 4. `src/pages/AuditHistory.tsx` -- Wire up View Details

- In both "Closed Audits" and "Closed Coaching" tabs, replace the no-op "View Details" button with `AuditDetailDialog`
- For coaching tickets, fetch the linked `audit_id` and pass it to the dialog
- Update the closed coaching query to include `audit_id` in the select
- Add `closed` status to the coaching tab display (show both `completed` and `closed` tickets)
- After a coaching ticket is closed via the dialog, refresh the list

### 5. `src/pages/AuditHistory.tsx` -- Closed Coaching filter update

Change the coaching query from `eq('status', 'completed')` to `in('status', ['completed', 'closed'])` so closed tickets also appear.

## Flow

```text
Monitor Tab                    Audit History
┌─────────────┐               ┌──────────────────┐
│ Upload audio│               │ Closed Audits    │
│ Analyze     │──submit──►    │  [View Details]──►│ AuditDetailDialog
│ Scorecard   │   creates     │                  │  - Audio player
│ Coaching    │   call_audit  │ Closed Coaching  │  - Screenshot
│  [Submit]   │   + coaching  │  [View Details]──►│  - AI Report
└─────────────┘   ticket      │                  │  - Remark field
                  linked      │                  │  - [Submit] → close
                              └──────────────────┘
```

## Files Modified/Created

- `src/pages/Monitor.tsx` -- pass additional data to CoachingTicketTab
- `src/components/monitor/CoachingTicketTab.tsx` -- create call_audit record, link audit_id
- `src/components/audit/AuditDetailDialog.tsx` -- **new** detail dialog with audio, screenshot, report, remark, close
- `src/pages/AuditHistory.tsx` -- wire View Details buttons, include closed status
- Migration: add `closed` to `coaching_status` enum


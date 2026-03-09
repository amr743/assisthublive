

# Plan: Inline Audio, Screenshot & Closing Remark in Coaching Ticket Cards

## Problem

When a coaching ticket is expanded in the Coaching Hub, it only shows coaching points and action items. The uploaded audio recording and remark screenshot from the audit are hidden behind a separate dialog. The user wants these artifacts visible directly in the ticket card, along with a closing remark textarea and submit button -- all inline, no extra dialog needed.

## Changes

### `src/pages/CoachingHub.tsx`

1. **Fetch audit artifacts when ticket expands**: When `expandedTicket` changes to a ticket with an `audit_id`, fetch the `call_audits` record and generate signed URLs for `audio_url` and `remark_screenshot_url` from the `audit-uploads` bucket.

2. **Render inline in `renderTicketList`**: After the action items section, add:
   - Audio player card (if audio exists)
   - Remark screenshot image card (if screenshot exists)
   - Closing remark textarea
   - Submit & Close button (replaces the current "View Audit & Close" button)

3. **Add inline close handler**: Move the close logic (currently in `AuditDetailDialog`) into the page -- update coaching ticket status to `closed`, save the closure remark, refresh tickets.

4. **Remove `AuditDetailDialog` usage**: The dialog is no longer needed since everything is inline.

### State additions

```typescript
const [auditArtifacts, setAuditArtifacts] = useState<Record<string, {
  audioUrl: string | null;
  screenshotUrl: string | null;
  overallScore: number | null;
}>>({});
const [closingRemarks, setClosingRemarks] = useState<Record<string, string>>({});
const [isClosing, setIsClosing] = useState<string | null>(null);
```

### Inline UI (inside CollapsibleContent, after action items)

```text
┌─────────────────────────────────────┐
│ Coaching Points                     │
│ ...                                 │
│ Action Items                        │
│ ...                                 │
│ ┌─ Call Recording ────────────────┐ │
│ │ [audio player]                  │ │
│ └─────────────────────────────────┘ │
│ ┌─ Remark Screenshot ────────────┐ │
│ │ [image]                        │ │
│ └─────────────────────────────────┘ │
│ ┌─ Close Coaching Ticket ────────┐ │
│ │ [textarea: closing remark]     │ │
│ │ [Submit & Close Ticket button] │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

## Files Modified

- `src/pages/CoachingHub.tsx` — add artifact fetching, inline audio/screenshot/remark UI, inline close handler; remove AuditDetailDialog


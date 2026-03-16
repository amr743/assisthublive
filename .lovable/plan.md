

# Plan: Show Per-Call Quality Score on Coaching Tickets

## Problem
Each coaching ticket currently displays the agent's **overall average quality score** (via `useMultiAgentQualityScores` hook), which aggregates all audits for that agent. The user wants each ticket to show only the quality score of **that specific monitored call**.

## Changes

### File: `src/pages/CoachingHub.tsx`

1. **Remove `useMultiAgentQualityScores`** — no longer needed in this page (overall scores belong on the metrics dashboard only).

2. **Batch-fetch individual audit scores** — after tickets load, collect all `audit_id` values and query `call_audits` for their `overall_score`. Store in a map: `Record<audit_id, number>`.

3. **Update `renderTicketCard`** — replace the current quality display (lines 276-280) with a lookup into the per-audit score map using `ticket.audit_id`. Display format: `"Quality: XX%"` (no "N calls" suffix since it's a single call).

4. **Keep `auditArtifacts` fetch unchanged** — it already fetches `overall_score` per audit on expand; the new batch fetch covers the card-level display without requiring expansion.

### Summary of visual change
- **Before**: Ticket card shows `Quality: 82.5% (12 calls)` — agent's monthly average
- **After**: Ticket card shows `Quality: 75%` — score from the specific audited call only

One file changed. No database changes needed.


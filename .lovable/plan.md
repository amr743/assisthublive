

# Plan: AI Coaching Report from Quality Scorecard + Remark Audit → Forms Audit

## What Changes

### 1. Remark Audit Score → Forms Audit Scorecard Attribute

In `Monitor.tsx`, when the remark analysis completes (via `RemarkAuditTab`), automatically update the `forms_audit` category attributes in `scorecardData`. The remark `overall_score` maps to a pass/fail on forms_audit attributes (≥70 = pass), with the remark summary as the note.

Add a new `useEffect` or callback in `QualityScorecardTab` that accepts `remarkAnalysis` as a prop, and when present, auto-fills the `forms_audit` attributes based on the remark score.

### 2. "Generate AI Coaching Report" Button on Scorecard Tab

Add a button at the bottom of `QualityScorecardTab` that:
- Calls `generate-coaching-points` edge function with the scorecard results (category scores, pass/fail per attribute) plus the AI analysis if available
- Populates the coaching state (points + action items) in the parent
- Switches to the Coaching Ticket tab automatically

New props on `QualityScorecardTab`:
- `remarkAnalysis?: any` — to feed forms_audit scores
- `onGenerateCoachingReport: (coaching: { points, actionItems, minutes }) => void` — callback to populate coaching and switch tab

### 3. Monitor.tsx Wiring

- Pass `remarkData.remarkAnalysis` to `QualityScorecardTab`
- Handle `onGenerateCoachingReport` callback: set coaching data + switch to `coaching` tab

## Files Modified

- `src/components/monitor/QualityScorecardTab.tsx` — add remarkAnalysis prop for forms_audit auto-fill, add "Generate AI Coaching Report" button at bottom that calls edge function and fires callback
- `src/pages/Monitor.tsx` — pass remarkAnalysis, handle coaching report generation callback, switch tab


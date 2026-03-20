

# Plan: Add "Overall Score" Column to DPR Report Table

## What

Add an "Overall Score" column to the DPR table that shows the weighted KPI achievement per agent, calculated using the existing `getWeightedKPI` function (IUR 30% + SOPs 35% + Class 12+ 20% + Referrals 15%, with Quality ≥85% gateway).

## Changes

### File: `src/components/dashboard/DPRReportTable.tsx`

1. **Add table header** — insert an "Overall Score" column between "Quality" and "Rank", sortable via `kpiScore` field.

2. **Add table cell** — display `row.kpiScore.toFixed(1)%` with color coding (green ≥90, amber ≥70, red below).

3. **Update sort logic** — the `kpiScore` field already exists on `rankedData` items, so sorting will work with existing `handleSort` logic.

4. **Update CSV export** — add "Overall Score" to headers and `d.kpiScore` to row data.

One file changed. No database changes needed.


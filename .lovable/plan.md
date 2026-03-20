

# Plan: Align RankingCard Scores with DPR Report Table

## Problem

The Top Performers card on the home page shows 0.0% for all ranked agents because it only reads `quality_score` from `dpr_reports`, while the DPR table fetches **live quality scores** from `call_audits`. Since the quality gateway (≥85%) affects the final weighted KPI score, incorrect quality data causes all scores to collapse.

Additionally, all users already see this card — the scoping logic already fetches team data via `get_team_member_ids`. The fix is purely about making the scores match the DPR table.

## Changes

### File: `src/components/home/RankingCard.tsx`

1. **Add live quality fetch** — after fetching `dpr_reports`, batch-query `call_audits` for all agent IDs to get their average `overall_score` (same logic as `fetchLiveQualityMap` in DPRReportTable).

2. **Use live quality in KPI calculation** — when calling `calculateWeightedKPI`, use the live audit average instead of `dpr_reports.quality_score`. Fall back to the DPR value if no audits exist.

3. **Use live quality for category leaders too** — the "Top" category values should also reflect live data where applicable.

This single change ensures the RankingCard produces the same scores and ranking order as the DPR report table, for all users.

### Files changed
- `src/components/home/RankingCard.tsx`

No database changes needed.


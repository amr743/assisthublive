

# Plan: Full Realtime Integration Between Metrics Dashboard and Home Ranking

## Current State
Both `RankingCard` and `DPRReportTable` already subscribe to `dpr_reports` realtime changes. However, there are gaps that prevent immediate updates:

1. **`useReferralTargets`** — no realtime subscription. When admin edits referral targets, the ranking doesn't update until page reload.
2. **`useKPITargets`** — no realtime subscription. When KPI weights/targets change, ranking doesn't update.
3. **Stale closure bug** in `RankingCard` — the realtime callback captures a stale `fetchTopPerformers` reference, so changes to `refTargetMap` don't propagate to the subscription handler.
4. **`kpi_target_settings`** table is not in the realtime publication.

## Changes

### 1. `src/hooks/useReferralTargets.ts`
Add realtime subscription to `referral_targets` table. When targets are added/updated, auto-refetch so `targetMap` updates immediately.

### 2. `src/hooks/useKPITargets.ts`
Add realtime subscription to `kpi_target_settings` table. When weights/targets change, auto-refetch.

### 3. Database migration
Add `kpi_target_settings` to the realtime publication (if not already there). `referral_targets` is already added.

### 4. `src/components/home/RankingCard.tsx`
Fix the stale closure: use a `useRef` for `fetchTopPerformers` so the realtime callback always calls the latest version with current `kpiConfig` and `refTargetMap`.

### 5. `src/components/dashboard/DPRReportTable.tsx`
Same ref-based fix to ensure the realtime callback uses fresh data for KPI calculations.

### Result
Any change in the Metrics Dashboard (import data, edit referral targets, update KPI weights) will immediately propagate to the Home page ranking board via realtime subscriptions — no page refresh needed.




# Plan: Per-Agent Referral Targets for KPI Ranking

## Problem
All agents currently have `referral_leads_target: 0` and `referral_paid_target: 0` in `dpr_reports`, making referral achievement rate meaningless (0/0). The user has specific per-agent targets (from the attached image) that need to be stored and applied to the KPI calculation.

## Changes

### 1. Database: Create `referral_targets` table
New table storing monthly per-agent referral targets:
- `id`, `agent_id` (uuid), `crm_name` (text), `month` (date), `leads_target` (int), `paid_target` (int), `created_by`, `created_at`, `updated_at`
- Unique constraint on `(agent_id, month)`
- RLS: authenticated can read, managers can insert/update

### 2. Database: Seed initial targets from the image
Insert the 12 agent targets for March 2026 matching the uploaded image data (e.g., EGLP-Hassan01: leads 20, paid 3; EGLP-AmrWael: leads 16, paid 2; etc.)

### 3. `useMetricsImport.ts` — Auto-apply targets on referral import
When importing referrals, after building upsert data:
- Fetch `referral_targets` for the current month
- For each matched agent, set `referral_leads_target` and `referral_paid_target` from the targets table
- This ensures DPR reports always have correct targets

### 4. `DPRReportTable.tsx` — Apply targets to ranking calculation
When computing KPI scores for ranking, fetch `referral_targets` for the report month and use `referral_paid_target` from the targets table (overriding the 0 in dpr_reports if needed). The `getReferralAchievementRate(paid_achieved, paid_target)` will then produce meaningful achievement rates.

### 5. `RankingCard.tsx` — Same target lookup
Fetch referral targets and pass correct `paid_target` to `getReferralAchievementRate()` so home page rankings reflect real achievement.

### 6. Referral Targets Management UI
Add a simple management section in `KPITargetSettings.tsx` (or a new component) where admins can view/edit per-agent referral targets by month.

### Files Modified
- Database migration (create table + seed data + update existing dpr_reports)
- `src/hooks/useMetricsImport.ts` — apply targets on import
- `src/components/dashboard/DPRReportTable.tsx` — use targets in ranking
- `src/components/home/RankingCard.tsx` — use targets in ranking
- `src/components/dashboard/KPITargetSettings.tsx` — add referral targets management UI




## Plan: Configurable KPI Targets, DPR History, and Top 3 Leaderboard

### 1. Database: `kpi_target_settings` table

New table for admin-configurable monthly targets:

```sql
CREATE TABLE public.kpi_target_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month date NOT NULL,  -- first of month, e.g. 2026-03-01
  iur_weight numeric DEFAULT 0.30,
  iur_target numeric DEFAULT 40,
  sop_weight numeric DEFAULT 0.35,
  sop_target numeric DEFAULT 100,
  class_weight numeric DEFAULT 0.20,
  class_target numeric DEFAULT 73,
  referral_weight numeric DEFAULT 0.15,
  referral_target numeric DEFAULT 100,
  quality_gateway numeric DEFAULT 85,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE(month)
);
ALTER TABLE public.kpi_target_settings ENABLE ROW LEVEL SECURITY;
-- Admin-only write, authenticated read
```

### 2. Database: `dpr_report_history` table

Stores each daily DPR snapshot for historical export:

```sql
CREATE TABLE public.dpr_report_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date date NOT NULL DEFAULT CURRENT_DATE,
  report_data jsonb NOT NULL,  -- full ranked DPR array
  agent_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
```

Each time DPR data is imported/updated, a snapshot row is saved. Admins can export by date range.

### 3. Update `kpiCalculations.ts`

- Change `calculateWeightedKPI` to accept an optional `targets` parameter (weights + targets object) instead of using hardcoded `KPI_WEIGHTS` / `KPI_TARGETS`.
- When targets param is provided, use those; otherwise fall back to defaults.
- All callers (DPRReportTable, WeightedKPIScoreCard, AgentMetricsView, etc.) will fetch the current month's targets from `kpi_target_settings` and pass them in.

### 4. Admin KPI Target Settings UI

New component `src/components/dashboard/KPITargetSettings.tsx`:
- Form with fields for each weight, target, and quality gateway
- Month selector (defaults to current month)
- Save button upserts into `kpi_target_settings`
- Only visible to admin role
- Accessible from the Metrics Dashboard page (new tab or button for admins)

### 5. DPR History: Save + Export

- **Save**: After each metrics import completes, also insert a snapshot into `dpr_report_history` with the full ranked data as JSONB.
- **Export**: Add a "History" tab or button in the Metrics Dashboard for admins/TL+ that shows a date picker and exports the stored snapshot as CSV/Excel.
- Update `useMetricsImport.ts` to call a save-snapshot function after successful import.

### 6. Home Page: Top 3 Leaderboard

Replace the current `RankingCard` with a new **Top 3 Ranked Agents** section:
- Fetches latest DPR data, computes weighted KPI using current month's targets from `kpi_target_settings`, ranks agents, shows Top 3 with:
  - Rank badge (gold/silver/bronze)
  - CRM name
  - Weighted KPI score
- Also keeps the existing per-category top performers below it.
- Data refreshes from `dpr_reports` (latest report_date), so it updates whenever new data is imported.

### 7. `WeightedKPIScoreCard` update

- Accept dynamic targets instead of hardcoded constants
- Display the current month's configured targets

### Files to Create/Modify

| File | Action |
|------|--------|
| Database migration | Create `kpi_target_settings` and `dpr_report_history` tables with RLS |
| `src/lib/kpiCalculations.ts` | Accept dynamic targets parameter |
| `src/components/dashboard/KPITargetSettings.tsx` | **Create** -- admin form for monthly targets |
| `src/components/dashboard/DPRReportTable.tsx` | Fetch targets, pass to KPI calc, save history on load |
| `src/components/dashboard/WeightedKPIScoreCard.tsx` | Use dynamic targets |
| `src/components/home/RankingCard.tsx` | Add Top 3 leaderboard section using weighted KPI ranking |
| `src/pages/MetricsDashboard.tsx` | Add KPI Settings tab for admin, add History export UI |
| `src/hooks/useMetricsImport.ts` | Save DPR snapshot after import |
| `src/pages/Dashboard.tsx` | Ensure RankingCard placement is prominent |


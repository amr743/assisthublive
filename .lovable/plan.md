

# Plan: Rebuild KPI Trends Tab with Agent-Level Breakdown & Date Range Selection

## Problem

The current `KPITargetTrendsChart` only shows data from `kpi_target_settings` (admin config), which typically has 0-1 rows, so it never renders charts (requires 2+ months). It doesn't show actual agent performance trends at all.

## What to Build

Replace `KPITargetTrendsChart` with a new `KPITrendsView` component that:

1. **Fetches actual DPR data** from `dpr_reports` (not `kpi_target_settings`)
2. **KPI selector** — toggle between: Overall DPR Score, IUR, SOP, Class Consumption, Referrals, Quality
3. **Agent filter** — view all agents (team avg) or select individual agent
4. **Date range** — buttons for Week / Month / Quarter, plus a custom date picker
5. **Charts** — line chart showing the selected KPI over time, with per-agent breakdown when viewing all

## Data Source

Query `dpr_reports` with columns already available: `agent_id`, `agent_crm_name`, `report_date`, `iur_class_coverage_rate`, `iur_total_students`, `iur_attended_students`, `class_12_plus_pct`, `referral_paid_achieved`, `referral_paid_target`, `sop_first_call_pct`, `sop_absence_pct`, `sop_class_interruption_pct`. Quality comes from `call_audits` (avg `overall_score` per agent per period). Overall DPR = weighted KPI via `calculateWeightedKPI`.

## UI Layout

```text
┌─────────────────────────────────────────────┐
│ KPI Trends                                   │
│ [Week] [Month] [Quarter] [Custom Date ▼]    │
│ KPI: [Overall ▼]  Agent: [All Agents ▼]     │
├─────────────────────────────────────────────┤
│          Line Chart (trends over time)       │
│   - One line per agent (or single agent)     │
│   - X-axis: dates, Y-axis: KPI value        │
├─────────────────────────────────────────────┤
│  Summary Cards: Avg, Best, Worst, Trend      │
└─────────────────────────────────────────────┘
```

## Files Changed

- **`src/components/dashboard/KPITargetTrendsChart.tsx`** — full rewrite into `KPITrendsView`
  - State: `kpiType`, `agentFilter`, `dateRange` (week/month/quarter/custom)
  - Fetch `dpr_reports` filtered by date range and team scope (via `get_team_member_ids` for TLs)
  - Group data by date + agent, compute selected KPI value per data point
  - For "Overall": use `calculateWeightedKPI` from `kpiCalculations.ts`
  - For "Quality": batch-fetch from `call_audits`
  - Render: Select dropdowns for KPI and agent, date range buttons, LineChart with one line per agent (color-coded), summary stat cards

- **`src/pages/MetricsDashboard.tsx`** — update import name (same file path, just the export name changes)

No database changes needed — all data already exists in `dpr_reports` and `call_audits`.


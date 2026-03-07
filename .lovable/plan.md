

## Plan: Fix IUR Report Import Reflection in Metrics Dashboard

### Root Causes Identified

1. **`findHeader` ambiguity**: Searching for `'coverage rate'` matches both "Coverage rate" (student-level) and "Class Coverage rate" columns. The first match wins based on column order, which can return the wrong value.

2. **IUR KPI card reads from wrong table**: `TeamPerformanceDashboard.fetchTeamMetrics()` (line 146) computes `avgIUR` from `agent_metrics` table, but IUR data is imported into `dpr_reports`. The `agent_metrics.iur_achievement_pct` is never populated by the import flow.

3. **Same issue in `AgentMetricsView`**: Line 172 reads `iur_achievement_pct` from `agent_metrics` for the individual agent view.

4. **Subtotal rows not filtered**: The Excel has "小计" (subtotal) and "total" rows that pass through the CRM name filter since they have non-empty values.

5. **MetricsExcelImporter UI gaps**: The upload zone badges don't include IUR, and `renderPreviewValue` doesn't handle the `iur` type.

### Changes

#### 1. `src/hooks/useMetricsImport.ts` — Fix header matching & filter subtotals

- Replace ambiguous `findHeader(row, 'coverage rate')` with an exact-match approach: use a new `findExactHeader` that matches "Coverage rate" but NOT "Class Coverage rate"
- Filter out subtotal/total rows by checking if CRM name matches known aggregate patterns ("小计", "total", "合计")
- The `iurClassCoverageRate` mapping via `findHeader(row, 'class coverage rate')` is already correct and stays

#### 2. `src/components/dashboard/TeamPerformanceDashboard.tsx` — Read IUR from dpr_reports

- Compute `avgIUR` from the already-fetched `dprData` (from `dpr_reports`) instead of from `agent_metrics`
- Use `iur_class_coverage_rate || iur_achievement_pct` as the IUR % value per agent

#### 3. `src/components/dashboard/AgentMetricsView.tsx` — Read IUR from dpr_reports

- Fetch the agent's own `dpr_reports` row to get `iur_achievement_pct` / `iur_class_coverage_rate` instead of reading from `agent_metrics`

#### 4. `src/components/dashboard/MetricsExcelImporter.tsx` — Add IUR to UI

- Add `'iur'` to the upload zone badge list
- Add IUR case to `renderPreviewValue`: show `Class Coverage Rate: X%`

### Files to Modify

| File | Change |
|------|--------|
| `src/hooks/useMetricsImport.ts` | Fix `findHeader` ambiguity for "coverage rate" vs "class coverage rate"; filter subtotal rows |
| `src/components/dashboard/TeamPerformanceDashboard.tsx` | Compute `avgIUR` from `dprData` instead of `agent_metrics` |
| `src/components/dashboard/AgentMetricsView.tsx` | Read IUR % from `dpr_reports` data instead of `agent_metrics` |
| `src/components/dashboard/MetricsExcelImporter.tsx` | Add IUR badge and preview rendering |


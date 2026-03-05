

## Plan: Weighted KPI System for DPR Report

### Business Rules

The agent's overall KPI score is composed of 4 weighted aspects, with Quality acting as a gateway:

| KPI | Weight | Achievement Target |
|-----|--------|--------------------|
| IUR | 30% | 40% |
| SOPs Total | 35% | 100% |
| Class Consumption (12+) | 20% | 73% |
| Referrals | 15% | 100% |
| **Quality** | **Gateway** | **85% minimum** |

**Gateway rule**: If quality score < 85%, the agent's total weighted KPI is capped (multiplied by quality_score/85), meaning they cannot achieve 100% of their KPI regardless of other scores.

**Achievement calculation per KPI**: `min(100, (actual / target) * 100)` -- capped at 100% so overachievement doesn't inflate the score.

### Database Changes

1. **Add IUR columns to `dpr_reports`** table:
   - `iur_achievement_pct` (numeric, default 0) -- the agent's IUR achievement percentage
   - `iur_target_pct` (numeric, default 40) -- configurable target
   - `weighted_kpi_score` (numeric, default 0) -- pre-computed weighted total

2. **Add IUR columns to `agent_metrics`** table:
   - `iur_achievement_pct` (numeric, default 0)

### Frontend Changes

#### 1. New component: `src/components/dashboard/WeightedKPIScoreCard.tsx`
A reusable card that displays the 4 KPI categories with weights, targets, achievement %, weighted contribution, quality gateway status, and final weighted total. Similar pattern to existing `WeightedScoreDisplay.tsx` but with the correct KPI categories.

#### 2. Update `DPRReportTable.tsx`
- Add "IUR %" and "Weighted KPI" columns to the table
- Compute weighted KPI per row using: `(iurAch * 0.30) + (sopAch * 0.35) + (classAch * 0.20) + (refAch * 0.15)`, then apply quality gateway
- Color-code the weighted KPI column

#### 3. Update `AgentMetricsView.tsx`
- Add the `WeightedKPIScoreCard` above the existing metric cards showing the agent's personal weighted KPI breakdown
- Fetch IUR data from `iur_bookings` count or `dpr_reports.iur_achievement_pct`

#### 4. Update `MetricDetailDialog.tsx`
- Add `DPRRecord.iur_achievement_pct` field
- Add a new "Weighted KPI" detail view showing the full breakdown per agent

#### 5. Update `TeamPerformanceDashboard.tsx` and `SmallTeamView.tsx`
- Include weighted KPI average in summary cards
- Pass IUR data through to sub-components

#### 6. Update `useMetricsImport.ts`
- Support importing IUR achievement data from Excel files (detect IUR-related headers)

### Weighted KPI Calculation Logic (shared utility)

```text
function calculateWeightedKPI(iurPct, sopTotalScore, class12PlusPct, refAchRate, qualityScore):
  iurAch = min(100, (iurPct / 40) * 100)        // target 40%
  sopAch = min(100, (sopTotalScore / 100) * 100)  // target 100%
  classAch = min(100, (class12PlusPct / 73) * 100) // target 73%
  refAch = min(100, (refAchRate / 100) * 100)      // target 100%

  rawScore = (iurAch * 0.30) + (sopAch * 0.35) + (classAch * 0.20) + (refAch * 0.15)

  // Quality gateway
  if qualityScore >= 85:
    return rawScore
  else:
    return rawScore * (qualityScore / 85)
```

### Files to Create/Modify

| File | Action |
|------|--------|
| `src/components/dashboard/WeightedKPIScoreCard.tsx` | **Create** -- new weighted KPI breakdown card |
| `src/components/dashboard/DPRReportTable.tsx` | **Modify** -- add IUR + Weighted KPI columns |
| `src/components/dashboard/AgentMetricsView.tsx` | **Modify** -- add WeightedKPIScoreCard |
| `src/components/dashboard/MetricDetailDialog.tsx` | **Modify** -- add IUR field + weighted KPI view |
| `src/components/dashboard/TeamPerformanceDashboard.tsx` | **Modify** -- include weighted KPI in summary |
| `src/components/dashboard/SmallTeamView.tsx` | **Modify** -- include weighted KPI in summary |
| `src/hooks/useMetricsImport.ts` | **Modify** -- support IUR import detection |
| Database migration | **Add** `iur_achievement_pct` and `weighted_kpi_score` columns to `dpr_reports` |


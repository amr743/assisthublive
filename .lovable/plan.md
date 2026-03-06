

## Plan: Team-Scoped Top 3 Leaderboard + KPI Target Trends Chart

### 1. Team-Scoped Top 3 Leaderboard (`RankingCard.tsx`)

Currently the RankingCard fetches all `dpr_reports` globally. Need to scope it to the viewer's team.

**Changes:**
- Import `useAuth` to get user's `role` and `profile.team_id`
- For **team_leader / senior_agent / coach / agent / trainer / trainee**: fetch team member IDs via `get_team_member_ids(team_id)`, then filter `dpr_reports` to only those agents whose `agent_id` is in that set
- For **admin / business_line_manager / operation_manager / quality**: keep showing all agents (global scope)
- Apply the same team filter to the category leaders section below the Top 3

### 2. KPI Target Trends Chart (new component)

**Create `src/components/dashboard/KPITargetTrendsChart.tsx`:**
- Fetch all rows from `kpi_target_settings` ordered by month ascending
- Display a Recharts `LineChart` with:
  - X-axis: month labels
  - Lines for each weight (IUR, SOP, Class, Referral) and quality gateway
  - Tooltip showing exact values
- Card with title "KPI Target Trends"
- Visible to admin, team_leader, operation_manager roles

**Integrate into `MetricsDashboard.tsx`:**
- Add the trends chart below or alongside the `KPITargetSettings` component in the admin/settings area
- Also visible on the KPI Settings tab for TL and OM roles (read-only targets, chart visible)

### Files to Modify

| File | Action |
|------|--------|
| `src/components/home/RankingCard.tsx` | Add team scoping via `useAuth` + `get_team_member_ids` |
| `src/components/dashboard/KPITargetTrendsChart.tsx` | **Create** -- line chart of target history |
| `src/pages/MetricsDashboard.tsx` | Add trends chart to KPI settings area |


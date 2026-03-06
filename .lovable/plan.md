

## Plan: Quality Score Calculation Integration (Monitor + Coaching Hub)

### Quality Formula
**Quality Score = Sum of all monitored call scores / Total number of monitored calls per month per agent**

This is computed from `call_audits.overall_score` where status is `completed` or `submitted`, grouped by `agent_id` and current month.

### Changes

#### 1. `QualityScorecardTab.tsx` -- Add monthly quality average display
- After the current weighted score card, add a new summary card showing the agent's **monthly quality average**
- Query `call_audits` for the selected agent (`auditData` doesn't currently pass `agentId` -- it will need to be threaded from the parent `Monitor.tsx`)
- Fetch: `SELECT overall_score FROM call_audits WHERE agent_id = X AND created_at >= first_of_month AND overall_score IS NOT NULL`
- Compute: `avg = sum(scores) / count(scores)`
- Display: "Monthly Quality Score: X% (based on N monitored calls)"

#### 2. `Monitor.tsx` -- Pass agentId to QualityScorecardTab
- Thread `auditData.agentId` to `QualityScorecardTab` so it can query per-agent monthly audits

#### 3. `CoachingHub.tsx` -- Add per-agent quality score to coaching tickets
- When fetching coaching tickets, also fetch the agent's monthly quality average from `call_audits`
- For each unique `agent_id` in tickets, compute: sum of `overall_score` / count of audits this month
- Display the quality score in the ticket card header (e.g., "Quality: 82% (4 calls)")
- Add a KPI summary card showing the overall team quality average alongside existing cards

#### 4. Create a reusable hook `useAgentQualityScore.ts`
- Accepts `agentId` (single) or `agentIds` (array) and optional month
- Returns `{ averageScore, totalCalls, isLoading }`
- Query: `call_audits` filtered by agent(s), month range, non-null `overall_score`
- Reused by both Monitor scorecard and Coaching Hub

### Files to Create/Modify

| File | Action |
|------|--------|
| `src/hooks/useAgentQualityScore.ts` | **Create** -- reusable hook for quality avg |
| `src/components/monitor/QualityScorecardTab.tsx` | Add monthly quality summary card using hook |
| `src/pages/Monitor.tsx` | Pass `agentId` to QualityScorecardTab |
| `src/pages/CoachingHub.tsx` | Add quality score per agent + team quality KPI card |


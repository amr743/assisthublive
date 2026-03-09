

# Plan: Sync Quality Score to DPR After Coaching Submission

## Problem

When a coaching ticket is submitted, a `call_audits` record is created with `overall_score`, but this score is never written back to `dpr_reports.quality_score`. The DPR table's quality column stays at 0 or whatever was last imported.

## Solution

After inserting the `call_audits` record and `coaching_tickets` in `CoachingTicketTab.handleSubmit()`, compute the agent's **average quality score** from all their `call_audits` records (where `overall_score IS NOT NULL`) and update:

1. `dpr_reports.quality_score` and `dpr_reports.total_audits` for the agent's latest report row
2. `agent_metrics.quality_score_avg` and `agent_metrics.total_audits` for the same agent

This ensures the DPR report table immediately reflects the updated quality score after each coaching session.

## Changes

### `src/components/monitor/CoachingTicketTab.tsx`

After the coaching ticket insert (around line 257), add a quality sync block:

```typescript
// Compute agent's average quality from all audits
const { data: allAudits } = await supabase
  .from('call_audits')
  .select('overall_score')
  .eq('agent_id', auditData.agentId)
  .not('overall_score', 'is', null);

if (allAudits && allAudits.length > 0) {
  const avgScore = allAudits.reduce((s, a) => s + (a.overall_score || 0), 0) / allAudits.length;
  const totalAudits = allAudits.length;

  // Update latest dpr_reports row
  await supabase
    .from('dpr_reports')
    .update({ quality_score: Math.round(avgScore * 10) / 10, total_audits: totalAudits })
    .eq('agent_id', auditData.agentId)
    .order('report_date', { ascending: false })
    .limit(1);

  // Sync to agent_metrics
  await supabase
    .from('agent_metrics')
    .update({ quality_score_avg: Math.round(avgScore * 10) / 10, total_audits: totalAudits })
    .eq('user_id', auditData.agentId);
}
```

## Files Modified

- `src/components/monitor/CoachingTicketTab.tsx` — add quality score sync after coaching ticket insert


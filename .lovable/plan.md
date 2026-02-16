

## Fix Build Error + Deduplicate Metrics Dashboard

### Problem 1: Build Error
Line 38 of `supabase/functions/transcribe-call/index.ts` references `bytes` which no longer exists after the previous refactor removed the `Uint8Array` wrapper. It should use `arrayBuffer.byteLength` instead.

### Problem 2: Duplicate Agent Names in Metrics Dashboard
The DPR Report Table fetches all records from `dpr_reports` ordered by date descending, without filtering to the latest record per agent. This means if an agent has data for multiple report dates, they appear multiple times in the table.

### Changes

**File 1: `supabase/functions/transcribe-call/index.ts`**
- Line 38: Replace `bytes.length` with `arrayBuffer.byteLength`

**File 2: `src/components/dashboard/DPRReportTable.tsx`**
- After fetching DPR data, deduplicate by `agent_id` keeping only the most recent `report_date` record per agent
- Same deduplication applied to the `fetchFromAgentMetrics` fallback (deduplicate by `agent_id`, keep latest `period_end`)

The deduplication logic:
```text
After fetching all rows:
  1. Build a Map keyed by agent_id
  2. For each row, only keep it if no entry exists yet 
     (data is already sorted by report_date DESC, so the first seen is the latest)
  3. Set data to the deduplicated array
```

This ensures each CRM name appears exactly once, always showing the most recently uploaded numbers.

**File 3: `src/hooks/useMetricsImport.ts`** (no changes needed)
- The upsert with `onConflict: 'agent_id,report_date'` already prevents same-day duplicates at the database level. The display issue is purely in the query/rendering layer.

### Technical Details
- No database migration needed
- The unique index `idx_dpr_reports_unique` on `(report_date, agent_id)` already prevents same-day duplicates
- The fix is purely in the frontend query layer: show only the latest record per agent


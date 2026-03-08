

## Plan: Rebuild Referral Report with Submissions / Show Up / Paid / Rates

### Problem
The current referral report in the metrics dashboard uses targets/achieved/gaps columns from an old format. The new daily referral Excel has per-student rows with columns: Student ID (E), First FT Attend Time (H), First Normal Pay Time (I). The report needs to aggregate per CC agent and show: Submissions, Show Up, Paid, Show Up Rate, Conversion Rate.

### Excel Structure
Each row = one referred student. Grouped by `Current CC Name` (column L, the CC agent). Key columns:
- **Student ID (E)**: every non-empty row = 1 submission
- **First FT Attend Time (H)**: valid datetime (e.g. `2026-03-02 22:30:00`) = show up; `"-"` or empty = no show
- **First Normal Pay Time (I)**: valid datetime = paid; `"-"` or empty = not paid

### Changes

#### 1. Database Migration
Add 3 new columns to `dpr_reports`:
```sql
ALTER TABLE dpr_reports ADD COLUMN IF NOT EXISTS referral_submissions integer DEFAULT 0;
ALTER TABLE dpr_reports ADD COLUMN IF NOT EXISTS referral_show_up integer DEFAULT 0;
ALTER TABLE dpr_reports ADD COLUMN IF NOT EXISTS referral_paid_count integer DEFAULT 0;
```

#### 2. `src/hooks/useMetricsImport.ts`
- **Detection**: Update `detectImportType` to recognize the new referral format by checking for headers like `"first ft attend time"`, `"first normal pay time"`, `"student id"`.
- **Aggregation**: Since the new format has one row per student (not per agent), add a post-parse aggregation step that groups rows by `Current CC Name`, then for each agent computes:
  - `referralSubmissions` = count of rows with non-empty Student ID
  - `referralShowUp` = count of rows where "First FT Attend Time" is a valid date (not `"-"`, not empty)
  - `referralPaidCount` = count of rows where "First Normal Pay Time" is a valid date (not `"-"`, not empty)
- **ParsedRow**: Add new fields `referralSubmissions`, `referralShowUp`, `referralPaidCount`
- **importToDatabase**: Map new fields to the new `dpr_reports` columns; also map to existing `referral_leads_achieved` = submissions, `referral_paid_achieved` = paid count for backward compatibility

#### 3. `src/components/dashboard/MetricDetailDialog.tsx`
- **DPRRecord**: Add `referral_submissions`, `referral_show_up`, `referral_paid_count` fields
- **ReferralsTable**: Replace current columns with:
  - Agent | Submissions | Show Up | Paid | Show Up Rate | Conversion Rate
  - Show Up Rate = `show_up / submissions * 100`
  - Conversion Rate = `paid / submissions * 100`

#### 4. `src/components/dashboard/DPRReportTable.tsx`
- Update referral-related display to use new fields where available, falling back to old fields for backward compatibility

#### 5. Views that fetch DPR data
- `AgentMetricsView.tsx`, `TeamPerformanceDashboard.tsx`, `SmallTeamView.tsx`: Include new columns in DPR fetch and pass to tables

### Files to Modify
| File | Change |
|------|--------|
| DB migration | Add 3 columns to `dpr_reports` |
| `src/hooks/useMetricsImport.ts` | Detect new referral format, aggregate per-agent, map new fields |
| `src/components/dashboard/MetricDetailDialog.tsx` | Update `DPRRecord`, rebuild `ReferralsTable` with 5 new columns |
| `src/components/dashboard/AgentMetricsView.tsx` | Include new fields in DPR fetch mapping |
| `src/components/dashboard/TeamPerformanceDashboard.tsx` | Include new fields in DPR fetch mapping |
| `src/components/dashboard/SmallTeamView.tsx` | Include new fields in DPR fetch mapping |


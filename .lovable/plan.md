
# Excel Data Integration & AI-Powered Report Generation Plan

## Overview
This plan integrates three Excel report types (Class Consumption, SOPs, Referrals) into the AssistHub backend and enhances the AI-powered PowerPoint generation to create ready-to-present analysis using Lean Six Sigma methodologies.

## Analyzed Excel Structure

### 1. CLASS_CONSUMPTION-2.xlsx
| Column | Description | Database Mapping |
|--------|-------------|------------------|
| Team | Team name (e.g., ME-EGLP08) | `dpr_reports.team_name` |
| CM | CRM name for agent matching | Match to `profiles.crm_name` |
| Total Leads | Number of leads assigned | `dpr_reports.total_leads` |
| >=12 % | Class consumption rate | `dpr_reports.class_12_plus_pct` |

### 2. SOPs-2.xlsx
| Column | Description | Database Mapping |
|--------|-------------|------------------|
| Group | Team name | `dpr_reports.team_name` |
| Agent Name | CRM name | Match to `profiles.crm_name` |
| First call Total/On-Time % | First call SOP metrics | `dpr_reports.sop_first_call_*` |
| Service warning - absence | Absence SOP metrics | `dpr_reports.sop_absence_*` |
| Service warning - class interruption | CI SOP metrics | `dpr_reports.sop_class_interruption_*` |
| Total SOPs / Average On-Time % | Aggregated SOP score | `dpr_reports.sop_total_score` |

### 3. referrals-2.xlsx
| Column | Description | Database Mapping |
|--------|-------------|------------------|
| Team | Team name | `dpr_reports.team_name` |
| CM Name | CRM name | Match to `profiles.crm_name` |
| Leads Target / Paid target | Referral targets | `dpr_reports.referral_*_target` |
| Leads Ach. / Paid Ach. | Achieved referrals | `dpr_reports.referral_*_achieved` |

---

## Implementation Tasks

### Phase 1: Create Metrics Import Component

**Task 1.1: Build MetricsExcelImporter Component**
- Create `src/components/dashboard/MetricsExcelImporter.tsx`
- Support drag-and-drop or file selection for `.xlsx` and `.csv` files
- Parse Excel using the existing `papaparse` library (already installed)
- Auto-detect report type based on column headers:
  - If columns include "Total Leads" and ">=12 %" → Class Consumption
  - If columns include "First call" and "Service warning" → SOPs
  - If columns include "Leads Target" and "Paid Ach." → Referrals

**Task 1.2: CRM Name Matching Logic**
- Match uploaded CRM names (case-insensitive) against `profiles.crm_name`
- Display match status: Matched (green), Unmatched (yellow), Error (red)
- For unmatched names, show suggestions from existing profiles
- Allow manual override for edge cases

**Task 1.3: Data Validation & Preview**
- Show preview table before import
- Validate numeric ranges (percentages 0-100, counts non-negative)
- Flag anomalies (e.g., achieved > target)
- Calculate SOP Total Score using existing formula

### Phase 2: Database Updates

**Task 2.1: Extend DPR Reports Table**
Add missing columns if needed (verify against existing schema):
- All SOP breakdown fields (first call, absence, class interruption)
- Full referral tracking (leads + paid, target + achieved)
- Import timestamp and source tracking

**Task 2.2: Create Import History Table**
```text
metrics_import_history
- id: uuid
- import_type: 'class_consumption' | 'sop' | 'referrals'
- import_date: date
- imported_by: uuid (references profiles)
- record_count: integer
- file_name: text
- created_at: timestamp
```

**Task 2.3: Update RLS Policies**
- RTA and Admin can import metrics
- Team Leaders see their team's data
- Agents see their own data only
- Management sees all data

### Phase 3: Dashboard Integration

**Task 3.1: Add Import Button to Metrics Dashboard**
- Add "Import Data" button next to Export Reports panel
- Only visible to Admin, RTA, and Reporting Team roles
- Opens MetricsExcelImporter modal

**Task 3.2: Update DPRReportTable**
- Fetch from `dpr_reports` table (already configured)
- Display imported data with proper CRM name matching
- Add "Last Import" indicator showing data freshness

**Task 3.3: Role-Based Data Filtering**
- Agent: Own row only (match by `profiles.crm_name`)
- Senior/Coach: Small team members
- Team Leader: Entire team
- TL+/Quality/Trainer: All accessible via hierarchy

### Phase 4: AI PowerPoint Enhancement

**Task 4.1: Update ExportReportsPanel**
Change "Generate Review" button behavior:
- Call `generate-powerpoint-review` edge function with actual metrics
- Pass selected analysis type (SWOT/TOWS/PDCA/DMAIC/Root Cause)
- Include date range filter for historical trends

**Task 4.2: Enhance Edge Function**
Update `supabase/functions/generate-powerpoint-review/index.ts`:
- Fetch imported DPR data for the selected period
- Calculate performance deltas vs previous period
- Identify top/bottom performers with specific metrics
- Generate methodology-specific analysis:
  - **SWOT**: Strengths (high performers), Weaknesses (gaps), Opportunities (improvement areas), Threats (declining trends)
  - **TOWS**: Cross-reference SWOT for strategic actions
  - **PDCA**: Plan targets, Do actions, Check metrics, Act standardization
  - **DMAIC**: Define problem, Measure baseline, Analyze root cause, Improve solutions, Control monitoring
  - **Root Cause**: 5 Whys on top 3 gaps, Fishbone categorization

**Task 4.3: Presentation Output Format**
Structure AI output as slide deck:
1. Title Slide: Period, Team, Analysis Type
2. Executive Summary: Key metrics, overall health score
3. Metrics Overview: Class consumption, Referrals, SOP, Quality
4. Methodology Analysis: 3-4 slides based on selected type
5. Top/Bottom Performers: Names, specific scores, trends
6. Action Plan: Prioritized recommendations with owners
7. Next Period Targets: Specific KPIs to achieve
8. Closing: Timeline and follow-up schedule

---

## Technical Details

### File Processing Flow
```text
User uploads Excel
       ↓
PapaParse extracts data
       ↓
Detect report type by columns
       ↓
Match CRM names to profiles
       ↓
Validate data & calculate scores
       ↓
Preview with match status
       ↓
User confirms import
       ↓
Upsert to dpr_reports
       ↓
Log to metrics_import_history
```

### SOP Total Score Calculation (Already Implemented)
```text
SOP Total = (First Call Score × 50%) + (2-Warning SOP × 50%)

Where:
- 2-Warning SOP = (Absence Score + Class Interruption Score) / 2
- If percentage < 85%: Score = percentage × 0.6
- If percentage = 100%: Score = percentage × 1.1
- Otherwise: Score = percentage
```

### Quality Score Integration
Quality score is calculated automatically as the average of:
- All submitted coaching tickets for the agent
- All audit history records (from `call_audits.overall_score`)

---

## Role Permissions Matrix

| Role | Import Data | View Own | View Team | View All | Export | Generate PPT |
|------|-------------|----------|-----------|----------|--------|--------------|
| Agent | No | Yes | No | No | No | No |
| Senior/Coach | No | Yes | Small Team | No | No | No |
| Team Leader | No | Yes | Yes | No | Yes | Yes |
| Quality | No | Yes | No | Yes | Yes | Yes |
| Trainer | No | Yes | Trainees | No | Yes | Yes |
| RTA | Yes | Yes | No | Yes | Yes | No |
| Reporting | Yes | Yes | No | Yes | Yes | No |
| Admin | Yes | Yes | Yes | Yes | Yes | Yes |

---

## Files to Create/Modify

### New Files
1. `src/components/dashboard/MetricsExcelImporter.tsx` - Import modal component
2. `src/hooks/useMetricsImport.ts` - Import logic and CRM matching
3. `supabase/functions/import-metrics-excel/index.ts` - Server-side validation (optional)

### Modified Files
1. `src/pages/MetricsDashboard.tsx` - Add import button
2. `src/components/dashboard/ExportReportsPanel.tsx` - Wire up AI generation
3. `src/components/dashboard/DPRReportTable.tsx` - Show import timestamp
4. `supabase/functions/generate-powerpoint-review/index.ts` - Enhanced AI analysis

### Database Changes
1. Create `metrics_import_history` table via migration
2. Add `import_source` and `imported_at` columns to `dpr_reports`

---

## Implementation Order
1. Create MetricsExcelImporter component with file parsing
2. Implement CRM name matching against profiles
3. Add database migration for import tracking
4. Integrate import button into Metrics Dashboard
5. Update DPRReportTable to show imported data
6. Enhance PowerPoint generation with real metrics
7. Test end-to-end with uploaded Excel files


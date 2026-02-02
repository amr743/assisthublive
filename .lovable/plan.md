
# Comprehensive Metrics Dashboard & System Enhancement Plan

## Overview
This plan covers a major overhaul of the Metrics Dashboard, tickets system, customer database integration, AI-powered exports, and system troubleshooting features.

---

## Part 1: Data Structure Analysis

### From Excel Files Analyzed:

**Referrals Data Structure:**
| Column | Description |
|--------|-------------|
| Team | Team identifier (e.g., ME-EGLP03) |
| CM Name | Agent CRM name |
| Leads Target | Monthly leads target |
| Paid Target | Paid conversion target |
| Leads Ach. | Leads achieved |
| Paid Ach. | Paid conversions achieved |

**SOPs Data Structure:**
| Column | Description |
|--------|-------------|
| Agent Name | CRM name |
| First call Total/On-Time % | First call SOP metrics |
| Service warning - absence Total/On-Time % | Absence SOP |
| Service warning - class interruption Total/On-Time % | Class interruption SOP |
| Total SOPs | Total SOP count |
| Average On-Time % | Overall SOP compliance |

**Class Consumption Data Structure:**
| Column | Description |
|--------|-------------|
| CM | Agent CRM name |
| Total Leads | Total assigned leads |
| >=12 % | Students with 12+ classes (key metric) |

### SOP Total Calculation Formula (from screenshot):
```text
SOP Total Score = (First Call Score x 50%) + (2-Warning SOP Score x 50%)

Where each component uses:
- If B < 85%: Score = B x 0.6
- If 85% <= B < 100%: Score = B
- If B = 100%: Score = B x 1.1

2-Warning SOP = Average of (Absence SOP + Class Interruption SOP)
```

---

## Part 2: Database Schema Updates

### New Tables Required:

**1. metrics_snapshots** - Store imported Excel data
```sql
- id, import_date, data_type (referral/sop/class_consumption)
- agent_crm_name, team_name
- JSON data column for flexible storage
```

**2. dpr_reports** - Daily Performance Review
```sql
- id, report_date, agent_id
- class_consumption_pct, referrals_achieved, referrals_target
- sop_first_call_pct, sop_absence_pct, sop_class_interruption_pct
- sop_total_score (calculated), quality_score
```

**3. ai_generated_reports** - Store AI exports
```sql
- id, report_type (excel/powerpoint), generated_by
- report_period, content_json, file_url, created_at
```

---

## Part 3: Metrics Dashboard Restructure

### 3.1 Agent View (role: agent, trainee)
**Layout:**
```text
+------------------------------------------+
| MY PERFORMANCE                           |
+----------+----------+----------+---------+
| Class    | Referrals| SOP      | Quality |
| Cons.    | 15/39    | Total    | Score   |
| 12.5%    | (38%)    | 87.5%    | 82%     |
+----------+----------+----------+---------+

+------------------------------------------+
| SOP BREAKDOWN                            |
| First Call: 92% | Absence: 85% | CI: 86% |
+------------------------------------------+

+------------------------------------------+
| MY TICKETS                               |
| Open Coaching: 2 | My Requests: 3        |
+------------------------------------------+

+------------------------------------------+
| MY DPR (Daily Performance Review)        |
| [Table showing daily metrics]            |
+------------------------------------------+
```

### 3.2 Senior/Coach View
**Tabs:** My Performance | My Small Team
- My Performance: Same as Agent View + DPR
- My Small Team: Aggregated metrics + Individual DPR table

### 3.3 Team Leader & Management View
**Tabs:** Team Performance | Leadership Dashboard | Conformance

**Team Performance Tab:**
```text
+------------------------------------------+
| AVG CLASS    | SOP         | GENERATE   | EXPORT     |
| CONSUMPTION  | COMPLIANCE  | REVIEW     | EXCEL      |
| 9.7%         | 93.3%       | Lean Six   | Daily DB   |
| Target: 50%  |             | Sigma Deck | Dump       |
+------------------------------------------+

+------------------------------------------+
| TEAM DPR REPORT (LIVE DATABASE)          |
| Agent ID | Class | Conv. | Ref | SOP FC  |
| EGLP-x   | 13.1% | 0%    | 5   | 70/70   |
| EGLP-y   | 9.64% | 1.69% | 3   | 76/76   |
+------------------------------------------+
```

### 3.4 Conformance Tab (replaces Occupancy)
```text
+------------------------------------------+
| TASK CONFORMANCE                         |
| Daily Game Plan completion rate          |
| [Progress bar: 75% complete]             |
+------------------------------------------+

+------------------------------------------+
| REAL-TIME STATUS VIEW                    |
| [Grid of agent status cards]             |
| Available: 12 | Coaching: 3 | Break: 5   |
+------------------------------------------+
```

---

## Part 4: Export Features (AI-Powered)

### 4.1 Export Excel Reports
Button with dropdown options:
- Class Consumption Report
- Referrals Report
- SOP Report
- DPR (Full Daily Performance Review)

**Implementation:**
- Edge function: `generate-excel-report`
- Uses Lovable AI to structure data
- Returns downloadable .xlsx file

### 4.2 Generate PowerPoint Review
**AI Agent Capabilities:**
- SWOT & TOWS Analysis
- Root Cause Analysis
- Lean Six Sigma (PDCA & DMAIC)
- Monthly trend analysis
- Action plans for next period

**Implementation:**
- Edge function: `generate-powerpoint-review`
- Stores daily metrics history for trend analysis
- Uses Lovable AI (gemini-3-flash-preview) for analysis
- Returns downloadable .pptx file

---

## Part 5: Tickets System Enhancement

### 5.1 Ticket Types
- **Escalation** - Customer issue escalation
- **Agent Request** - Internal agent requests
- **Customer Request** - Direct customer requests
- **Department Consultation** - Cross-department queries

### 5.2 Ticket Creation Form
All types include:
- Subject (required)
- Full Description (required)
- Priority (low/medium/high/urgent)
- Screenshot Upload (optional)

### 5.3 Role-Based Buttons
| Role | Buttons Available |
|------|-------------------|
| Agent, Trainee | Submit Ticket |
| Senior, Coach, TL+ | Submit Ticket, Assign Ticket |

### 5.4 Assign Ticket Feature
- Searchable dropdown of CRM names
- Assignment notification to assignee
- Tracking of assigned_by and assigned_at

---

## Part 6: Customer/Leads Database Integration

### 6.1 Leads Import Feature
- Bulk CSV/Excel import modal (similar to Knowledge Base)
- Map columns: student_id, name, phone, team, etc.

### 6.2 Customer Search Enhancement
- Auto-complete from leads database
- If profile incomplete, show "Edit Profile" button
- Pre-fill available data from leads database

---

## Part 7: AI Troubleshooting Agent

### Location: System Settings Page

**Feature:**
- "Run Troubleshooting" button
- AI analyzes recent console errors
- Identifies root cause
- Suggests fixes
- Provides system health status

**Implementation:**
- New component: `TroubleshootingPanel.tsx`
- Edge function: `system-troubleshoot`
- Uses Lovable AI for error analysis

---

## Part 8: AI Poster Design Integration

Integrate into 5-on-Talk Assist page:
- Add "Design Poster" option
- Use gemini-3-pro-image-preview for image generation
- Templates for learning plans, motivational content

---

## Part 9: Implementation Phases

### Phase 1: Database & Core Metrics (Priority)
1. Create new database tables for metrics snapshots
2. Implement SOP calculation formula
3. Update AgentMetricsView with new layout
4. Create DPR Report component

### Phase 2: Team Dashboard Updates
1. Update TeamPerformanceDashboard with DPR table
2. Rename Occupancy to Conformance
3. Add task completion integration
4. Add real-time status section

### Phase 3: Export Features
1. Create generate-excel-report edge function
2. Create generate-powerpoint-review edge function
3. Add export buttons to dashboard
4. Implement AI analysis prompts

### Phase 4: Tickets Enhancement
1. Add department_consultation ticket type
2. Add screenshot upload to ticket form
3. Implement Assign Ticket dialog
4. Add CRM name search for assignment

### Phase 5: Customer Database
1. Create leads import modal
2. Enhance CustomerSearch with autocomplete
3. Add incomplete profile detection

### Phase 6: AI Features
1. Add troubleshooting panel to Settings
2. Create system-troubleshoot edge function
3. Integrate poster design in 5-on-Talk Assist

---

## Technical Components to Create/Modify

### New Components:
- `src/components/dashboard/DPRReportTable.tsx`
- `src/components/dashboard/ConformanceDashboard.tsx`
- `src/components/dashboard/ExportReportsPanel.tsx`
- `src/components/dashboard/SOPBreakdownCard.tsx`
- `src/components/tickets/AssignTicketDialog.tsx`
- `src/components/tickets/ScreenshotUploader.tsx`
- `src/components/settings/TroubleshootingPanel.tsx`
- `src/components/live-call/LeadsImportModal.tsx`

### Modified Components:
- `src/pages/MetricsDashboard.tsx` - Restructure tabs and views
- `src/components/dashboard/AgentMetricsView.tsx` - New layout
- `src/components/dashboard/TeamPerformanceDashboard.tsx` - Add DPR
- `src/components/dashboard/OccupancyDashboard.tsx` - Rename to Conformance
- `src/components/dashboard/SmallTeamView.tsx` - Add DPR
- `src/pages/Tickets.tsx` - New types and assign feature
- `src/pages/SystemSettings.tsx` - Add troubleshooting
- `src/components/live-call/CustomerSearch.tsx` - Autocomplete

### New Edge Functions:
- `supabase/functions/generate-excel-report/index.ts`
- `supabase/functions/generate-powerpoint-review/index.ts`
- `supabase/functions/system-troubleshoot/index.ts`
- `supabase/functions/import-metrics-data/index.ts`

---

## Security Considerations

1. **RLS Policies** for new tables following existing hierarchy pattern
2. **Role-based access** for export features (TL+ only)
3. **Input validation** for all imports and forms
4. **Screenshot storage** using Supabase Storage with proper policies

---

## Connected Services Integration

### Miro Integration:
- Use for visual DPR board generation
- Link to existing coaching boards

### n8n Integration:
- Workflow automation for report generation
- Scheduled metric snapshots

### Notion Integration:
- Sync DPR reports to Notion workspace
- Knowledge base integration for policies



## Plan: Clickable KPI Cards with Detailed Breakdowns + Conversion Rate Fix

### What the user wants
1. **SOP Total Score card** — clicking it opens a dialog showing the full SOP breakdown (First Call, Absence, Class Interruption with totals, on-time counts, percentages, and the calculated SOP total score) matching the Excel report format
2. **Class Consumption card** — clicking it opens a dialog showing the full class consumption breakdown (Total Leads, class brackets like >=1, >=8, >=12 percentages) matching the Excel report format  
3. **Referrals card** — clicking it opens a dialog showing referral details (Leads Target, Leads Achieved, Paid Target, Paid Achieved)
4. **Conversion Rate** — should show `referral_paid_achieved / total_leads * 100` (paid over total leads achieved) per user

This applies to **all user views**: AgentMetricsView (agents), SmallTeamView (seniors/coaches), and TeamPerformanceDashboard (TL+/managers).

### Technical approach

**New component: `MetricDetailDialog.tsx`**
- A reusable dialog that accepts a `type` prop (`'sop' | 'class_consumption' | 'referrals'`) and an array of agent DPR data
- For **SOP**: shows a table with columns matching the SOP report — Agent Name, First Call Total, First Call On-Time, First Call %, Absence Total, Absence On-Time, Absence %, CI Total, CI On-Time, CI %, SOP Total Score
- For **Class Consumption**: shows Agent Name, Total Leads, >=1 %, >=8 %, >=12 %
- For **Referrals**: shows Agent Name, Leads Target, Leads Achieved, Paid Target, Paid Achieved, Conversion Rate
- Each shows a summary header with averages/totals

**Database schema**: The `dpr_reports` table already has `class_1_plus_pct`, `class_8_plus_pct`, `class_12_plus_pct`, `referral_paid_target`, `referral_paid_achieved` columns — no migration needed.

**Conversion Rate fix in DPRReportTable**: Change from `referral_leads_achieved / referral_leads_target` to `referral_paid_achieved / total_leads` (paid conversions over total leads).

### Files to modify

| File | Changes |
|------|---------|
| **New**: `src/components/dashboard/MetricDetailDialog.tsx` | Reusable dialog with SOP/Class/Referral breakdown tables |
| `src/components/dashboard/AgentMetricsView.tsx` | Make SOP, Class Consumption, and Referrals cards clickable; open dialog; fetch full DPR data for current user |
| `src/components/dashboard/TeamPerformanceDashboard.tsx` | Make the 3 KPI cards clickable; open dialog with team data |
| `src/components/dashboard/SmallTeamView.tsx` | Make KPI cards clickable; open dialog with small team data |
| `src/components/dashboard/DPRReportTable.tsx` | Fix Conv. Rate formula to `paid_achieved / total_leads` |

### MetricDetailDialog structure

```text
┌─────────────────────────────────────────────┐
│  SOP Performance Breakdown          [X]     │
│  ─────────────────────────────────────────  │
│  Summary: Avg FC: 92% | Avg Abs: 88% | ... │
│  ┌─────────────────────────────────────────┐│
│  │ Agent │ FC Tot │ FC OT │ FC% │ ... │ SOP││
│  │ Name1 │   12   │  11   │ 92% │ ... │ 89 ││
│  │ Name2 │   10   │   8   │ 80% │ ... │ 72 ││
│  └─────────────────────────────────────────┘│
│  Formula explanation at bottom              │
└─────────────────────────────────────────────┘
```

### Conversion Rate formula
Current: `referral_leads_achieved / referral_leads_target`
New: `referral_paid_achieved / total_leads * 100` (paid over total leads)


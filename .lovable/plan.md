

## Plan: Redesign DPR Report with Clickable Metric Squares and Rank Column

### Summary

Replace the current DPR table's SOP breakdown columns (FC/ABS/CI) with just SOP Total Score + Conversion Rate. Replace "Weighted KPI" column with "Rank" (1st-11th based on weighted KPI score). Add an IUR metric square. Clicking any metric square (Class Consumption, SOPs, Referrals, IUR) replaces the DPR view with the full report breakdown matching the uploaded Excel formats. A "Back to DPR" button returns to the main view.

### Excel Report Column Structures (from uploaded files)

**Class Consumption**: Team, CM, Total Leads, 0, >=1%, >=2%, >=3%, >=4%, >=5%, >=6%, >=7%, >=8%, >=9%, >=10%, >=11%, >=12%

**SOPs**: Group, Agent Name, First Call (Total/On-Time%/Timeout%), IUR Feedback (Total/On-Time%/Timeout%), IUR Invitation (Total/On-Time%/Timeout%), Monthly Service 1-7 (Total/On-Time%/Timeout%), Monthly Service 12+ (Total/On-Time%/Timeout%), Monthly Service 8-11 (Total/On-Time%/Timeout%), Service Warning Absence (Total/On-Time%/Timeout%), Service Warning CI (Total/On-Time%/Timeout%), Total SOPs, Average On-Time %, Rank in Team

**Referrals**: Team, CM Name, Leads Target, Paid Target, Leads Ach., Paid Ach., Leads Gap, Paid Gap

**IUR (Sheet 1 - Achievement)**: org_name, useraccount, Total students, Booked students, Booked rate, Attended students, Attended rate, Coverage rate, Total classes, Booked classes, Class Booked rate, Attended classes, Class Attended rate, Absent classes, **Class Coverage rate** (this is the IUR % for DPR)

**IUR (Sheet 2 - Unit Assignments)**: group_name, user_name, IUR_level, IUR_unit, user_id, overall_booking_status, IUR_create_date (reflects in My Customers table)

### Changes

#### 1. `DPRReportTable.tsx` - Simplify columns + add Rank
- **Remove** SOP FC, SOP ABS, SOP CI columns
- **Keep**: Agent, IUR %, Class 12+%, Conv. Rate, Referrals, SOP Total Score, Quality
- **Replace** "Weighted KPI" column with **"Rank"** (computed by sorting all agents by weighted KPI descending, assigning 1st through Nth)
- Rank displayed as ordinal: "1st", "2nd", "3rd", etc.

#### 2. `AgentMetricsView.tsx` - Add IUR square + view switching
- Add state `activeReportView: 'dpr' | 'class_consumption' | 'sop' | 'referrals' | 'iur'`
- Add an **IUR metric card** alongside existing squares
- When any square is clicked, instead of opening a dialog, switch the view below to show the full report breakdown inline (replacing the DPR table)
- Add a "Back to DPR" button when viewing a sub-report
- Remove the `MetricDetailDialog` usage (no more dialog, replaced by inline view)

#### 3. `MetricDetailDialog.tsx` - Expand with full report tables
- Add `'iur'` to the `MetricType` union
- Update **ClassConsumptionTable** to show ALL columns from the Excel: 0%, >=1% through >=12% (not just 1+, 8+, 12+)
- Update **SOPTable** to show ALL SOP categories from the Excel: First Call, IUR Feedback, IUR Invitation, Monthly Service 1-7, Monthly Service 8-11, Monthly Service 12+, Absence, CI, Total SOPs, Avg On-Time%, Rank in Team
- Update **ReferralsTable** to add Leads Gap and Paid Gap columns
- Add **IURTable** showing: Agent, Total Students, Booked Students, Booked Rate, Attended Students, Attended Rate, Coverage Rate, Total Classes, Booked Classes, Class Booked Rate, Attended Classes, Class Attended Rate, Absent Classes, **Class Coverage Rate**
- Export these table components so they can be used inline (not just in dialog)

#### 4. Database - Add new columns for full report data
- Add columns to `dpr_reports` for the additional class consumption brackets (>=1% through >=11%), and the full SOP breakdown categories (IUR Feedback, IUR Invitation, Monthly Service 1-7, Monthly Service 8-11, Monthly Service 12+)
- Add IUR detail columns: `iur_total_students`, `iur_booked_students`, `iur_booked_rate`, `iur_attended_students`, `iur_attended_rate`, `iur_coverage_rate`, `iur_total_classes`, `iur_booked_classes`, `iur_class_booked_rate`, `iur_attended_classes`, `iur_class_attended_rate`, `iur_absent_classes`, `iur_class_coverage_rate`
- Add full SOP columns: `sop_iur_feedback_total`, `sop_iur_feedback_pct`, `sop_iur_invitation_total`, `sop_iur_invitation_pct`, `sop_monthly_1_7_total`, `sop_monthly_1_7_pct`, `sop_monthly_8_11_total`, `sop_monthly_8_11_pct`, `sop_monthly_12_plus_total`, `sop_monthly_12_plus_pct`, `sop_avg_ontime_pct`, `sop_rank_in_team`
- Add class consumption: `class_0_pct`, `class_2_plus_pct`, `class_3_plus_pct`, `class_4_plus_pct`, `class_5_plus_pct`, `class_6_plus_pct`, `class_7_plus_pct`, `class_9_plus_pct`, `class_10_plus_pct`, `class_11_plus_pct`
- Add referral gaps: `referral_leads_gap`, `referral_paid_gap`

#### 5. `useMetricsImport.ts` / `MetricsExcelImporter.tsx` - Update importers
- Update class consumption importer to parse all bracket columns (0 through >=12%)
- Update SOP importer to parse all SOP categories from the full Excel format
- Update IUR importer to parse Sheet 1 (achievement with Class Coverage Rate) and Sheet 2 (unit assignments → update customers table)
- Update referral importer to include gap columns

#### 6. `DPRRecord` interface - Expand
- Add all the new fields to support the full report views

### Files to Create/Modify

| File | Action |
|------|--------|
| Database migration | Add ~30 new columns to `dpr_reports` |
| `src/components/dashboard/DPRReportTable.tsx` | Remove SOP breakdown cols, add Rank |
| `src/components/dashboard/AgentMetricsView.tsx` | Add IUR square, inline view switching |
| `src/components/dashboard/MetricDetailDialog.tsx` | Add IUR table, expand all tables to match Excel, export inline components |
| `src/hooks/useMetricsImport.ts` | Parse all new columns from Excel files |
| `src/components/dashboard/MetricsExcelImporter.tsx` | Support IUR sheet 2 → customers |


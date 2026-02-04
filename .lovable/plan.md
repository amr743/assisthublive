
# Comprehensive System Enhancement Plan

## Overview
This plan addresses 18 major feature requests covering AI transcription/analysis enhancements, role-based access controls, ticket management, leads database integration, productivity tracking, admin capabilities, and bilingual support.

---

## Part 1: Enhanced Live Transcription AI (Multi-Language Support)

### Current State
- `transcribe-call` edge function uses Gemini with basic transcription
- No language-specific handling for Egyptian Arabic, Saudi Arabic, or English

### Implementation

**Task 1.1: Update `transcribe-call` Edge Function**
- Modify system prompt to explicitly handle:
  - Egyptian Arabic (عامية مصرية)
  - Saudi Arabic (لهجة سعودية)
  - English (Standard/Business)
- Add auto-language detection in the prompt
- Return detected language alongside transcription

**Task 1.2: Update `generate-call-remark` Edge Function**
- Enhance AI prompt to:
  - Understand phrases in all three dialects
  - Generate structured 5-line summary covering:
    1. Call concern/issue
    2. Options provided by agent
    3. Resolution offered
    4. Customer response
    5. Next steps/follow-up
- Output format: `CONCERN | OPTIONS | RESOLUTION | OUTCOME | FOLLOW-UP`

---

## Part 2: Enhanced AI Auditor (Monitor Page)

### Current State
- `analyze-call-quality` has comprehensive quality guidelines
- Screenshot audit via `audit-remark-screenshot` exists
- Quality scorecard is manual

### Implementation

**Task 2.1: Update Audio Analysis in `analyze-call-quality`**
- Add multi-language support (Egyptian Arabic, Saudi Arabic, English)
- Enhance NLP signals detection for Arabic phrases
- Generate automatic quality score based on 51Talk guidelines

**Task 2.2: Update `audit-remark-screenshot` Edge Function**
- Add multi-language OCR support for Arabic text
- Generate compliance analysis against quality guidelines

**Task 2.3: Auto-Score Quality Scorecard**
- When AI analysis completes, automatically:
  - Populate scorecard items based on analysis
  - Calculate weighted score
  - Store in `call_audits.ai_analysis` and `call_audits.overall_score`
- Add "AI Audit Score" display that syncs to scorecard in real-time

**Task 2.4: Generate Call Analysis Report**
- New edge function: `generate-audit-report`
- Output structured report including:
  - CARE sequence compliance
  - Soft skills evaluation
  - Process compliance check
  - SLA flags
  - Coaching recommendations
- Save to `ai_generated_reports` table

---

## Part 3: Conformance Tab - Productivity Tracking

### Current State
- ConformanceDashboard shows task completion rate
- No tracking of on-time vs. rescheduled tasks

### Implementation

**Task 3.1: Update `fetchTaskConformance` in ConformanceDashboard**
Add metrics:
- `tasks_on_time`: Completed within scheduled time
- `tasks_rescheduled`: Rolled over to next day (`rolled_from_date IS NOT NULL`)
- `productivity_score`: `(tasks_on_time / tasks_total) * 100`

**Task 3.2: Add Productivity Metrics Section**
- On-time completion rate chart
- Rescheduled tasks count
- Average delay for late tasks

---

## Part 4: Coaching Hub - Role-Based Tab Access

### Current State
- Tab config shows `small-team` for seniors/coaches
- Agents see `my-tickets` only

### Implementation

**Task 4.1: Update CoachingHub Tab Configuration**
Change from:
```javascript
if (isSeniorOrCoach) {
  return [
    { value: 'my-tickets', ... },
    { value: 'small-team', ... },  // REMOVE for agents
  ];
}
```
To:
- **Agents/Trainees**: Only "My Coaching Hub" (coaching assigned TO them)
- **Senior Agents/Coaches**: 
  - "My Coaching Hub" (coaching assigned to them)
  - "Team Coaching Hub" (coaching they submitted to their small team)

**Task 4.2: Adjust Query Logic**
- "My Coaching Hub": `agent_id = user.id` (I am being coached)
- "Team Coaching Hub": `created_by = user.id` (I created coaching for others)

---

## Part 5: Tickets - View & Action Functionality

### Current State
- View button exists but does nothing
- No ticket detail dialog

### Implementation

**Task 5.1: Create `TicketDetailDialog` Component**
Features:
- Display full ticket details (subject, description, type, priority, status, timestamps)
- Remarks section - each viewer can add remarks with timestamp
- Screenshot viewer (if attached)
- Activity log showing all status changes

**Task 5.2: Add Action Buttons**
At bottom of dialog, 3 buttons:
1. **Change Status**: Dropdown to select `open → in_progress → resolved → closed`
2. **Assign**: Opens user selector to reassign ticket
3. **Submit**: Saves changes and closes dialog

**Task 5.3: Add `ticket_remarks` Table**
```sql
CREATE TABLE ticket_remarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid REFERENCES tickets(id),
  user_id uuid REFERENCES auth.users(id),
  remark_text text NOT NULL,
  created_at timestamptz DEFAULT now()
);
```

---

## Part 6: Generate Credentials - Show Password & Instructions

### Current State
- Shows success message with masked email
- Does not show temporary password

### Implementation

**Task 6.1: Update CreateCredentialsDialog Success State**
After credential creation:
- Display temporary password in a copyable field
- Show instructions:
  1. "Login with CRM Name and this temporary password"
  2. "You will receive an OTP to your email"
  3. "After verification, you must set a new password"
- Add "Copy Password" button
- Add "Copy All Instructions" button for sharing

**Task 6.2: Update Edge Function Response**
Modify `create-user-credentials` to return:
```json
{
  "success": true,
  "maskedEmail": "a***@gmail.com",
  "temporaryPassword": "TempPass123!",
  "crmName": "john.doe"
}
```

---

## Part 7: Admin Delete Capabilities

### Current State
- No delete functionality for tickets, users, or audios

### Implementation

**Task 7.1: Add Delete Actions to Admin Dashboard**
- Delete ticket: Soft delete with `status = 'deleted'`
- Delete user: Archive profile with `is_active = false`
- Delete audio/audit: Remove from storage + database

**Task 7.2: Add Admin Delete Buttons**
In relevant pages (Tickets, RoleOverview, AuditHistory):
- Show delete button only for `role === 'admin'`
- Require confirmation dialog
- Log deletion in audit trail

**Task 7.3: Create `admin_audit_log` Table**
Track all admin delete actions for compliance.

---

## Part 8: Team Profile Management

### Current State
- Teams exist but no UI to manage team members

### Implementation

**Task 8.1: Add "Team Profile" Tab to RoleOverview**
New tab for Admin/TL:
- View team members list
- Add member to team (search by CRM name)
- Remove member from team
- Set team leader
- View team statistics

**Task 8.2: Create Team Management UI**
- Team selector dropdown
- Member list with drag-drop reordering
- Bulk operations (move multiple members)

---

## Part 9: Leads Database Integration

### Analyzed Excel Structure (leads_database-2.xlsx)
Based on similar files, expected columns:
- Student ID
- Student Name
- CM Name (CRM Name)
- Team
- Class Consumption (this month)
- Pool Category (0-8+)
- Follow-up Status
- Last Contact Date

### Implementation

**Task 9.1: Create `leads_database` Table**
```sql
CREATE TABLE leads_database (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id text UNIQUE NOT NULL,
  student_name text,
  cm_name text, -- Links to profiles.crm_name
  team_name text,
  class_consumption_pct numeric,
  pool_category text,
  follow_up_status text,
  last_contact_date date,
  import_date date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);
```

**Task 9.2: Add Leads Import to SharePoint Database**
- New category: "Leads Database"
- Import UI similar to MetricsExcelImporter
- Daily upload capability (Excel/CSV)
- Match `cm_name` to `profiles.crm_name`

**Task 9.3: Integrate with Customer Profiles**
- When viewing customer profile, fetch matching lead by `student_id`
- Display class consumption percentage
- Show pool category
- Display in CustomerProfileCard

**Task 9.4: Integrate with Planner**
AI planner enhancements:
- When generating tasks, analyze leads database for user's CRM
- Prioritize customers by pool category
- Include class consumption in task description
- Match follow-up schedules with leads data

**Task 9.5: Team Leader Task Queue View**
New component in Planner:
- Show all team members' task queues
- Breakdown by pool category
- Filter by agent/senior/coach
- View which customers are assigned to which agent

---

## Part 10: SharePoint Database - Admin Only Access

### Current State
- Accessible to: Admin, Trainer, Quality, Reporting, RTA

### Implementation

**Task 10.1: Update `AppSidebar.tsx`**
Change:
```javascript
'sharepoint-database': ['admin', 'trainer', 'quality', 'reporting_team', 'realtime_analyst'],
```
To:
```javascript
'sharepoint-database': ['admin'],
```

**Task 10.2: Update SharePointDatabase.tsx**
- Remove role-based partial access
- All functionality available only to Admin

---

## Part 11: Settings Tab - Active Functionality

### Current State
- Settings has switches but they don't persist changes

### Implementation

**Task 11.1: Create `user_settings` Table**
```sql
CREATE TABLE user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id),
  email_notifications boolean DEFAULT true,
  push_notifications boolean DEFAULT true,
  sound_alerts boolean DEFAULT false,
  two_factor_enabled boolean DEFAULT false,
  session_timeout_enabled boolean DEFAULT true,
  dark_mode boolean DEFAULT false,
  compact_view boolean DEFAULT false,
  language text DEFAULT 'en',
  timezone text DEFAULT 'UTC+8',
  updated_at timestamptz DEFAULT now()
);
```

**Task 11.2: Update SystemSettings.tsx**
- Fetch user settings on load
- Save changes to database
- Apply settings in real-time

---

## Part 12: Background Operations Persistence

### Current State
- Operations stop when navigating away

### Implementation

**Task 12.1: Create Operation State Management**
- Add `useBackgroundOperations` hook
- Store active operations in context/state
- Operations tracked:
  - Audio recording
  - AI analysis
  - File uploads
  - Report generation

**Task 12.2: Implement Operation Registry**
```typescript
interface BackgroundOperation {
  id: string;
  type: 'recording' | 'analysis' | 'upload' | 'generation';
  status: 'running' | 'completed' | 'failed';
  progress: number;
  data: any;
}
```

**Task 12.3: Add Global Operation Indicator**
- Show in header/sidebar when operations are running
- Click to view operation status
- Allow cancellation where appropriate

---

## Part 13: Bilingual Support (English & Chinese)

### Current State
- LanguageToggle component exists but limited implementation
- AI responds in English only

### Implementation

**Task 13.1: Create Translation System**
- Add `translations/en.json` and `translations/zh.json`
- Create `useTranslation` hook
- Key UI elements translated:
  - Navigation labels
  - Button text
  - Form labels
  - Status messages

**Task 13.2: Update AI Prompts**
- AI agents analyze in: Egyptian Arabic, Saudi Arabic, English
- AI responds in: User's selected UI language (English/Chinese)
- Transcription preserves original language

---

## Part 14: My Game Plan Tab Enhancement

### Current State
- Shows tasks for current user

### Implementation

**Task 14.1: Enhance Task Display**
- Show pool category breakdown
- Display customer class consumption %
- Highlight which customers to call during each interval
- Integrate follow-up data from customer profiles

**Task 14.2: Add Customer Recommendations**
Based on leads database:
- Sort tasks by priority (low consumption = high priority)
- Show pool distribution visualization
- Link directly to customer profile

---

## Database Schema Summary

### New Tables
1. `ticket_remarks` - Store remarks on tickets
2. `leads_database` - Daily imported leads data
3. `user_settings` - User preferences
4. `admin_audit_log` - Admin action tracking

### Modified Tables
1. `tickets` - Add `deleted_at` for soft delete
2. `profiles` - Add `is_active` column
3. `customers` - Add `class_consumption_pct`, `pool_category` from leads

---

## Files to Create/Modify

### New Files
1. `src/components/tickets/TicketDetailDialog.tsx`
2. `src/components/tickets/TicketRemarks.tsx`
3. `src/components/role-overview/TeamProfileManager.tsx`
4. `src/components/sharepoint/LeadsImporter.tsx`
5. `src/hooks/useBackgroundOperations.ts`
6. `src/hooks/useTranslation.ts`
7. `src/translations/en.json`
8. `src/translations/zh.json`
9. `supabase/functions/generate-audit-report/index.ts`

### Modified Files
1. `supabase/functions/transcribe-call/index.ts` - Multi-language
2. `supabase/functions/generate-call-remark/index.ts` - 5-line format
3. `supabase/functions/analyze-call-quality/index.ts` - Arabic support
4. `supabase/functions/audit-remark-screenshot/index.ts` - Arabic OCR
5. `supabase/functions/create-user-credentials/index.ts` - Return password
6. `src/components/dashboard/ConformanceDashboard.tsx` - Productivity
7. `src/pages/CoachingHub.tsx` - Role-based tabs
8. `src/pages/Tickets.tsx` - View dialog
9. `src/components/role-overview/CreateCredentialsDialog.tsx` - Show password
10. `src/pages/RoleOverview.tsx` - Team profile tab
11. `src/pages/SharePointDatabase.tsx` - Leads category + Admin only
12. `src/components/layout/AppSidebar.tsx` - Admin-only SharePoint
13. `src/pages/SystemSettings.tsx` - Persistent settings
14. `src/pages/Planner.tsx` - Leads integration
15. `src/pages/CustomerProfile.tsx` - Class consumption display

---

## Implementation Priority Order

### Phase 1 - Critical Features (Day 1-2)
1. Multi-language transcription
2. Enhanced AI remark (5-line summary)
3. Tickets View & Actions
4. SharePoint Admin-only access
5. Generate credentials - show password

### Phase 2 - Core Features (Day 3-4)
1. Leads database import & integration
2. Coaching Hub role-based tabs
3. Conformance productivity tracking
4. Admin delete capabilities

### Phase 3 - Enhancement Features (Day 5-6)
1. Team profile management
2. Settings persistence
3. Background operations
4. AI audit report generation

### Phase 4 - Polish (Day 7)
1. Bilingual support (EN/ZH)
2. Customer profile leads integration
3. Planner leads integration
4. Testing & validation

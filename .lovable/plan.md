
# Comprehensive Platform Update Plan

## Overview

This plan covers multiple interconnected features: Excel data import, UI fixes, role-based view updates, a new Home page design, and building out the remaining tab pages.

---

## Part 1: Excel Data Import Functionality

### Data Structure Analysis

From the uploaded Excel files:

**CLASS_CONSUMPTION.xlsx columns:**
- Team, CM (Agent Name), Total Leads
- Class percentages: >=1%, >=8%, >=12% (key KPIs)

**SOPs.xlsx columns:**
- Agent Name, Group
- First Call Total & On-Time %
- Service Warning - Absence Total & On-Time %
- Service Warning - Class Interruption Total & On-Time %
- Total SOPs, Average On-Time %

**referrals.xlsx columns:**
- Team, CM Name
- Leads Target, Paid Target
- Leads Achieved, Paid Achieved
- Leads Gap, Paid Gap

### Database Schema Updates

```sql
-- Add new columns to agent_metrics for Excel import
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS total_leads integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS class_1_plus_pct numeric DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS class_8_plus_pct numeric DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS class_12_plus_pct numeric DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_first_call_total integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_first_call_ontime_pct numeric DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_absence_total integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_absence_ontime_pct numeric DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_class_interruption_total integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_class_interruption_ontime_pct numeric DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_total integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS sop_avg_ontime_pct numeric DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS referral_leads_target integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS referral_leads_achieved integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS referral_paid_target integer DEFAULT 0;
ALTER TABLE agent_metrics ADD COLUMN IF NOT EXISTS referral_paid_achieved integer DEFAULT 0;
```

### Import Edge Function

Create `import-agent-metrics` edge function that:
1. Accepts Excel file upload (using SheetJS library)
2. Parses rows and maps columns to database fields
3. Matches agent names to user profiles
4. Upserts into agent_metrics table

### Frontend Import Component

Create `ExcelImportDialog.tsx` with:
- File upload dropzone
- Preview of parsed data
- Column mapping validation
- Import progress indicator

---

## Part 2: UI Fixes

### A. Sidebar Font Color Fix

**Problem:** Sidebar text is not visible

**Solution:** Update `src/index.css`:
```css
/* Light mode sidebar */
--sidebar-foreground: 210 40% 98%; /* Change from dark to light text */

/* Ensure contrast in both themes */
.dark {
  --sidebar-foreground: 210 40% 98%; /* Keep light text on dark background */
}
```

Also update `AppSidebar.tsx` nav link classes:
```tsx
className="flex items-center gap-3 px-3 py-2 rounded-md text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
```

### B. Remove Customer Feedback Access from Senior/Coach

Update `tabPermissions` in `AppSidebar.tsx`:
```tsx
'customer-feedback': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
// Removed: 'senior_agent', 'coach'
```

---

## Part 3: Senior Agent & Coach Interface Updates

### "My Performance" Page

The My Performance page for Senior Agent and Coach should show the same structure as the basic agent view:
- Class Consumption (Total Leads, 1+%, 8+%, 12+%)
- Quality Score (average from monitored calls)
- Referrals (Target vs Achieved for Leads and Paid)
- SOPs breakdown:
  - First Call (Total & On-Time %)
  - Service Warning - Absence (Total & On-Time %)
  - Service Warning - Class Interruption (Total & On-Time %)
  - Total SOPs & Average On-Time %

Update `AgentMetricsView.tsx` to display all these metrics.

---

## Part 4: Home Page Redesign

### Rename Dashboard to Home

**AppSidebar.tsx change:**
```tsx
{ title: 'Home', url: '/', icon: Home, slug: 'dashboard' },
```

### New Home Page Content Structure

```text
 Home
 ────────────────────────────────────────────────────────
 
  RANKINGS                          ACTIVE TASKS
  ┌─────────────────────┐           ┌─────────────────────┐
  │ Floor Rank: #12     │           │ Current Task:       │
  │ Big Team Rank: #5   │           │ "Follow up on       │
  │ Small Team Rank: #2 │           │  pending leads"     │
  └─────────────────────┘           │ Assigned by: TL     │
                                    │ Due: 2:00 PM        │
                                    └─────────────────────┘
  
  LAST CUSTOMER INTERACTION         IMPORTANT NEWS
  ┌─────────────────────┐           ┌─────────────────────┐
  │ Customer: John D.   │           │ [NEW] App Update    │
  │ Date: Today 10:30AM │           │ Posted by Trainer   │
  │ Type: Service Call  │           │ 2 hours ago         │
  │ Status: Resolved    │           │                     │
  └─────────────────────┘           │ [INFO] Policy Change│
                                    │ Posted by Admin     │
                                    └─────────────────────┘
```

### Database: News/Announcements Table

```sql
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text DEFAULT 'info', -- 'new', 'info', 'urgent'
  created_by uuid REFERENCES profiles(user_id),
  created_at timestamptz DEFAULT now(),
  is_active boolean DEFAULT true
);

-- RLS: Trainers and Admins can create, everyone can read
```

### Database: Tasks Table

```sql
CREATE TABLE public.agent_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES profiles(user_id),
  assigned_by uuid REFERENCES profiles(user_id),
  title text NOT NULL,
  description text,
  due_at timestamptz,
  status text DEFAULT 'pending', -- 'pending', 'in_progress', 'completed'
  created_at timestamptz DEFAULT now()
);
```

### Home Page Components

Create new components:
- `src/components/home/RankingCard.tsx` - Display floor/big team/small team rankings
- `src/components/home/ActiveTaskCard.tsx` - Show current assigned task
- `src/components/home/LastInteractionCard.tsx` - Last customer interaction
- `src/components/home/AnnouncementsPanel.tsx` - Important news from trainers/admins

Update `src/pages/Dashboard.tsx` (rename to Home.tsx):
- Replace current content with new layout
- Fetch rankings from agent_metrics
- Fetch latest task from agent_tasks
- Fetch last call from calls table
- Fetch announcements from announcements table

---

## Part 5: Remaining Tab Pages

### A. Coaching Hub (Update)

Current implementation exists but needs enhancements:
- Add role-based views (agents see their tickets, coaches see tickets they created)
- Add acknowledgment button that marks ticket as "reviewed"
- Track coaching completion for Leadership Dashboard

### B. Tickets Page

Ticket types to support:
1. **Escalation Tickets** - Customer issues escalated to higher authority
2. **Request Tickets** - Agent requests (IT support, schedule change, etc.)
3. **Customer Request Tickets** - Tickets on behalf of customers

**Database:** Already has `tickets` table, enhance with:
```sql
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS ticket_type text NOT NULL DEFAULT 'escalation';
-- Types: 'escalation', 'agent_request', 'customer_request'
```

**Features:**
- Filter by ticket type
- Status tracking (Open, In Progress, Resolved)
- Priority levels (High, Medium, Low)
- Integration with agent_metrics for tracking

### C. Audit History Page

Features:
- List of all audits (from call_audits table)
- Filter by date range, agent, score range
- Export functionality
- Role-based filtering (agents see their audits, managers see team audits)

### D. Customer Feedback Page

**Access:** Only managers (Admin, BLM, OM, TL, Reporting, L&D, Trainer, Quality)

Features:
- CSAT survey results display
- NPS tracking
- Feedback trends over time
- Integration with Leadership Dashboard for CSAT metric

**Database:**
```sql
CREATE TABLE public.customer_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customers(id),
  call_id uuid REFERENCES calls(id),
  agent_id uuid REFERENCES profiles(user_id),
  rating integer CHECK (rating >= 1 AND rating <= 5),
  nps_score integer CHECK (nps_score >= 0 AND nps_score <= 10),
  feedback_text text,
  created_at timestamptz DEFAULT now()
);
```

### E. Knowledge Base Page

Features:
- Article management (create, edit, view)
- Category organization (Getting Started, Call Handling, Troubleshooting)
- Search functionality
- Role-based editing (Trainers/Admins can create, all can view)

**Database:**
```sql
CREATE TABLE public.knowledge_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text NOT NULL,
  tags jsonb DEFAULT '[]',
  created_by uuid REFERENCES profiles(user_id),
  updated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  is_published boolean DEFAULT false
);
```

---

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| `supabase/migrations/...` | CREATE | New tables & schema updates |
| `supabase/functions/import-agent-metrics/index.ts` | CREATE | Excel import handler |
| `src/index.css` | UPDATE | Fix sidebar colors |
| `src/components/layout/AppSidebar.tsx` | UPDATE | Rename Dashboard, fix permissions |
| `src/pages/Dashboard.tsx` | REWRITE | New Home page design |
| `src/components/home/RankingCard.tsx` | CREATE | Rankings display |
| `src/components/home/ActiveTaskCard.tsx` | CREATE | Task display |
| `src/components/home/LastInteractionCard.tsx` | CREATE | Last call display |
| `src/components/home/AnnouncementsPanel.tsx` | CREATE | News display |
| `src/components/dashboard/AgentMetricsView.tsx` | UPDATE | Full KPI display |
| `src/components/dashboard/ExcelImportDialog.tsx` | CREATE | Import UI |
| `src/pages/Tickets.tsx` | REWRITE | Full ticket system |
| `src/pages/AuditHistory.tsx` | REWRITE | Audit list with filters |
| `src/pages/CustomerFeedback.tsx` | REWRITE | CSAT/NPS dashboard |
| `src/pages/KnowledgeBase.tsx` | REWRITE | Article management |
| `src/pages/CoachingHub.tsx` | UPDATE | Add acknowledgment |

---

## Implementation Order

1. Database migration (all new tables and columns)
2. Fix sidebar font colors
3. Update tab permissions (remove Customer Feedback from Senior/Coach)
4. Rename Dashboard to Home and rebuild page
5. Update AgentMetricsView with full KPIs
6. Create Excel import functionality
7. Build Tickets page
8. Build Audit History page
9. Build Customer Feedback page
10. Build Knowledge Base page
11. Update Coaching Hub with acknowledgment
12. Test all role-based views

---

## SOP Score Calculation Logic

Based on the provided Excel structure, the total SOP score is calculated as:

```text
Average On-Time % = (
  First Call On-Time % +
  Service Warning Absence On-Time % +
  Service Warning Class Interruption On-Time %
) / 3

Display format:
- First Call: 45 tasks, 92% on-time
- Absence Warning: 128 tasks, 95% on-time
- Class Interruption: 144 tasks, 98% on-time
- TOTAL: 317 tasks, 95% avg on-time
```

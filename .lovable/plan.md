
# Comprehensive Platform Integration & Enhancement Plan

## Overview

This plan covers extensive updates to integrate role-based access controls, AI-powered features, 51Talk branding, and complete tab functionality across the entire platform.

---

## Part 1: Universal Access Control Rule

### Core Hierarchy Principle

Every tab must follow this access hierarchy:

| Role | Data Scope |
|------|------------|
| Agent / Trainee | Own data only |
| Senior Agent / Coach | Own data + Small team data (2 tabs) |
| Trainer | Own trainees only |
| Team Leader | Entire team (big team) |
| Quality | Entire floor |
| Operation Manager | Business unit (their TLs' teams) |
| Business Line Manager / Admin | Entire floor / All data |

### Database Function Enhancement

Create `get_team_hierarchy_members` function:
```sql
CREATE OR REPLACE FUNCTION public.get_team_hierarchy_members(_user_id uuid, _role app_role)
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  -- Returns user_ids this person can see based on their role
  SELECT CASE 
    WHEN _role = 'agent' OR _role = 'trainee' THEN _user_id
    WHEN _role IN ('senior_agent', 'coach') THEN 
      (SELECT user_id FROM profiles WHERE team_id = get_user_team_id(_user_id))
    WHEN _role = 'trainer' THEN 
      (SELECT user_id FROM profiles p JOIN user_roles ur ON p.user_id = ur.user_id WHERE ur.role = 'trainee')
    WHEN _role = 'team_leader' THEN 
      (SELECT user_id FROM profiles WHERE team_id IN (SELECT id FROM teams WHERE leader_id = _user_id))
    WHEN _role = 'quality' THEN (SELECT user_id FROM profiles)
    WHEN _role = 'operation_manager' THEN 
      (SELECT user_id FROM profiles WHERE team_id IN (
        SELECT id FROM teams WHERE leader_id IN (SELECT user_id FROM profiles WHERE team_id = get_user_team_id(_user_id))
      ))
    ELSE (SELECT user_id FROM profiles)
  END
$$;
```

---

## Part 2: Coaching Hub Integration

### Requirements
- Integrate with Monitor tab (coaching tickets created from audits)
- Role-based views per hierarchy
- Seniors/Coaches get 2 tabs: "My Tickets" + "Small Team Tickets"

### Database Changes
```sql
-- Add small_team_id to profiles for Senior/Coach assignments
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS small_team_id uuid REFERENCES teams(id);

-- Add trainee tracking
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS trainer_id uuid REFERENCES profiles(user_id);
```

### Component Updates

**CoachingHub.tsx restructured tabs:**

| Role | Tab 1 | Tab 2 |
|------|-------|-------|
| Agent / Trainee | My Coaching Tickets | - |
| Senior / Coach | My Coaching Tickets | Small Team Coaching |
| Trainer | Trainee Coaching Tickets | - |
| Team Leader | Team Coaching Overview | - |
| Quality | Floor Coaching Overview | - |
| Op Manager+ | Business Unit Overview | - |

### Data Fetching Logic
```typescript
const fetchCoachingTickets = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (role === 'agent' || role === 'trainee') {
    // Own tickets only
    return supabase.from('coaching_tickets').select('*').eq('agent_id', user.id);
  }
  
  if (role === 'senior_agent' || role === 'coach') {
    // Use RPC to get small team members
    return supabase.rpc('get_small_team_coaching_tickets', { _user_id: user.id });
  }
  
  // ... similar patterns for other roles
};
```

---

## Part 3: Tickets Tab Transformation

### Tab Naming by Role
- **Agents**: "My Requests" (not "Tickets")
- **All Others**: "Tickets"

### Ticket Status Change Rules

| Role | Can Change Status Of |
|------|---------------------|
| Agent | Customer-related tickets only (assigned to self) |
| Senior / Coach | Tickets assigned to them by TL |
| Team Leader+ | Any ticket in their scope |

### New Feature: Ticket Assignment (TL+)

Add `assigned_to` field to tickets table:
```sql
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES profiles(user_id);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_by uuid REFERENCES profiles(user_id);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assigned_at timestamptz;
```

### Component Updates

**Tickets.tsx:**
- Dynamic page title based on role
- Add assignment modal for TL+
- Filter assigned tickets for Seniors/Coaches
- Status change restrictions based on role and ticket type

```typescript
const canChangeStatus = (ticket: Ticket) => {
  if (isManagement) return true;
  if (role === 'agent') return ticket.ticket_type === 'customer_request' && ticket.submitted_by === user.id;
  if (['senior_agent', 'coach'].includes(role)) return ticket.assigned_to === user.id;
  return false;
};
```

---

## Part 4: Customer Feedback - AI Analysis Hub

### Access Control
- **Has Access**: Team Leader, Quality, Trainer, Operation Manager, Business Line Manager, Admin, Reporting Team, L&D Management
- **No Access**: Agent, Senior Agent, Coach, Trainee

### Core Functionality

#### AI Analysis Engine
Create `analyze-customer-sentiment` edge function that:
1. Analyzes call transcripts for frustration/aggravation signals
2. Extracts customer feedback from their exact words
3. Identifies dissatisfaction root causes
4. Compiles per-customer reports
5. Generates recommendations

#### AI Prompt for Sentiment Analysis
```text
You are an AI Customer Sentiment Analyst for 51Talk Adult LOB.

ANALYSIS OBJECTIVES:
1. Identify frustrated/aggravated customer moments
2. Extract exact customer words showing dissatisfaction
3. Categorize root causes (Service, Technical, Teacher, Pricing, Platform)
4. Detect satisfaction signals and improvements
5. Generate actionable recommendations

OUTPUT FORMAT:
{
  "customer_id": "...",
  "call_analysis": {
    "frustration_moments": [
      {"timestamp": "...", "customer_words": "...", "severity": "high/medium/low"}
    ],
    "dissatisfaction_reasons": ["..."],
    "root_causes": [
      {"category": "...", "description": "...", "frequency": "..."}
    ],
    "positive_signals": ["..."],
    "recommendations": [
      {"action": "...", "priority": "...", "expected_impact": "..."}
    ]
  }
}
```

#### Report Generation Features
- Export as PowerPoint presentation (case studies)
- Root cause percentage charts
- Frequent concerns trending
- Recommended solutions by category

### Component Structure

**CustomerFeedback.tsx:**
```text
┌─────────────────────────────────────────────────────────────────┐
│  Customer Feedback Analysis                                      │
├─────────────────────────────────────────────────────────────────┤
│  [Dashboard]  [Analysis Queue]  [Reports]  [Trends]             │
│                                                                  │
│  Dashboard Tab:                                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐           │
│  │ Calls    │ │ Concerns │ │ Root     │ │ Report   │           │
│  │ Analyzed │ │ Detected │ │ Causes   │ │ Ready    │           │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘           │
│                                                                  │
│  Root Cause Distribution (Pie Chart)                            │
│  Concern Frequency (Bar Chart)                                   │
│                                                                  │
│  Analysis Queue Tab:                                             │
│  - List of calls pending analysis                                │
│  - "Analyze" button per call                                     │
│  - Bulk analyze option                                           │
│                                                                  │
│  Reports Tab:                                                    │
│  - Generated reports list                                        │
│  - Export to PowerPoint                                          │
│  - Filter by date/agent/concern type                             │
└─────────────────────────────────────────────────────────────────┘
```

### Database: Customer Analysis Storage
```sql
CREATE TABLE public.customer_sentiment_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customers(id),
  call_id uuid REFERENCES calls(id),
  agent_id uuid REFERENCES profiles(user_id),
  frustration_moments jsonb DEFAULT '[]',
  root_causes jsonb DEFAULT '[]',
  recommendations jsonb DEFAULT '[]',
  severity_level text, -- 'high', 'medium', 'low'
  analyzed_at timestamptz DEFAULT now(),
  analyzed_by uuid REFERENCES profiles(user_id)
);
```

---

## Part 5: Knowledge Base Enhancement

### Article Organization from Screenshots

The knowledge base articles should be organized by:
1. Article Number (e.g., KB-001)
2. Article Title
3. Category (Process, Policy, Technical, Sales, etc.)
4. Tags for searchability

### Categories Based on 51Talk Process
- **Service Calls**: First Call, Absence Warning, Class Interruption
- **Sales**: Referral Transition, Package Offers
- **Technical**: App Issues, Camera/Mic Troubleshooting
- **Customer Management**: Scheduling, Teacher Change
- **Policies**: Cancellation, Refunds, Level Assessment

### Search Enhancement
- Local search bar searches by:
  - Article number
  - Article title
  - Tags
  - Content keywords

### Database Update
```sql
ALTER TABLE knowledge_articles ADD COLUMN IF NOT EXISTS article_number text UNIQUE;
-- Generate: KB-001, KB-002, etc.
```

---

## Part 6: Audit History Enhancement

### Access Control
- **Has Access**: Senior Agent, Coach, Team Leader, Quality, Trainer, Operation Manager, Business Line Manager, Admin
- **No Access**: Agent, Trainee (they see their audits in Metrics Dashboard)

### Content Display
- Closed call audits (from Monitor tab)
- Closed coaching tickets (from Coaching Hub)
- Filter by date range, agent, score

### Component Updates
- Add tabs: "Closed Audits" and "Closed Coaching"
- Role-based filtering (same hierarchy rules)

---

## Part 7: 51Talk Assist - AI Subject Matter Expert

### Core Concept
An AI assistant trained on:
1. Knowledge Base articles
2. Coaching points & quality guidelines
3. CARE sequence & soft skills rules
4. Common concern handling protocols

### Functionality

When agent types a situation:
1. AI searches knowledge base for relevant articles
2. Provides step-by-step guidance based on quality scorecard
3. Suggests phrases/quotes agent can use
4. Creates a checklist if it's a complex case
5. References the process from knowledge base

### Edge Function: `51talk-assist`
```typescript
const ASSIST_PROMPT = `
You are 51Talk Assist, an AI Subject Matter Expert for call center agents.

YOUR KNOWLEDGE SOURCES:
1. Knowledge Base Articles (provided in context)
2. Quality Scorecard & CARE Sequence
3. Common Concern Handling Protocols
4. SOP Rules & Compliance Guidelines

WHEN AGENT ASKS A QUESTION:
1. Identify the concern type (Scheduling, Technical, Sales, etc.)
2. Reference relevant Knowledge Base article(s)
3. Provide step-by-step guidance
4. Suggest specific phrases to use with customer
5. List quality attributes they should demonstrate
6. Create a checklist for complex cases

RESPONSE FORMAT:
{
  "situation_type": "...",
  "relevant_articles": ["KB-001", "KB-003"],
  "guidance_steps": ["1. First...", "2. Then..."],
  "suggested_phrases": [
    {"context": "Opening", "phrase": "I understand you're concerned about..."},
    {"context": "Resolution", "phrase": "Let me help you with..."}
  ],
  "quality_checklist": [
    {"attribute": "CARE Sequence", "action": "Confirm emotion first"},
    {"attribute": "Discovery", "action": "Ask 3 questions before solving"}
  ],
  "process_reference": "According to KB-003, the standard process is..."
}
`;
```

### Component Redesign

**FiveTalkAssist.tsx:**
```text
┌─────────────────────────────────────────────────────────────────┐
│  51Talk Assist - Your AI Subject Matter Expert                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  [Conversation Area - Chat with AI]                       │  │
│  │                                                           │  │
│  │  Agent: "Customer wants to change teacher but claims     │  │
│  │          their preferred teacher is always unavailable"   │  │
│  │                                                           │  │
│  │  51Talk Assist:                                           │  │
│  │  📚 Related Articles: KB-002 (Teacher Change Protocol)    │  │
│  │                                                           │  │
│  │  ✅ Guidance:                                             │  │
│  │  1. First, use CARE sequence to acknowledge frustration  │  │
│  │  2. Clarify Fixed Schedule vs Open Schedule              │  │
│  │  3. Check teacher availability in system                 │  │
│  │  4. Offer alternative teachers with similar style        │  │
│  │                                                           │  │
│  │  💬 Suggested Phrases:                                    │  │
│  │  • "I understand how important it is to have a consistent│  │
│  │    learning experience with your preferred teacher."     │  │
│  │  • "Let me check the availability and find the best      │  │
│  │    solution for your schedule."                          │  │
│  │                                                           │  │
│  │  📋 Quality Checklist:                                    │  │
│  │  ☐ Confirm customer emotion                              │  │
│  │  ☐ Ask discovery questions                               │  │
│  │  ☐ Verify Fixed Schedule status                          │  │
│  │  ☐ Log action with ownership                             │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ Type your situation or question...                   [Send]│  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Part 8: UI/Theme - 51Talk Branding

### Color Palette (from logo)
- **Primary**: #F4D03F (Yellow - from "51Talk" text)
- **Secondary**: #1E90FF (Blue - gradient background)
- **Accent**: #2D9CDB (Lighter blue)

### CSS Variables Update
```css
:root {
  /* 51Talk Branding */
  --primary: 48 92% 60%; /* Yellow */
  --primary-foreground: 222 47% 11%;
  
  --secondary: 210 100% 56%; /* Blue */
  --secondary-foreground: 210 40% 98%;
  
  --accent: 200 80% 55%;
  --accent-foreground: 222 47% 11%;
  
  /* Sidebar - Dark blue from logo background */
  --sidebar-background: 210 100% 25%;
  --sidebar-foreground: 48 92% 80%;
  --sidebar-primary: 48 92% 60%;
  --sidebar-accent: 210 100% 40%;
}
```

### Logo Integration
- Copy 51Talk logo to `src/assets/51talk-logo.png`
- Update AppSidebar header to use logo
- Update page title to "51Talk Quality Hub"

### Typography & Card Styling
- Round card corners more (0.75rem)
- Add subtle shadows
- Use Inter font (already configured)

---

## Part 9: Role Overview & Planner (Still to Build)

These tabs need full implementation in future iterations:

### Role Overview
- User management grid
- Role assignment (Admin only)
- Permission matrix display
- Team structure visualization

### Planner
- Calendar integration
- Task scheduling for team leaders
- Follow-up reminders
- Coaching session scheduling

---

## Implementation Order

### Phase 1: Database & Core Infrastructure
1. Database migration (new tables, columns, functions)
2. RLS policy updates for hierarchy-based access
3. Copy 51Talk logo to assets

### Phase 2: UI/Theme Updates
4. Update CSS variables for 51Talk branding
5. Update AppSidebar with logo and colors
6. Fix sidebar font visibility

### Phase 3: Tab Restructuring
7. Update Coaching Hub with role-based tabs
8. Update Tickets (rename for agents, add assignment)
9. Update Audit History with closed items

### Phase 4: AI Features
10. Create `51talk-assist` edge function
11. Create `analyze-customer-sentiment` edge function
12. Update FiveTalkAssist.tsx with chat interface
13. Update CustomerFeedback.tsx with AI analysis

### Phase 5: Knowledge Base & Polish
14. Add article numbering system
15. Enhanced search functionality
16. Final testing across all roles

---

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| Database migration | CREATE | New tables, columns, functions |
| `src/index.css` | UPDATE | 51Talk color scheme |
| `src/assets/51talk-logo.png` | COPY | Logo asset |
| `src/components/layout/AppSidebar.tsx` | UPDATE | Logo, colors, dynamic title |
| `src/pages/CoachingHub.tsx` | UPDATE | Role-based tabs and filtering |
| `src/pages/Tickets.tsx` | UPDATE | Rename logic, assignment, restrictions |
| `src/pages/AuditHistory.tsx` | UPDATE | Closed items, role filtering |
| `src/pages/CustomerFeedback.tsx` | REWRITE | AI analysis dashboard |
| `src/pages/FiveTalkAssist.tsx` | REWRITE | AI SME chat interface |
| `src/pages/KnowledgeBase.tsx` | UPDATE | Article numbering, enhanced search |
| `supabase/functions/51talk-assist/index.ts` | CREATE | AI SME edge function |
| `supabase/functions/analyze-customer-sentiment/index.ts` | CREATE | Sentiment analysis |

---

## Database Schema Summary

### New Tables
- `customer_sentiment_analysis` - AI analysis results

### Modified Tables
- `profiles` - Add `small_team_id`, `trainer_id`
- `tickets` - Add `assigned_to`, `assigned_by`, `assigned_at`
- `knowledge_articles` - Add `article_number`

### New Functions
- `get_team_hierarchy_members(_user_id, _role)` - Returns visible user IDs
- `get_small_team_members(_user_id)` - For Senior/Coach small team

---

## Access Control Summary

| Tab | Agent | Sr/Coach | Trainer | TL | Quality | OM | BLM/Admin |
|-----|-------|----------|---------|----|---------|----|-----------|
| Coaching Hub | Own | Own + Small Team | Trainees | Team | Floor | BU | All |
| Tickets/My Requests | Own | Own + Assigned | Trainees | Team | Floor | BU | All |
| Customer Feedback | ❌ | ❌ | ✅ (trainees) | ✅ | ✅ | ✅ | ✅ |
| Audit History | ❌ | Own + Small Team | Trainees | Team | Floor | BU | All |
| 51Talk Assist | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Knowledge Base | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

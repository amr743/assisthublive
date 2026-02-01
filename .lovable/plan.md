

# Monitor Tab - Call Quality Auditing Hub

## Overview

Transform the Monitor page into a comprehensive call quality auditing hub with AI-powered transcription, analysis, and coaching workflow. This page will serve managers, seniors, and coaches to audit agent calls against quality guidelines.

---

## Page Structure (Tabbed Interface)

```text
┌──────────────────────────────────────────────────────────────────────────┐
│  MONITOR - Call Quality Auditing Hub                                      │
│  ─────────────────────────────────────────────────────────────────────── │
│  [Call Upload & Analysis]  [AI Remark Audit]  [Quality Scorecard]  [Coaching Ticket]  │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Tab Content Area                                                        │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Tab 1: Call Upload & Analysis

### Features
1. **Audio Upload Section**
   - Drag & drop audio file upload
   - Option to select from Audit History (existing call recordings)
   - Supported formats: MP3, WAV, M4A, WebM

2. **Agent & Student Selection**
   - Agent dropdown (fetches team members based on role)
   - Student ID search/input (links to customer profile)

3. **AI Transcription**
   - Button to trigger transcription
   - Live transcription display with timestamps
   - Edit capability for manual corrections

4. **AI Call Analysis Report**
   - Analyzes transcript against quality guidelines
   - Generates structured report with:
     - Call Summary
     - CARE Framework Scores
     - Strengths identified
     - Areas for improvement
     - Specific coaching recommendations

5. **Mode Toggle**
   - AI Mode: Full automation
   - Manual Mode: Manual transcription input, skip AI analysis

---

## Tab 2: AI Remark Audit

### Features
1. **Screenshot Upload**
   - Upload image of remark from original CRM
   - Drag & drop or click to upload
   - Preview of uploaded image

2. **AI Analysis**
   - OCR extraction of text from screenshot
   - Analysis against quality remark guidelines:
     - Completeness check
     - Grammar and spelling
     - Action items documented
     - Follow-up information included
     - Professional tone
   - Scoring and recommendations

3. **Manual Override**
   - Option to manually input remark text
   - Side-by-side comparison

---

## Tab 3: Quality Scorecard

### Structure
Hierarchical list of quality attributes with sub-attributes, each with Yes/No toggle.

```text
┌─────────────────────────────────────────────────────────────────┐
│ CARE Framework Scorecard                                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ ▼ COMPASSION                                                    │
│   ├── □ Greeted customer warmly              [YES] [NO]         │
│   ├── □ Used customer's name                 [YES] [NO]         │
│   ├── □ Showed understanding of situation    [YES] [NO]         │
│   └── □ Apologized when appropriate          [YES] [NO]         │
│                                                                 │
│ ▼ ACCOUNTABILITY                                                │
│   ├── □ Took ownership of the issue          [YES] [NO]         │
│   ├── □ Followed proper procedures           [YES] [NO]         │
│   ├── □ Provided accurate information        [YES] [NO]         │
│   └── □ Documented interaction properly      [YES] [NO]         │
│                                                                 │
│ ▼ RESOLUTION                                                    │
│   ├── □ Identified customer's needs          [YES] [NO]         │
│   ├── □ Offered appropriate solution         [YES] [NO]         │
│   ├── □ Confirmed customer satisfaction      [YES] [NO]         │
│   └── □ Set proper expectations              [YES] [NO]         │
│                                                                 │
│ ▼ EMPATHY                                                       │
│   ├── □ Listened actively                    [YES] [NO]         │
│   ├── □ Acknowledged feelings                [YES] [NO]         │
│   ├── □ Used empathetic language             [YES] [NO]         │
│   └── □ Remained patient throughout          [YES] [NO]         │
│                                                                 │
│ ─────────────────────────────────────────────────────────────── │
│ Score: 14/16 (87.5%)                    [Auto-Calculate Score]  │
└─────────────────────────────────────────────────────────────────┘
```

### Features
- Collapsible attribute categories
- Yes/No toggle for each sub-attribute
- Auto-calculated scores per category and overall
- Notes field for each attribute
- AI can pre-populate based on analysis (in AI mode)

---

## Tab 4: Coaching Ticket

### Features
1. **Summary Section**
   - Auto-populated from analysis and scorecard
   - Overall score display
   - Key metrics from CARE framework

2. **Coaching Points**
   - List of specific coaching items
   - Priority level for each point
   - Add/remove coaching points

3. **Coaching Minutes**
   - Estimated time for coaching session
   - Topics to cover in coaching

4. **Action Items**
   - Specific actions for agent to take
   - Due dates for follow-up

5. **Submit to Coaching Hub**
   - Creates coaching ticket linked to agent
   - Appears in agent's Coaching Hub
   - Notification to agent

---

## Database Schema

### New Tables

**1. call_audits**
```sql
- id (uuid, primary key)
- auditor_id (uuid, references auth.users)
- agent_id (uuid, references auth.users)
- customer_id (uuid, references customers, nullable)
- call_id (uuid, references calls, nullable)
- audio_url (text) -- uploaded audio file
- transcript (text)
- ai_analysis (jsonb) -- structured analysis report
- remark_screenshot_url (text, nullable)
- remark_audit_result (jsonb, nullable)
- overall_score (numeric)
- status (enum: draft, completed, submitted)
- created_at, updated_at (timestamps)
```

**2. quality_attributes**
```sql
- id (uuid, primary key)
- category (text) -- e.g., 'compassion', 'accountability'
- attribute_name (text)
- description (text, nullable)
- display_order (integer)
- is_active (boolean)
- created_at (timestamp)
```

**3. audit_scorecard_items**
```sql
- id (uuid, primary key)
- audit_id (uuid, references call_audits)
- attribute_id (uuid, references quality_attributes)
- passed (boolean, nullable) -- null = not evaluated
- notes (text, nullable)
- created_at (timestamp)
```

**4. coaching_tickets**
```sql
- id (uuid, primary key)
- audit_id (uuid, references call_audits)
- agent_id (uuid, references auth.users)
- created_by (uuid, references auth.users)
- coaching_points (jsonb) -- array of coaching items
- coaching_minutes (integer) -- estimated coaching time
- action_items (jsonb) -- array of actions
- status (enum: pending, scheduled, completed)
- scheduled_date (date, nullable)
- completed_at (timestamp, nullable)
- created_at, updated_at (timestamps)
```

### New Enums
```sql
CREATE TYPE audit_status AS ENUM ('draft', 'completed', 'submitted');
CREATE TYPE coaching_status AS ENUM ('pending', 'scheduled', 'completed');
```

---

## Edge Functions

### 1. analyze-call-quality
- Input: transcript, call_type
- Uses quality guidelines in system prompt
- Returns: structured analysis with CARE scores, strengths, improvements

### 2. audit-remark-screenshot
- Input: screenshot (base64 image)
- OCR extraction using AI
- Analysis against remark guidelines
- Returns: extracted text, compliance score, issues found

### 3. generate-coaching-points
- Input: analysis results, scorecard results
- Generates prioritized coaching points
- Returns: coaching items with priorities

---

## Component Structure

```text
src/
├── pages/
│   └── Monitor.tsx (complete rewrite)
│
├── components/
│   └── monitor/
│       ├── CallUploadTab.tsx
│       ├── AudioUploader.tsx
│       ├── AgentSelector.tsx
│       ├── StudentSelector.tsx
│       ├── TranscriptDisplay.tsx
│       ├── AIAnalysisReport.tsx
│       ├── RemarkAuditTab.tsx
│       ├── ScreenshotUploader.tsx
│       ├── RemarkAnalysisResult.tsx
│       ├── QualityScorecardTab.tsx
│       ├── ScorecardCategory.tsx
│       ├── ScorecardItem.tsx
│       ├── CoachingTicketTab.tsx
│       ├── CoachingPointsList.tsx
│       └── ActionItemsList.tsx
```

---

## User Flow

```text
1. Manager opens Monitor tab
          │
          ▼
2. Upload audio OR select from Audit History
          │
          ▼
3. Select Agent ID and Student ID
          │
          ▼
4. Click "Transcribe" → AI generates transcript
          │
          ▼
5. Click "Analyze" → AI generates quality report
          │
          ▼
6. (Optional) Upload remark screenshot for audit
          │
          ▼
7. Review/complete Quality Scorecard (AI pre-fills or manual)
          │
          ▼
8. Create Coaching Ticket with points & action items
          │
          ▼
9. Submit → Ticket appears in Agent's Coaching Hub
```

---

## RLS Policies

- **call_audits**: Auditors can CRUD their own audits; management can view all
- **quality_attributes**: All authenticated users can read; only admins can modify
- **audit_scorecard_items**: Same as call_audits (tied to audit ownership)
- **coaching_tickets**: Created by auditors; agents can view their own tickets

---

## Files to Create/Modify

| File | Action |
|------|--------|
| `supabase/migrations/...` | CREATE - New tables and enums |
| `src/pages/Monitor.tsx` | REWRITE - Complete new implementation |
| `src/components/monitor/CallUploadTab.tsx` | CREATE |
| `src/components/monitor/AudioUploader.tsx` | CREATE |
| `src/components/monitor/AgentSelector.tsx` | CREATE |
| `src/components/monitor/StudentSelector.tsx` | CREATE |
| `src/components/monitor/TranscriptDisplay.tsx` | CREATE |
| `src/components/monitor/AIAnalysisReport.tsx` | CREATE |
| `src/components/monitor/RemarkAuditTab.tsx` | CREATE |
| `src/components/monitor/ScreenshotUploader.tsx` | CREATE |
| `src/components/monitor/RemarkAnalysisResult.tsx` | CREATE |
| `src/components/monitor/QualityScorecardTab.tsx` | CREATE |
| `src/components/monitor/ScorecardCategory.tsx` | CREATE |
| `src/components/monitor/ScorecardItem.tsx` | CREATE |
| `src/components/monitor/CoachingTicketTab.tsx` | CREATE |
| `src/components/monitor/CoachingPointsList.tsx` | CREATE |
| `src/components/monitor/ActionItemsList.tsx` | CREATE |
| `supabase/functions/analyze-call-quality/index.ts` | CREATE |
| `supabase/functions/audit-remark-screenshot/index.ts` | CREATE |
| `supabase/functions/generate-coaching-points/index.ts` | CREATE |
| `supabase/config.toml` | MODIFY - Add new functions |
| `src/pages/CoachingHub.tsx` | MODIFY - Display received coaching tickets |

---

## Quality Attributes Seed Data

The system will be seeded with CARE framework attributes:

**Compassion (4 items)**
- Greeted customer warmly
- Used customer's name appropriately
- Showed understanding of customer's situation
- Apologized sincerely when appropriate

**Accountability (4 items)**
- Took ownership of the issue
- Followed proper procedures
- Provided accurate information
- Documented interaction properly

**Resolution (4 items)**
- Identified customer's actual needs
- Offered appropriate solution
- Confirmed customer satisfaction
- Set proper expectations for next steps

**Empathy (4 items)**
- Listened actively without interrupting
- Acknowledged customer's feelings
- Used empathetic language
- Remained patient throughout the call

---

## Implementation Order

1. Database migration (tables, enums, seed data, RLS)
2. Edge functions for AI analysis
3. Monitor page with tabbed interface
4. Tab 1: Call Upload & Analysis components
5. Tab 2: AI Remark Audit components
6. Tab 3: Quality Scorecard components
7. Tab 4: Coaching Ticket components
8. Update CoachingHub to display received tickets
9. Storage bucket for audio and screenshot uploads


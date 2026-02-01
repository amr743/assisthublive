
# Start Live Call - Complete Feature Implementation

## Feature Overview

The Start Live Call tab will be a multi-step call management system with customer profiles, audio recording, live transcription, and AI-powered remark generation.

---

## User Flow

```text
[Start Live Call Tab]
        │
        ▼
┌─────────────────────────┐
│   Call Type Selection   │
│   (First Screen)        │
├─────────────────────────┤
│ Service Calls:          │
│ • Class Consumption     │
│ • Referral              │
│ • Technical Issue       │
│ • Follow-up             │
├─────────────────────────┤
│ SOPs:                   │
│ • First Call            │
│ • Service Warning       │
│   Absence               │
│ • Service Warning       │
│   Class Interruption    │
│ • Monthly Service 12+   │
│ • Monthly Service 8-11  │
│ • Monthly Service 1-7   │
└─────────────────────────┘
        │
        ▼ (After selection)
┌─────────────────────────┐
│  Customer Search/Create │
│  + Recording Starts     │
├─────────────────────────┤
│ [Search by Student ID]  │
│                         │
│ Customer Found?         │
│ ├─Yes→ Load Profile     │
│ └─No→ Create Profile    │
└─────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────┐
│           Active Call Interface             │
├─────────────────────────────────────────────┤
│ ┌─────────────────┐  ┌───────────────────┐  │
│ │ Customer Profile│  │ Live Transcription│  │
│ │ • Student ID    │  │ (AI Captions)     │  │
│ │ • Name          │  │                   │  │
│ │ • Follow-up Plan│  │ "Hello, I'm      │  │
│ │ • Goals         │  │  calling about..." │  │
│ │ • Behavior Note │  │                   │  │
│ └─────────────────┘  └───────────────────┘  │
│                                             │
│ ┌─────────────────────────────────────────┐ │
│ │ Case Remarks                            │ │
│ │ [+ Add Remark] ← Creates new entry      │ │
│ │ • Remark 1 (timestamp)                  │ │
│ │ • Remark 2 (timestamp)                  │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ [Submit Ticket] [AI Generate Remark] [End]  │
└─────────────────────────────────────────────┘
```

---

## Database Schema

### New Tables Required

**1. customers (Customer Profiles)**
- id (uuid, primary key)
- student_id (text, unique) - searchable ID
- name (text, required)
- follow_up_plan (enum: weekly, bi_weekly)
- follow_up_day (text) - day of week
- follow_up_time (time)
- goal_type (enum: work, learning_field, achievement)
- goal_description (text)
- behavior_remark (text) - single editable note
- created_by (uuid, references auth.users)
- created_at, updated_at (timestamps)

**2. customer_remarks (Case Remarks)**
- id (uuid, primary key)
- customer_id (uuid, references customers)
- agent_id (uuid, references auth.users)
- remark_text (text)
- created_at (timestamp) - each remark saved separately

**3. calls (Call Records)**
- id (uuid, primary key)
- customer_id (uuid, references customers)
- agent_id (uuid, references auth.users)
- call_type (enum: service_class_consumption, service_referral, service_technical, service_followup, sop_first_call, sop_warning_absence, sop_warning_class_interruption, sop_monthly_12plus, sop_monthly_8_11, sop_monthly_1_7)
- recording_url (text) - stored in Supabase Storage
- transcription (text) - AI generated
- ai_generated_remark (text)
- duration_seconds (integer)
- started_at, ended_at (timestamps)
- status (enum: in_progress, completed, cancelled)

**4. follow_up_schedules (Calendar Integration)**
- id (uuid, primary key)
- customer_id (uuid, references customers)
- agent_id (uuid, references auth.users)
- scheduled_date (date)
- scheduled_time (time)
- status (enum: pending, completed, missed)
- notes (text)
- created_at (timestamp)

**5. tickets (Support Escalations)**
- id (uuid, primary key)
- customer_id (uuid, references customers, nullable)
- call_id (uuid, references calls, nullable)
- submitted_by (uuid, references auth.users)
- ticket_type (text)
- priority (enum: low, medium, high, urgent)
- subject (text)
- description (text)
- status (enum: open, in_progress, resolved, closed)
- created_at, updated_at (timestamps)

---

## Component Structure

```text
src/
├── pages/
│   └── StartLiveCall.tsx (main page with step logic)
│
├── components/
│   └── live-call/
│       ├── CallTypeSelector.tsx (step 1 - type grid)
│       ├── CustomerSearch.tsx (search by ID)
│       ├── CustomerProfileForm.tsx (create new profile)
│       ├── CustomerProfileCard.tsx (display existing)
│       ├── AudioRecorder.tsx (recording controls)
│       ├── LiveTranscription.tsx (AI captions display)
│       ├── CaseRemarks.tsx (remarks list + add)
│       ├── AIRemarkGenerator.tsx (generate button + modal)
│       ├── SubmitTicketDialog.tsx (ticket form)
│       └── FollowUpScheduler.tsx (calendar picker)
│
├── hooks/
│   └── useAudioRecorder.ts (Web Audio API logic)
│
└── lib/
    └── audio-utils.ts (encoding helpers)
```

---

## AI Integration

### Edge Functions Required

**1. transcribe-call**
- Receives audio chunks (base64)
- Uses Lovable AI (Whisper/speech-to-text) for live transcription
- Returns transcribed text in real-time via streaming

**2. generate-call-remark**
- Receives full call transcription
- Uses Lovable AI (google/gemini-3-flash-preview)
- System prompt includes quality guidelines
- Generates formatted remark for CRM copy/paste

### Audio Recording
- Uses Web Audio API (MediaRecorder)
- Records system audio (if permitted) or microphone
- Streams audio to transcription endpoint
- Saves final recording to Supabase Storage

---

## Implementation Steps

### Phase 1: Database Setup
1. Create all 5 new tables with proper constraints
2. Create enums for call_type, follow_up_plan, goal_type, etc.
3. Set up RLS policies for each table
4. Create storage bucket for call recordings

### Phase 2: Call Type Selection (Step 1)
1. Create CallTypeSelector component
2. Grid layout with Service Calls and SOPs categories
3. Visual cards for each type selection
4. State management for selected type

### Phase 3: Customer Search/Profile (Step 2)
1. CustomerSearch component with ID input
2. CustomerProfileForm for new profiles
3. CustomerProfileCard for existing profiles
4. Follow-up scheduler with calendar integration
5. Behavior remark editor (single, editable)
6. Case remarks list with "Add Remark" functionality

### Phase 4: Audio Recording
1. Create useAudioRecorder hook
2. AudioRecorder component with start/stop/pause
3. Visual feedback (waveform, duration timer)
4. Upload to Supabase Storage on completion

### Phase 5: AI Features
1. Create transcribe-call edge function
2. LiveTranscription component with streaming display
3. Create generate-call-remark edge function
4. AIRemarkGenerator with copy-to-clipboard

### Phase 6: Ticket Integration
1. SubmitTicketDialog component
2. Link to customer profile and current call
3. Priority and type selection

---

## Technical Details

### Call Type Enum Values
```text
Service Calls:
- service_class_consumption
- service_referral
- service_technical
- service_followup

SOPs:
- sop_first_call
- sop_warning_absence
- sop_warning_class_interruption
- sop_monthly_12plus
- sop_monthly_8_11
- sop_monthly_1_7
```

### Follow-up Plan Logic
- Weekly: Same day each week
- Bi-weekly: Every other week
- Calendar integration triggers agent notifications when follow-up is due

### AI Remark Generation Prompt Structure
The edge function will include quality guidelines in the system prompt to ensure generated remarks follow CRM formatting standards. The prompt will:
- Analyze call transcription
- Extract key action items
- Format according to quality scorecard criteria
- Output ready-to-paste remark

### RLS Policies Summary
- Agents can create/view their own customers and calls
- Team leaders can view team member data
- Management can view all data
- Tickets follow escalation visibility rules

---

## Files to Create/Modify

**New Files:**
- `src/components/live-call/CallTypeSelector.tsx`
- `src/components/live-call/CustomerSearch.tsx`
- `src/components/live-call/CustomerProfileForm.tsx`
- `src/components/live-call/CustomerProfileCard.tsx`
- `src/components/live-call/AudioRecorder.tsx`
- `src/components/live-call/LiveTranscription.tsx`
- `src/components/live-call/CaseRemarks.tsx`
- `src/components/live-call/AIRemarkGenerator.tsx`
- `src/components/live-call/SubmitTicketDialog.tsx`
- `src/components/live-call/FollowUpScheduler.tsx`
- `src/hooks/useAudioRecorder.ts`
- `supabase/functions/transcribe-call/index.ts`
- `supabase/functions/generate-call-remark/index.ts`

**Modified Files:**
- `src/pages/StartLiveCall.tsx` - Complete rewrite with multi-step flow

**Database Migration:**
- New migration for all tables, enums, and RLS policies
- Storage bucket creation for recordings

---

## Questions Noted for Later

Once this tab is built, we will continue with:
- Ticket types and escalation workflow details
- Quality guidelines content for AI training
- Other tab implementations

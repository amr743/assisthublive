

# Phase 4: Monitor AI Pipeline, Customer Feedback AI, Background Operations, Chinese Language, TTS, Organization Display

This is the final phase, combining the original Phase 4 scope with significant enhancements to the Monitor and Customer Feedback tabs. The implementation is split into 6 sub-phases for stability.

---

## 4A. Monitor Tab -- Full AI Pipeline with Background Operations

**Current State:** The Monitor page has 4 tabs (Call Upload, Remark Audit, Quality Scorecard, Coaching Ticket). The `CallUploadTab` currently requires manual button clicks for each step (upload, transcribe, analyze). The `analyze-call-quality` edge function already contains the full v2.2 quality framework with CARE sequence, scoring logic, and coaching auto-flags.

**What changes:** Convert the Monitor's multi-step workflow into a single-click "Auto-Audit" pipeline that runs in the background. When the user uploads audio and selects the agent/student, clicking "Run Full Audit" triggers the entire chain:

1. **Transcribe** -- Calls `transcribe-call` to convert audio to text
2. **Analyze Quality** -- Calls `analyze-call-quality` with the transcript + quality attributes from the database
3. **Auto-Score Scorecard** -- Maps AI analysis results to the `quality_attributes` scorecard items automatically
4. **Generate Coaching Ticket** -- Calls `generate-coaching-points` to pre-populate coaching data
5. **Save Call Audit Record** -- Inserts into `call_audits` table with all data
6. **Trigger Customer Feedback Analysis** -- Forwards the transcript to the sentiment analysis pipeline (4B)

All 6 steps run as a single background operation using the existing `useBackgroundOperations` context. The user can navigate away and return to see results.

**Backend changes:**

Create a new edge function `supabase/functions/full-call-audit/index.ts` that orchestrates the entire pipeline in one server-side call:
- Accepts: `audioStoragePath`, `agentId`, `customerId`, `studentId`
- Downloads the audio from storage
- Calls Lovable AI for transcription (Gemini with audio input)
- Fetches active `quality_attributes` from the database
- Calls Lovable AI for quality analysis (injecting attributes into the prompt)
- Calls Lovable AI for coaching point generation
- Calls Lovable AI for customer sentiment analysis
- Inserts `call_audits` record with all results (status = 'pending_review')
- Inserts `customer_sentiment_analysis` record
- Creates a notification for the auditor when complete
- Returns a combined result object

This consolidates 4 separate edge function calls into 1 server-side pipeline, reducing latency and enabling true background execution.

**Frontend changes:**

Modify `src/components/monitor/CallUploadTab.tsx`:
- Add a "Run Full AI Audit" button that triggers the entire pipeline
- Use `useBackgroundTask` to run the operation in the background
- Show a progress indicator with step labels (Transcribing... Analyzing... Scoring... Generating coaching...)
- When complete, auto-populate ALL tabs (transcript, analysis, scorecard, coaching) from the returned data
- The existing manual buttons (Transcribe, Analyze) remain available for granular control

Modify `src/pages/Monitor.tsx`:
- Wrap the page state with `BackgroundOperationsProvider` (if not already wrapped at App level)
- When the full audit completes, auto-fill all 4 tabs' state from the background operation result
- Add a "Background Operations" status indicator showing running audits

Modify `src/components/monitor/CoachingTicketTab.tsx`:
- When data arrives from the full audit pipeline, auto-populate coaching points and action items
- Show a "Review & Validate" state before the submit button
- The submit button remains manual -- the user must validate before submission
- Add a "Validated" badge that the user toggles to confirm they reviewed the AI-generated content

**Database changes:**

Add columns to `call_audits`:
```text
ALTER TABLE call_audits ADD COLUMN IF NOT EXISTS scorecard_data JSONB DEFAULT '{}';
ALTER TABLE call_audits ADD COLUMN IF NOT EXISTS coaching_data JSONB DEFAULT '{}';
ALTER TABLE call_audits ADD COLUMN IF NOT EXISTS sentiment_analysis_id UUID REFERENCES customer_sentiment_analysis(id);
ALTER TABLE call_audits ADD COLUMN IF NOT EXISTS pipeline_status TEXT DEFAULT 'manual';
-- pipeline_status: 'manual', 'running', 'completed', 'failed'
ALTER TABLE call_audits ADD COLUMN IF NOT EXISTS student_id TEXT;
```

---

## 4B. Customer Feedback Tab -- Full AI Sentiment & Behavior Analysis

**Current State:** The `CustomerFeedback.tsx` page shows basic ratings, NPS scores, and has an "Analysis Queue" tab where individual calls can be analyzed via `analyze-customer-sentiment`. The analysis is basic (frustration moments, root causes, recommendations).

**What changes:** Transform the Customer Feedback page into a comprehensive AI-powered voice analysis hub that analyzes:
- Customer speech tone and emotional trajectory
- Customer behavior patterns and satisfaction signals
- Agent attitude, professionalism, and service delivery
- Platform satisfaction vs representative satisfaction (separated)
- Averaged scoring with historical trends

**New edge function:** `supabase/functions/analyze-voice-behavior/index.ts`
- Accepts: `transcription`, `agentId`, `customerId`, `callAuditId`
- Uses Lovable AI (Gemini) with a specialized prompt that analyzes:
  - **Customer tone trajectory**: Maps emotional state from call start to end (frustrated -> calm -> satisfied)
  - **Customer behavior classification**: Cooperative, confrontational, passive, demanding
  - **Agent attitude assessment**: Warmth (0-100), patience (0-100), professionalism (0-100), proactiveness (0-100)
  - **Service satisfaction score**: Customer satisfaction with the agent's service delivery (0-100)
  - **Platform satisfaction score**: Customer satisfaction with the 51Talk platform itself (0-100)
  - **Verbatim feedback extraction**: Direct customer quotes categorized as positive/negative/neutral
  - **Risk classification**: Churn risk (high/medium/low), escalation risk, retention opportunity
- Stores results in a new `voice_behavior_analysis` table
- Uses tool calling for structured output

**New database table:**
```text
CREATE TABLE public.voice_behavior_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_audit_id UUID REFERENCES call_audits(id),
  agent_id UUID NOT NULL,
  customer_id UUID,
  customer_name TEXT,
  student_id TEXT,
  agent_crm_name TEXT,
  call_type TEXT,
  -- Customer analysis
  customer_tone_trajectory JSONB DEFAULT '[]',
  customer_behavior_type TEXT,
  customer_emotion_summary TEXT,
  -- Agent analysis
  agent_warmth_score INTEGER,
  agent_patience_score INTEGER,
  agent_professionalism_score INTEGER,
  agent_proactiveness_score INTEGER,
  agent_attitude_summary TEXT,
  -- Satisfaction scores
  service_satisfaction_score INTEGER,
  platform_satisfaction_score INTEGER,
  overall_experience_score INTEGER,
  -- Feedback extraction
  verbatim_feedback JSONB DEFAULT '[]',
  risk_classification TEXT DEFAULT 'low',
  churn_risk TEXT DEFAULT 'low',
  -- AI report
  ai_report_summary TEXT,
  ai_recommendations JSONB DEFAULT '[]',
  analyzed_at TIMESTAMPTZ DEFAULT now(),
  analyzed_by UUID
);
```

**Frontend changes to `src/pages/CustomerFeedback.tsx`:**

Add a new "Voice Analysis" tab with:
- **List view**: All analyzed calls displayed in a table with columns:
  - Agent CRM Name
  - Call Type
  - Customer Name
  - Customer Student ID
  - Service Score
  - Platform Score
  - Overall Score
  - Risk Level
  - Analyzed Date
- Filterable by CRM name, call type, date range, risk level
- Sortable by any column
- Click to expand and see full AI report

Add a "Summary Dashboard" sub-section:
- Average service satisfaction score (aggregated across all analyzed calls)
- Average platform satisfaction score
- Agent-by-agent satisfaction breakdown (bar chart)
- Customer behavior type distribution (pie chart)
- Trend lines over time

**Integration with Monitor Pipeline (4A):**
When the full-call-audit pipeline runs, it automatically triggers `analyze-voice-behavior` as the final step. The result is linked via `call_audit_id` and appears in both the Monitor (as supplementary data) and the Customer Feedback page (as the primary view).

---

## 4C. Background Operations System-Wide

**Current State:** `useBackgroundOperations.tsx` exists as a context provider with `addOperation`, `updateOperation`, `removeOperation`. The `useBackgroundTask` helper runs async functions with progress tracking. However, the provider is not wrapped at the App level.

**What changes:**

1. **Add `BackgroundOperationsProvider` to `App.tsx`** -- Wrap the entire app so all pages share the same operations context.

2. **Create a `BackgroundOperationsPanel` component** -- A persistent floating panel (bottom-right corner) that shows:
   - Number of running operations (badge)
   - Expandable list of all operations with status, progress bar, title
   - Completed operations show "View Results" link that navigates to the relevant page
   - Failed operations show error message and "Retry" button
   - Auto-dismisses completed operations after 60 seconds

3. **Integrate background operations into key workflows:**
   - Monitor Full Audit (4A) -- runs as background task
   - Customer Feedback Voice Analysis (4B) -- runs as background task  
   - Excel/PowerPoint report generation -- already uses background concept, connect to this system
   - Plan publishing (Phase 2) -- connect to background operations

4. **Add to `MainLayout.tsx`** -- Render the `BackgroundOperationsPanel` alongside the notification bell in the header area.

---

## 4D. Full Chinese Language Activation

**Current State:** The `translations.ts` file has ~140 keys for both English and Chinese, covering navigation, settings, common actions, status labels, and days of week. Many page-level titles, section headers, and form labels are still hardcoded in English.

**What changes:**

Expand `src/i18n/translations.ts` with ~200 additional translation keys covering:
- Monitor page: "Call Upload & Analysis", "AI Remark Audit", "Quality Scorecard", "Coaching Ticket", "Run Full AI Audit", "Transcribing...", "Analyzing...", scoring labels
- Customer Feedback page: "Voice Analysis", "Service Satisfaction", "Platform Satisfaction", "Risk Level", "CSAT Score", "NPS Score"
- Dashboard page: "Performance Overview", "Team Metrics", "Recent Calls"
- Planner page: "My Game Plan", "Team Plans", "Calendar", "Publish to Team"
- Tickets page: "Escalation", "Agent Request", "Customer Request", "Department Consultation"
- My Customers page: "Pool Statistics", "Zero Pool", "Student Level"
- Knowledge Base page: "Articles", "Categories", "Smart Search"
- Role Overview page: all org hierarchy labels
- All form labels, button texts, and card titles across the app

Update key pages to use the `t()` function:
- `Monitor.tsx`, `CustomerFeedback.tsx`, `Planner.tsx`, `Tickets.tsx`
- `Dashboard.tsx`, `MyCustomers.tsx`, `KnowledgeBase.tsx`
- `RoleOverview.tsx`, `MetricsDashboard.tsx`
- Sidebar navigation in `AppSidebar.tsx` (already partially done)

---

## 4E. TTS Smart Speech Enhancement

**Current State:** `TextToSpeechButton` is already integrated in Web Rater, 51Talk Assist, and Knowledge Base. It uses ElevenLabs with Sarah (default) and Brian voices, includes progress bar and rate-limit cooldown.

**What changes:**

1. **Global TTS mute toggle** -- Add a `tts_enabled` field to `user_settings` (if not already there). When disabled globally, all TTS buttons are hidden across the entire app. The setting is accessible from System Settings.

2. **Auto-play for AI responses** -- Add an "Auto-read AI responses" toggle in Settings. When enabled:
   - In 51Talk Assist: New AI chat responses are automatically read aloud
   - In Knowledge Base Copilot: New copilot answers are auto-read
   - In Web Rater: Search results are auto-read
   
3. **TTS on Monitor AI reports** -- Add `TextToSpeechButton` to the `AIAnalysisReport` component so analysts can listen to the AI's quality analysis summary and coaching recommendations.

4. **TTS on Customer Feedback reports** -- Add `TextToSpeechButton` to the voice behavior analysis summary in the Customer Feedback page.

---

## 4F. Organization Hierarchy Display (Real Data)

**Current State:** `OrganizationHierarchy.tsx` uses a hardcoded `defaultHierarchy` array showing generic role labels. It does not display actual user data from the database.

**What changes:**

Replace the hardcoded hierarchy with a live database-driven tree:

1. Query the database for the actual organizational structure:
   - Fetch all `profiles` with their `user_roles`, `teams`, `business_units`, and `small_teams`
   - Build the tree by walking the hierarchy: BLM -> OM -> TL -> Senior/Coach -> Agents

2. Display the actual tree matching the specification:
```text
51talk Adults LOB (Emma Zhu - zhujunyi)
  ME EGLP (Sophie - 51chenling001)
    ME EGLP-Adult-01 (Amr Wael - EGLP-AmrWael)
      Prim Team (yehia adel - EGLP-yehiaad, Senior)
        - EGLP-suhailaabuelmagd (Agent)
        - EGLP-saharsaleh (Agent)
        - EGLP-mohammednajdy (Agent)
      Alpha Team (Hassan Ibrahim - EGLP-Hassan01, Senior)
        - EGLP-azzasoliman (Agent)
        - EGLP-emanelgamal (Agent)
        - EGLP-eslammohamed (Agent)
      Independent Agents (Tenured)
        - EGLP-amiraabd
        - EGLP-ibrahimmag

51talk Youth LOB (Sophie - 51chenling001)
  (managed by 51zhangmanlin001 - Lynn, Team Leader)
```

3. Each node shows: Name (CRM Name) - Role badge
4. Expandable/collapsible tree with member counts per level
5. Keep the generic template hierarchy as a fallback tab for reference

---

## File Changes Summary

| File | Action | Sub-Phase |
|------|--------|-----------|
| `supabase/functions/full-call-audit/index.ts` | CREATE | 4A |
| `supabase/functions/analyze-voice-behavior/index.ts` | CREATE | 4B |
| `supabase/config.toml` | MODIFY | 4A, 4B |
| `supabase/migrations/...` | CREATE | 4A, 4B |
| `src/components/monitor/CallUploadTab.tsx` | MODIFY | 4A |
| `src/pages/Monitor.tsx` | MODIFY | 4A |
| `src/components/monitor/CoachingTicketTab.tsx` | MODIFY | 4A |
| `src/pages/CustomerFeedback.tsx` | MODIFY | 4B |
| `src/App.tsx` | MODIFY | 4C |
| `src/components/layout/BackgroundOperationsPanel.tsx` | CREATE | 4C |
| `src/components/layout/MainLayout.tsx` | MODIFY | 4C |
| `src/i18n/translations.ts` | MODIFY | 4D |
| Multiple page files | MODIFY (add t() calls) | 4D |
| `src/components/monitor/AIAnalysisReport.tsx` | MODIFY | 4E |
| `src/components/role-overview/OrganizationHierarchy.tsx` | MODIFY | 4F |

---

## Implementation Sequence

1. Database migration (add columns to call_audits + create voice_behavior_analysis table)
2. Create `full-call-audit` edge function (server-side pipeline orchestration)
3. Create `analyze-voice-behavior` edge function (customer feedback AI)
4. Update Monitor frontend (Full Audit button, background operation, auto-fill tabs, coaching validation)
5. Update Customer Feedback frontend (Voice Analysis tab, list view, summary dashboard)
6. Add `BackgroundOperationsProvider` to App + create `BackgroundOperationsPanel`
7. Expand Chinese translations in `translations.ts` + integrate t() across pages
8. Enhance TTS with global mute toggle and auto-play
9. Replace `OrganizationHierarchy.tsx` with live database-driven tree


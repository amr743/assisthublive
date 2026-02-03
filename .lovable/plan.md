

# Plan: Deploy Full System via Miro Workspace Integrations & Flow Logic

## Overview
Create a comprehensive Miro-powered visual deployment and documentation system that maps all frontend-backend integrations, data flows, and automation connections across the 51Talk AssistHub platform. This will enhance the existing Miro integration with interactive flow diagrams, live connection status, and deployment documentation.

## Current State Analysis
- **Existing Edge Functions**: 23 backend functions handling AI, auth, n8n webhooks, and data operations
- **Miro Integration**: `miro-workspace-config` edge function serves documentation structure
- **Frontend Components**: 16+ protected routes with role-based access
- **n8n Webhooks**: 3 automation flows (ticket routing, data sync, report generation)
- **`workspace` Secret**: Miro invitation link already configured

## Implementation Steps

### Step 1: Create Live Integration Flow Tracker
Build a new component that displays real-time status of all system integrations:

```text
IntegrationFlowDashboard.tsx
├── Connection Status Panel
│   ├── Supabase Connection ●
│   ├── n8n Webhooks Status ●
│   ├── Miro Workspace Link ●
│   └── AI Services Status ●
├── Flow Visualization
│   └── Interactive diagram linking to Miro documents
└── Quick Actions
    ├── Test Connection
    ├── Open Flow Diagram
    └── View Logs
```

### Step 2: Enhance Miro Workspace Configuration
Update `miro-workspace-config` edge function to include:
- Live deployment status per integration
- Flow connection health checks
- Deep links to specific flow diagrams
- Deployment history tracking

### Step 3: Create Flow-Specific Miro Documents
Define precise widget IDs for each integration flow in the Miro workspace:

| Flow Category | Documents | Widget Links |
|---------------|-----------|--------------|
| **Authentication** | Login Flow, RBAC Matrix, Session Management | Auth.tsx → create-user-credentials |
| **Live Call Processing** | Call Initiation, Transcription, Remark Generation | StartLiveCall → transcribe-call → generate-call-remark |
| **Quality Monitoring** | Audit Process, Scoring Logic, Coaching Triggers | Monitor → analyze-call-quality → generate-coaching-points |
| **Ticket Automation** | Smart Routing, Workload Balancing, Escalation | Tickets → n8n-ticket-routing → notifications |
| **Data Synchronization** | Metrics Import, KB Sync, Report Generation | MetricsDashboard → n8n-data-sync → Excel/PowerPoint |

### Step 4: Build Deployment Status Dashboard
Create `DeploymentStatusPanel.tsx` in System Settings:

```text
Deployment Status Dashboard
├── Edge Functions Status
│   ├── analyze-call-quality: Deployed ✓
│   ├── transcribe-call: Deployed ✓
│   ├── n8n-ticket-routing: Deployed ✓
│   └── ... (20 more functions)
├── Integration Connections
│   ├── Miro Workspace: Connected ✓
│   ├── n8n Webhooks: Active ✓
│   └── AI Models: Available ✓
└── Documentation Links
    └── [Open in Miro Workspace]
```

### Step 5: Update MiroBoardViewer with System Flows
Enhance `MiroBoardViewer.tsx` to include:
- System Architecture section (existing)
- Integration Flow Maps (new)
- Real-time connection indicators (new)
- One-click flow navigation (new)

### Step 6: Create Flow Connection Tester
Add utility function to test all integration endpoints:
- Validate edge function availability
- Test n8n webhook connectivity
- Verify Miro workspace access
- Report connection status

## Technical Details

### New Files to Create
1. `src/components/settings/IntegrationFlowDashboard.tsx` - Live integration status
2. `src/components/settings/DeploymentStatusPanel.tsx` - Deployment overview
3. `src/hooks/useIntegrationStatus.ts` - Hook for fetching connection status

### Files to Modify
1. `supabase/functions/miro-workspace-config/index.ts` - Add flow status endpoints
2. `src/components/coaching/MiroBoardViewer.tsx` - Add system flows section
3. `src/pages/SystemSettings.tsx` - Include new dashboard panels

### Enhanced Edge Function Schema

```text
miro-workspace-config Actions:
├── get_config (existing) - Returns doc structure
├── get_invitation (existing) - Returns workspace link
├── get_document_url (existing) - Returns widget deep links
├── get_integration_status (NEW) - Returns live connection status
└── get_flow_diagram (NEW) - Returns flow-specific Miro URLs
```

### Integration Flow Mapping (Complete)

```text
Frontend Component          Edge Functions                    Data Flow
─────────────────────────────────────────────────────────────────────────
Auth.tsx                 → create-user-credentials         → profiles, user_roles
                         → admin-key-login
                         → update-user-password

StartLiveCall.tsx        → transcribe-call                 → call_transcripts
                         → generate-call-remark            → ai_generated_remarks

Monitor.tsx              → analyze-call-quality            → quality_scores
                         → generate-coaching-points        → coaching_sessions
                         → audit-remark-screenshot         → audit_uploads

FiveTalkAssist.tsx       → fiftyone-talk-assist            → ai_conversations

KnowledgeBase.tsx        → firecrawl-search                → search_results
                         → web-rater-search

Tickets.tsx              → n8n-ticket-routing              → tickets
                         → send-coaching-notification      → notifications

MetricsDashboard.tsx     → n8n-data-sync                   → metrics_snapshots
                         → n8n-report-generation           → generated_reports
                         → generate-excel-report
                         → generate-powerpoint-review

CoachingHub.tsx          → generate-coaching-points        → coaching_sessions
                         → send-coaching-notification

CustomerProfile.tsx      → analyze-customer-sentiment      → sentiment_analysis
                         → generate-game-plan              → customer_plans
```

### Miro Document Structure (Updated)

```text
51Talk AssistHub System Workspace
├── Board: System Architecture (uXjVGHKq4pk=)
│   ├── Frame: High-Level Overview
│   ├── Frame: Tech Stack Reference
│   └── Frame: Security Model
│
├── Board: Frontend Flows
│   ├── Document: Authentication Flow Diagram
│   ├── Document: Live Call Processing Pipeline
│   ├── Document: Quality Monitoring Workflow
│   └── Document: Ticket Management System
│
├── Board: Backend Integration
│   ├── Table: Edge Functions Registry
│   ├── Diagram: n8n Webhook Flows
│   └── Document: API Contracts
│
└── Board: Data Architecture
    ├── Diagram: Database ERD
    ├── Table: RLS Policy Matrix
    └── Document: Data Sync Flows
```

## Security Considerations
- All flow status endpoints require JWT authentication
- Miro invitation link only accessible to management roles
- Sensitive connection details not exposed in UI
- Audit logging for workspace access

## User Experience
- One-click access to any integration flow documentation
- Visual status indicators for all connections
- Role-based visibility (management sees full details, agents see relevant flows)
- Integrated with existing Coaching Hub and System Settings

## Files Changed Summary
- 3 new frontend components created
- 1 new custom hook created
- 2 existing components enhanced
- 1 edge function updated
- No database changes required

## Success Criteria
- All 23 edge functions documented with Miro deep links
- Live connection status visible in System Settings
- n8n webhook flows mapped and accessible
- Integration flow diagrams navigable from UI
- Role-appropriate access controls enforced


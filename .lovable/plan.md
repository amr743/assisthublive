
# Plan: Integrate Miro Workspace for System Documentation

## Overview
Use the `workspace` secret (Miro invitation link) to create a comprehensive visual documentation system that maps all frontend-backend integration flows across the 51Talk AssistHub platform. This will enhance the existing MiroBoardViewer component and add a new System Architecture documentation feature.

## Current State Analysis
- **Existing Miro Integration**: `MiroBoardViewer.tsx` in Coaching Hub displays n8n workflow documentation from board `uXjVGHKq4pk=`
- **Backend Functions**: 23 edge functions handling various operations (auth, AI analysis, data sync, ticket routing, etc.)
- **n8n Integrations**: Report generation, ticket routing, and data sync webhooks
- **Frontend Pages**: 16+ protected routes with role-based access

## Implementation Steps

### Step 1: Create Miro Workspace Configuration Edge Function
Create a new edge function to securely serve the Miro workspace invitation link and board configurations:
- Fetch workspace secret for authorized users
- Return board URLs and widget IDs for system documentation
- Support role-based access to different documentation sections

### Step 2: Enhance MiroBoardViewer Component
Extend the existing component with new sections:
- System Architecture Overview (new)
- Frontend-Backend Integration Map (new)
- Edge Function Documentation (new)
- Keep existing n8n Workflow Documentation

### Step 3: Create System Architecture Miro Documents
Define document structure for the workspace with deep links to specific widgets:

```text
System Architecture Board Structure:
├── Overview
│   ├── High-Level Architecture Diagram
│   └── Technology Stack Reference
├── Frontend Integration Flows
│   ├── Authentication Flow (Auth.tsx → Supabase Auth)
│   ├── Live Call Flow (StartLiveCall → transcribe-call, generate-call-remark)
│   ├── Quality Monitor Flow (Monitor → analyze-call-quality, generate-coaching-points)
│   └── Ticket Management Flow (Tickets → n8n-ticket-routing)
├── Backend Edge Functions
│   ├── AI Functions (analyze-call-quality, generate-coaching-points, etc.)
│   ├── Integration Functions (n8n-*, firecrawl-search)
│   └── Admin Functions (create-user-credentials, admin-key-login)
└── Data Flows
    ├── Database Schema ERD
    ├── RLS Policy Matrix
    └── n8n Webhook Flows
```

### Step 4: Add System Docs Page or Settings Panel
Create a new documentation panel in System Settings:
- Architecture overview with Miro embed/links
- Interactive flow diagrams linking to Miro workspace
- Quick access to specific integration documentation

### Step 5: Create Frontend Documentation Component
Build `SystemArchitectureDocs.tsx` component:
- Displays categorized documentation links
- Uses workspace secret to construct invitation URLs
- Role-based visibility (Admin, BLM, Quality roles)

## Technical Details

### New Files to Create
1. `supabase/functions/miro-workspace-config/index.ts` - Edge function for workspace config
2. `src/components/settings/SystemArchitecturePanel.tsx` - Documentation panel component

### Files to Modify
1. `src/components/coaching/MiroBoardViewer.tsx` - Add system architecture section
2. `src/pages/SystemSettings.tsx` - Include new architecture panel

### Edge Function: miro-workspace-config

```text
Endpoint: POST /functions/v1/miro-workspace-config
Authentication: JWT required
Authorization: Admin, BLM, Quality, Team Leader roles

Request: { action: "get_config" | "get_invitation" }

Response: {
  workspaceName: "51Talk AssistHub System",
  invitationUrl: string (from workspace secret),
  boards: [
    { id, name, description, url, sections: [...] }
  ]
}
```

### Document Structure Constants

```text
SYSTEM_DOCS = [
  {
    category: "Architecture",
    documents: [
      { title: "System Overview", widgetId: "...", description: "..." },
      { title: "Tech Stack", widgetId: "...", description: "..." }
    ]
  },
  {
    category: "Frontend Flows",
    documents: [
      { title: "Authentication", widgetId: "...", description: "Auth → Supabase" },
      { title: "Live Call Processing", widgetId: "...", description: "..." },
      { title: "Quality Monitoring", widgetId: "...", description: "..." }
    ]
  },
  {
    category: "Backend Integration",
    documents: [
      { title: "Edge Functions Map", widgetId: "...", description: "..." },
      { title: "n8n Webhooks", widgetId: "...", description: "..." },
      { title: "Database Schema", widgetId: "...", description: "..." }
    ]
  }
]
```

### Integration Flow Mapping
The following frontend-backend flows will be documented:

| Frontend Component | Edge Function(s) | Description |
|-------------------|------------------|-------------|
| Auth.tsx | create-user-credentials | User authentication |
| StartLiveCall.tsx | transcribe-call, generate-call-remark | Live call processing |
| Monitor.tsx | analyze-call-quality, generate-coaching-points | Quality analysis |
| FiveTalkAssist.tsx | fiftyone-talk-assist | AI assistant |
| KnowledgeBase.tsx | firecrawl-search | Web search |
| Tickets.tsx | n8n-ticket-routing | Ticket assignment |
| MetricsDashboard.tsx | n8n-data-sync | Metrics import |

## Security Considerations
- Workspace invitation link stored securely in Supabase secrets
- Edge function validates JWT before returning workspace URL
- Role-based access restricts documentation to authorized roles
- No sensitive credentials exposed in Miro board content

## User Experience
- Quick access from System Settings page
- Direct deep links to specific flow documentation
- Integration with existing Miro Board Viewer in Coaching Hub
- Toast notifications guide users on how to access documentation

## Files Changed Summary
- 1 new edge function created
- 1 new component created
- 2 existing files modified
- No database changes required

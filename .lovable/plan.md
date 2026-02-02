
# Implementation Plan: Dashboard DPR Integration, AI Reports, and Tickets Enhancement

## Overview
This plan covers updating the SmallTeamView with DPR integration, creating AI-powered edge functions for report generation, and enhancing the tickets system with new features.

---

## Part 1: SmallTeamView DPR Integration

### Current State
The SmallTeamView component displays basic metrics (class consumption, referrals, quality, SOP) but lacks the full DPR report table that management views have.

### Changes Required
1. Import and integrate `DPRReportTable` component
2. Add `SOPBreakdownCard` for detailed SOP metrics per team member
3. Fetch small team member IDs using `get_small_team_members` database function
4. Add tabs for "Summary View" and "Detailed DPR"

### File Changes
**Modified: `src/components/dashboard/SmallTeamView.tsx`**
- Add DPRReportTable integration with agentIds filter for small team members
- Include SOPBreakdownCard showing aggregated team SOP metrics
- Add ExportReportsPanel for seniors/coaches to export their team data

---

## Part 2: AI-Powered Edge Functions

### 2.1 Generate Excel Report Edge Function
**New File: `supabase/functions/generate-excel-report/index.ts`**

Purpose: Generate formatted Excel reports using AI to structure and analyze data

Key Features:
- Accepts report type parameter (class_consumption, referrals, sop, dpr, quality)
- Queries relevant metrics data based on user's hierarchy access
- Uses Lovable AI to generate analysis summary for each report
- Returns CSV format with AI-generated insights column

### 2.2 Generate PowerPoint Review Edge Function
**New File: `supabase/functions/generate-powerpoint-review/index.ts`**

Purpose: Generate AI-powered presentations using Lean Six Sigma methodologies

Key Features:
- Accepts analysis type (swot, tows, pdca, dmaic, root_cause)
- Fetches historical metrics data for trend analysis
- Uses Lovable AI (gemini-3-pro-preview) for deep analysis
- Generates structured JSON output for presentation slides
- Updates `ai_generated_reports` table with generated content

AI Prompt Structure:
```text
You are a Lean Six Sigma analyst creating a performance review presentation.

Analysis Type: {swot|tows|pdca|dmaic|root_cause}
Period: {week|month|quarter|year}
Team Data: {metrics_json}

Generate a comprehensive analysis following the selected methodology.
Output JSON structure for presentation slides including:
- Executive Summary
- Key Metrics Overview  
- {Analysis Type} Breakdown
- Trends and Insights
- Action Plan for Next Period
- Recommendations
```

---

## Part 3: Tickets System Enhancement

### 3.1 Add Department Consultation Ticket Type

**Modified: `src/pages/Tickets.tsx`**
- Add `department_consultation` to ticket types enum
- Update type labels mapping
- Add filter option for department consultation

**Modified: `src/components/live-call/SubmitTicketDialog.tsx`**
- Update ticket types array to include:
  - Escalation
  - Agent Request
  - Customer Request
  - Department Consultation (new)

### 3.2 Screenshot Upload Feature

**New Component: `src/components/tickets/TicketScreenshotUploader.tsx`**
Based on existing `ScreenshotUploader.tsx` pattern:
- Drag & drop file upload
- Image preview with remove option
- Upload to `ticket-screenshots` storage bucket
- Return URL for ticket attachment

**Integration:**
- Add to ticket creation dialog
- Store URL in `tickets` table (uses existing schema)
- Display screenshot preview in ticket view

### 3.3 Assign Ticket Feature

**New Component: `src/components/tickets/AssignTicketDialog.tsx`**
Features:
- Searchable dropdown of agents (CRM names from profiles)
- Filter by team or search by name
- Shows agent's current ticket load
- Sets `assigned_to`, `assigned_by`, `assigned_at` fields

**Role-Based Access:**
| Role | Can Submit | Can Assign |
|------|------------|------------|
| Agent, Trainee | Yes | No |
| Senior, Coach | Yes | Yes (small team) |
| Team Leader+ | Yes | Yes (all) |

**Integration in Tickets.tsx:**
- Add "Assign Ticket" button next to "Submit Ticket" for authorized roles
- Update canAssignTickets logic to include senior_agent and coach
- Implement assignment flow with notification

---

## Part 4: Config Updates

**Modified: `supabase/config.toml`**
Add new edge functions:
```toml
[functions.generate-excel-report]
verify_jwt = false

[functions.generate-powerpoint-review]
verify_jwt = false
```

---

## Implementation Sequence

### Step 1: SmallTeamView Enhancement
1. Update SmallTeamView.tsx with DPR table integration
2. Add tabs for Summary/Detailed views
3. Include export capabilities

### Step 2: Edge Functions
1. Create generate-excel-report function with AI analysis
2. Create generate-powerpoint-review function with Lean Six Sigma methodologies
3. Update ExportReportsPanel to call edge functions
4. Update config.toml

### Step 3: Tickets Enhancement
1. Create TicketScreenshotUploader component
2. Create AssignTicketDialog component
3. Update Tickets.tsx with new type and features
4. Update SubmitTicketDialog with screenshot upload

---

## Technical Details

### SmallTeamView DPR Integration
```typescript
// Fetch small team member IDs
const { data: smallTeamIds } = await supabase.rpc('get_small_team_members', { _user_id: user.id });

// Pass to DPRReportTable
<DPRReportTable 
  title="Small Team DPR"
  agentIds={smallTeamIds}
  showExport={true}
/>
```

### AI Report Generation Pattern
```typescript
// Edge function uses shared AI fallback
const { response, usedFallback } = await callAIWithFallback({
  model: "google/gemini-3-pro-preview",
  messages: [
    { role: "system", content: LEAN_SIX_SIGMA_PROMPT },
    { role: "user", content: `Analyze: ${JSON.stringify(metricsData)}` }
  ],
  response_format: { type: "json_object" }
});
```

### Ticket Assignment Flow
```typescript
// AssignTicketDialog onAssign handler
const handleAssign = async (assigneeId: string) => {
  await supabase.from('tickets').update({
    assigned_to: assigneeId,
    assigned_by: user.id,
    assigned_at: new Date().toISOString(),
    status: 'in_progress'
  }).eq('id', ticketId);
  
  // Send notification
  await supabase.functions.invoke('send-coaching-notification', {
    body: { type: 'ticket_assigned', recipientId: assigneeId, ticketId }
  });
};
```

---

## Security Considerations

1. **Edge Functions**: Use `authenticateRequest` and `authorizeRole` helpers
2. **Ticket Assignment**: Verify assigner has appropriate role level
3. **Screenshot Upload**: Validate file type/size, use RLS on storage bucket
4. **Report Generation**: Scope data access to user's hierarchy

---

## Files to Create/Modify Summary

### New Files
- `supabase/functions/generate-excel-report/index.ts`
- `supabase/functions/generate-powerpoint-review/index.ts`
- `src/components/tickets/TicketScreenshotUploader.tsx`
- `src/components/tickets/AssignTicketDialog.tsx`

### Modified Files
- `src/components/dashboard/SmallTeamView.tsx`
- `src/pages/Tickets.tsx`
- `src/components/live-call/SubmitTicketDialog.tsx`
- `src/components/dashboard/ExportReportsPanel.tsx`
- `supabase/config.toml`

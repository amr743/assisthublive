

# Plan: Show Agent CRM Name on Monitor & Coaching Tickets

## Problem
The Monitor's agent selector only fetches `name` and `email` from profiles — not `crm_name`. The coaching ticket summary card shows the agent's display name but not their CRM name. The CoachingHub page doesn't resolve agent profiles at all, so team leaders can't identify agents by their CRM name.

## Changes

### 1. AgentSelector — fetch and pass CRM name
**File: `src/components/monitor/AgentSelector.tsx`**
- Add `crm_name` to the `Agent` interface and Supabase query
- Update `onChange` callback signature to include `crmName` as a third parameter
- Display CRM name in the dropdown items: `"Agent Name (CRM_NAME)"`

### 2. Monitor page — track CRM name in audit state
**File: `src/pages/Monitor.tsx`**
- Add `agentCrmName: string` to `auditData` state
- Update the `CallUploadTab` `onUpdate` handler to propagate `agentCrmName`
- Pass `agentCrmName` through to `CoachingTicketTab` via `auditData`

### 3. CallUploadTab — pass CRM name through
**File: `src/components/monitor/CallUploadTab.tsx`**
- Add `agentCrmName` to the `auditData` interface
- Update the `AgentSelector` `onChange` to capture the third `crmName` argument and call `onUpdate({ agentId, agentName, agentCrmName })`

### 4. CoachingTicketTab — display and persist CRM name
**File: `src/components/monitor/CoachingTicketTab.tsx`**
- Add `agentCrmName?: string` to `auditData` in props interface
- Show CRM name in the summary card below the agent's name (e.g., a muted badge)
- Store `agent_crm_name` in the `coaching_tickets` insert metadata (inside `coaching_points` JSON or as a top-level field if the column exists)

### 5. CoachingHub — resolve and display agent CRM names
**File: `src/pages/CoachingHub.tsx`**
- After fetching tickets, collect all unique `agent_id` values and batch-query `profiles` for `user_id, name, crm_name`
- Build a lookup map and display the CRM name alongside each ticket card header
- Show format: `"Agent Name (CRM_NAME)"` in ticket cards

## No database changes needed
The `profiles` table already has `crm_name`. The coaching ticket cards will resolve it at display time via a profile lookup.


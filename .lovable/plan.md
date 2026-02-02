
# Plan: Add Test Agent Data + Enhance MiroBoardViewer

## Overview
This plan covers two enhancements:
1. **Adding test agent data** via database migration so the ticket routing webhook can successfully assign tickets
2. **Enhancing the MiroBoardViewer** to display the 4 workflow documents discovered on the Miro board

---

## Part 1: Test Agent Data

Since profiles and user_roles are linked to auth.users (and we can't create auth users via SQL), we'll create a **seed data edge function** that can be called to populate test data. This is the safest approach for creating test users with proper auth integration.

### Database Changes
Create sample team data that doesn't require auth users:

```sql
-- Create a test team
INSERT INTO teams (id, name) VALUES 
  ('11111111-1111-1111-1111-111111111111', 'Alpha Team');
```

### Edge Function: `seed-test-data`
Creates test users with the Supabase Admin API:
- 3 test agents (agent1@test.com, agent2@test.com, agent3@test.com)
- 1 senior agent (senior1@test.com) 
- 1 team leader (tl1@test.com)

Each user will have:
- Auth account created via admin API
- Profile entry with team assignment
- Role entry in user_roles table

---

## Part 2: Enhanced MiroBoardViewer

### Current State
The component has:
- URL input for board exploration
- Placeholder UI for board items
- Static guidance text

### Proposed Enhancements

**Pre-configured workflow documents** - Show the 4 documents created on the board:

```text
┌─────────────────────────────────────────────────┐
│  Process Maps (Miro)                            │
├─────────────────────────────────────────────────┤
│  📄 n8n Workflow Documentation - Overview       │
│  📄 Automated Reports - Detailed Flow           │
│  📄 Smart Ticket Routing - Detailed Flow        │
│  📄 Data Synchronization - Detailed Flow        │
└─────────────────────────────────────────────────┘
```

**Code changes to `MiroBoardViewer.tsx`:**

1. Add hardcoded workflow documents data structure with:
   - Document title, type, and Miro widget ID
   - Direct links to each document on the board

2. Display workflow documents in a dedicated "Workflow Documentation" section:
   - Card layout with document icons
   - "Open in Miro" links that navigate directly to each document
   - Badge showing document type

3. Keep the explore functionality for discovering additional board content

---

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| `supabase/functions/seed-test-data/index.ts` | Create | Edge function to create test users |
| `src/components/coaching/MiroBoardViewer.tsx` | Modify | Add workflow documents display |

---

## Technical Details

### Edge Function Security
- Uses service role key (admin operations)
- Protected by authorization check (admin only)
- Follows existing `_shared/auth.ts` patterns

### MiroBoardViewer Updates
- Pre-configured documents with widget IDs from the Miro board
- Direct deep links: `https://miro.com/app/board/uXjVGHKq4pk=/?moveToWidget={widgetId}`
- Collapsible sections for Overview vs Detailed workflows

---

## Testing Plan
After implementation:
1. Call seed-test-data function to create test agents
2. Re-test n8n-ticket-routing webhook → should return successful assignment
3. Verify MiroBoardViewer shows all 4 documents
4. Test "Open in Miro" links navigate to correct documents

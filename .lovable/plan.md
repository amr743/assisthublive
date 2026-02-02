
# Implementation Plan: n8n Workflows and Navigation Fixes

## Current Status

### Routes Already Working
- `/team-email` → Outlook Integration (you're here now!)
- `/team-chat` → Teams Integration

### n8n Status
- Connected to: `assistanthub.app.n8n.cloud`
- Available workflows: **0** (need to create them)

### Miro Status
- The provided links are onboarding/invitation URLs
- After accepting the invitation, you'll get a board URL like: `https://miro.com/app/board/uXjVN...`

---

## Part 1: n8n Workflow Creation Guide

Since I cannot directly create workflows in your n8n instance (workflows must be created in the n8n UI), here are detailed blueprints for each workflow:

### Workflow 1: Automated Report Generation

**Purpose**: Generate and distribute daily/weekly DPR reports

**Trigger**: Schedule (Cron)
- Daily at 6:00 PM PHT (10:00 UTC)

**Nodes to Add**:
```text
1. Schedule Trigger
   └─ Cron: 0 10 * * * (daily at 6 PM PHT)

2. HTTP Request - Get Metrics
   └─ URL: https://pqbnkujddktdwjcszpep.supabase.co/rest/v1/metrics_snapshots
   └─ Headers: 
      - apikey: [your anon key]
      - Authorization: Bearer [service role key]
   └─ Query: select=*&snapshot_date=gte.{{ $now.minus(1, 'day').toISODate() }}

3. Code Node - Transform Data
   └─ Convert JSON to CSV format
   └─ Calculate summary statistics

4. HTTP Request - AI Analysis (optional)
   └─ Call generate-excel-report edge function
   └─ URL: https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/generate-excel-report

5. Email/Slack/Teams - Send Report
   └─ Attach CSV file
   └─ Include AI summary in body
```

### Workflow 2: Smart Ticket Routing

**Purpose**: Auto-assign tickets based on workload and expertise

**Trigger**: Webhook
- POST endpoint for new ticket creation

**Nodes to Add**:
```text
1. Webhook Trigger
   └─ Method: POST
   └─ Path: /ticket-routing

2. Switch Node - Check Ticket Type
   └─ Conditions:
      - escalation → Route to TL queue
      - department_consultation → Route to specialist
      - agent_request → Route to senior
      - customer_request → Route to available agent

3. HTTP Request - Get Available Agents
   └─ Query profiles table for team members
   └─ Filter by role and current ticket count

4. Code Node - Select Best Agent
   └─ Algorithm: Lowest current workload + matching expertise

5. HTTP Request - Assign Ticket
   └─ PATCH to tickets table
   └─ Set assigned_to, assigned_by, status

6. HTTP Request - Send Notification
   └─ Call send-coaching-notification edge function
   └─ Notify assigned agent
```

### Workflow 3: Data Synchronization

**Purpose**: Sync data between Excel imports, Notion, and dashboard

**Trigger**: Webhook (on file upload) + Schedule (hourly sync)

**Nodes to Add**:
```text
1. Webhook Trigger OR Schedule Trigger
   └─ Webhook: /data-sync
   └─ Schedule: Every hour

2. HTTP Request - Fetch Notion Data
   └─ Use Notion API to get knowledge base updates

3. Code Node - Compare & Transform
   └─ Compare Notion data with local database
   └─ Identify new/updated records

4. HTTP Request - Upsert to Supabase
   └─ POST to knowledge_base table
   └─ Use upsert for metrics_snapshots

5. HTTP Request - Trigger Dashboard Refresh
   └─ Optional webhook to notify frontend
```

### Workflow 4: Notion Knowledge Base Sync

**Purpose**: Two-way sync between Notion and app knowledge base

**Trigger**: Schedule (every 30 minutes)

**Nodes to Add**:
```text
1. Schedule Trigger
   └─ Every 30 minutes

2. Notion Node - Search Pages
   └─ Database: 51Talk Knowledge Base
   └─ Filter: last_edited_time > last_sync_time

3. Loop Over Items

4. HTTP Request - Upsert to Supabase
   └─ Table: knowledge_base
   └─ Match on notion_page_id

5. HTTP Request - Update Sync Timestamp
   └─ Store last successful sync time
```

### Workflow 5: Coaching Session Reminders

**Purpose**: Send reminders for upcoming coaching sessions

**Trigger**: Schedule (every 30 minutes)

**Nodes to Add**:
```text
1. Schedule Trigger
   └─ Every 30 minutes

2. HTTP Request - Get Upcoming Sessions
   └─ Query coaching_tickets table
   └─ Filter: scheduled_at between now and now+24h
   └─ Filter: reminder_sent = false

3. Loop Over Items

4. Email/Teams - Send Reminder
   └─ To: agent and coach
   └─ Include session details

5. HTTP Request - Mark Reminder Sent
   └─ Update coaching_tickets.reminder_sent = true
```

---

## Part 2: n8n Setup Steps

### Step 1: Enable MCP Access
1. Go to your n8n instance: `assistanthub.app.n8n.cloud`
2. Navigate to **Settings → MCP access**
3. Toggle **Enable MCP access**

### Step 2: Create Each Workflow
1. Click **+ Create Workflow**
2. Add nodes as described above
3. Test each workflow individually

### Step 3: Enable MCP for Each Workflow
1. Open workflow → **Settings** (gear icon)
2. Toggle **Available in MCP**
3. Save workflow

### Step 4: Verify Connection
After enabling, I can search for workflows and execute them from the app.

---

## Part 3: Miro Board Setup

### Current Issue
The links you provided are invitation URLs:
```
https://miro.com/welcomeonboard/...
```

### What's Needed
After accepting the invitation, navigate to your board and copy the URL from the browser. It should look like:
```
https://miro.com/app/board/uXjVN1234567=/
```

### Once You Have the Board URL
I can:
1. Explore the board contents
2. Create diagrams (flowcharts, UML, ERD)
3. Add documentation
4. Build process maps for 51Talk operations

---

## Part 4: Quick Navigation Reference

| Feature | Route | Status |
|---------|-------|--------|
| Team Email (Outlook) | `/team-email` | **Active** (you're here) |
| Team Chat (Teams) | `/team-chat` | Ready |
| System Settings (n8n) | `/system-settings` | Ready |
| Coaching Hub (Miro) | `/coaching-hub` | Ready |

---

## Recommended Next Steps

1. **Create n8n workflows** using the blueprints above
2. **Enable MCP access** for each workflow
3. **Accept Miro invitation** and share the direct board URL
4. **Test integrations** by navigating to `/team-chat` for Teams

---

## Technical Notes

### Supabase API for n8n
- **Base URL**: `https://pqbnkujddktdwjcszpep.supabase.co`
- **REST API**: `/rest/v1/[table_name]`
- **Edge Functions**: `/functions/v1/[function_name]`
- **Required Headers**:
  - `apikey`: Your anon key
  - `Authorization`: `Bearer [token]`
  - `Content-Type`: `application/json`

### n8n Webhook Edge Functions (READY TO USE)
These webhook endpoints are deployed and ready for n8n to call:

1. **Report Generation**: `POST https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-report-generation`
   - Body: `{"reportType": "daily_dpr" | "weekly_summary" | "quality_audit" | "coaching_progress", "format": "json" | "csv" | "summary"}`

2. **Ticket Routing**: `POST https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-ticket-routing`
   - Body: `{"ticketId": "uuid", "ticketType": "escalation" | "customer_request" | "agent_request" | "department_consultation", "priority": "high" | "medium" | "low"}`

3. **Data Sync**: `POST https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-data-sync`
   - Body: `{"syncType": "notion_kb" | "metrics_import" | "dpr_update" | "full_sync", "data": [...]}`

### Edge Functions Available
- `generate-excel-report` - AI-powered report generation
- `generate-powerpoint-review` - Lean Six Sigma presentations
- `send-coaching-notification` - Team notifications
- `transcribe-call` - Audio transcription
- `analyze-call-quality` - Quality scoring

### Miro Board
- **Direct Board URL**: `https://miro.com/app/board/uXjVGHKq4pk=/`
- Board is empty and ready for content creation

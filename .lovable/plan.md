

# n8n Workflow Creation and Navigation Guide

## Current Status Summary

### What's Already in Place

| Component | Status | Location |
|-----------|--------|----------|
| Teams Integration | Active | `/team-chat` (you're here now!) |
| Outlook Integration | Active | `/team-email` |
| Miro Board | Connected | `uXjVGHKq4pk=` (empty, ready for content) |
| n8n Instance | Connected | `assistanthub.app.n8n.cloud` |
| n8n Workflows | 0 available | Need to be created in n8n UI |

### Edge Functions Ready for n8n

Three webhook endpoints are deployed and waiting:

| Function | Endpoint | Purpose |
|----------|----------|---------|
| `n8n-report-generation` | `https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-report-generation` | Generate DPR, weekly, quality, coaching reports |
| `n8n-ticket-routing` | `https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-ticket-routing` | Auto-assign tickets by workload |
| `n8n-data-sync` | `https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-data-sync` | Sync Notion/Excel data to database |

---

## Part 1: Creating n8n Workflows

Since workflows must be created directly in the n8n UI, here are step-by-step instructions for each workflow:

### Workflow 1: Automated Report Generation

**Purpose**: Daily/weekly DPR reports sent via email

**n8n Setup Steps**:

1. Create new workflow: Click **+ Create Workflow**
2. Add **Schedule Trigger** node:
   - Type: Cron
   - Expression: `0 10 * * *` (daily at 6 PM PHT / 10:00 UTC)

3. Add **HTTP Request** node:
   - Method: `POST`
   - URL: `https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-report-generation`
   - Headers:
     - `Content-Type`: `application/json`
     - `apikey`: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxYm5rdWpkZGt0ZHdqY3N6cGVwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5ODY4MTEsImV4cCI6MjA4NTU2MjgxMX0.OlDVG0B4a9LnUwDuDk-xhV2Tr0aUlG02i3pJL4py7tc`
   - Body (JSON):
```json
{
  "reportType": "daily_dpr",
  "format": "csv"
}
```

4. Add **Email Send** node (Gmail, Outlook, or SMTP):
   - Subject: `Daily DPR Report - {{ $now.format('YYYY-MM-DD') }}`
   - Body: Include `{{ $json.summary }}`
   - Attachment: `{{ $json.data }}` (CSV content)

5. **Enable "Available in MCP"**: Workflow Settings → Toggle On

---

### Workflow 2: Smart Ticket Routing

**Purpose**: Auto-assign tickets based on type and agent workload

**n8n Setup Steps**:

1. Create new workflow
2. Add **Webhook** trigger:
   - Method: `POST`
   - Path: `/ticket-routing`
   - Copy the webhook URL for later use

3. Add **HTTP Request** node:
   - Method: `POST`
   - URL: `https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-ticket-routing`
   - Headers:
     - `Content-Type`: `application/json`
     - `apikey`: (same anon key as above)
   - Body:
```json
{
  "ticketId": "{{ $json.ticketId }}",
  "ticketType": "{{ $json.ticketType }}",
  "priority": "{{ $json.priority }}",
  "teamId": "{{ $json.teamId }}"
}
```

4. Add **Respond to Webhook** node:
   - Response: `{{ $json }}`

5. **Enable "Available in MCP"**

---

### Workflow 3: Notion Knowledge Base Sync

**Purpose**: Sync articles from Notion to the app

**n8n Setup Steps**:

1. Create new workflow
2. Add **Schedule Trigger**:
   - Expression: `*/30 * * * *` (every 30 minutes)

3. Add **Notion** node (Database Query):
   - Database: `51Talk Knowledge Base`
   - Filter: Last edited in past 30 minutes

4. Add **Code** node to transform data:
```javascript
return items.map(item => ({
  json: {
    title: item.json.properties.Name.title[0]?.plain_text,
    content: item.json.properties.Content?.rich_text[0]?.plain_text || '',
    category: item.json.properties.Category?.select?.name || 'General',
    notionPageId: item.json.id,
    tags: item.json.properties.Tags?.multi_select?.map(t => t.name) || []
  }
}));
```

5. Add **HTTP Request** node:
   - Method: `POST`
   - URL: `https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-data-sync`
   - Body:
```json
{
  "syncType": "notion_kb",
  "data": {{ $json }}
}
```

6. **Enable "Available in MCP"**

---

### Workflow 4: Metrics Data Import

**Purpose**: Import Excel metrics to dashboard

**n8n Setup Steps**:

1. Create new workflow
2. Add **Webhook** trigger:
   - Path: `/metrics-import`
   - Accepts file upload

3. Add **Spreadsheet File** node:
   - Parse uploaded Excel/CSV

4. Add **Code** node to map columns:
```javascript
return items.map(item => ({
  json: {
    agentCrmName: item.json['Agent Name'] || item.json['CRM Name'],
    teamName: item.json['Team'],
    dataType: 'class_consumption',
    class12PlusPct: parseFloat(item.json['12+ Class %']) || 0,
    qualityScore: parseFloat(item.json['Quality Score']) || 0
  }
}));
```

5. Add **HTTP Request** node:
   - URL: `https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-data-sync`
   - Body:
```json
{
  "syncType": "metrics_import",
  "data": {{ $json }}
}
```

6. **Enable "Available in MCP"**

---

### Workflow 5: Coaching Session Reminders

**Purpose**: Send reminders for upcoming sessions

**n8n Setup Steps**:

1. Create new workflow
2. Add **Schedule Trigger**:
   - Expression: `*/30 * * * *` (every 30 minutes)

3. Add **HTTP Request** node (Query upcoming sessions):
   - Method: `GET`
   - URL: `https://pqbnkujddktdwjcszpep.supabase.co/rest/v1/coaching_tickets`
   - Headers:
     - `apikey`: (anon key)
   - Query: `?status=eq.scheduled&scheduled_date=gte.{{ $now.toISODate() }}`

4. Add **Filter** node:
   - Keep sessions in next 24 hours

5. Add **Microsoft Teams** or **Email** node:
   - Send reminder to agent and coach

6. **Enable "Available in MCP"**

---

## Part 2: Critical Setup Steps in n8n

### Step 1: Enable MCP Access

1. Go to: `https://assistanthub.app.n8n.cloud`
2. Navigate to: **Settings → MCP access**
3. Toggle: **Enable MCP access**
4. Copy the MCP URL (already connected to Lovable)

### Step 2: Enable Each Workflow for MCP

For EACH workflow you create:
1. Open the workflow
2. Click the **Settings** (gear) icon
3. Toggle **"Available in MCP"** ON
4. Save the workflow

Without this step, workflows won't be visible to the Lovable agent!

---

## Part 3: Navigation Quick Reference

| Feature | Route | How to Access |
|---------|-------|---------------|
| Microsoft Teams Chat | `/team-chat` | Sidebar → Communication → Team Chat |
| Outlook Email | `/team-email` | Sidebar → Communication → Team Email |
| n8n Workflow Panel | `/system-settings` | Sidebar → System Settings → Automations tab |
| Miro Board Viewer | `/coaching-hub` | Sidebar → Coaching Hub → View Miro Board |
| Tickets | `/tickets` | Sidebar → Tickets |

---

## Part 4: Miro Board Content

The connected board (`uXjVGHKq4pk=`) is currently empty. Once you add content to the board in Miro, I can:

- Explore frames, documents, and diagrams
- Create process flowcharts for 51Talk operations
- Add documentation directly to the board
- Build training materials with UML diagrams

To add diagrams, ask me: *"Create a call quality audit flowchart on the Miro board"*

---

## Part 5: API Reference for n8n

### Report Generation Endpoint

**URL**: `POST /functions/v1/n8n-report-generation`

**Payload Options**:
```json
{
  "reportType": "daily_dpr" | "weekly_summary" | "quality_audit" | "coaching_progress",
  "format": "json" | "csv" | "summary",
  "dateRange": {
    "start": "2024-01-01",
    "end": "2024-01-31"
  },
  "teamId": "optional-uuid"
}
```

### Ticket Routing Endpoint

**URL**: `POST /functions/v1/n8n-ticket-routing`

**Payload**:
```json
{
  "ticketId": "uuid",
  "ticketType": "escalation" | "customer_request" | "agent_request" | "department_consultation",
  "priority": "high" | "medium" | "low",
  "teamId": "optional-uuid"
}
```

### Data Sync Endpoint

**URL**: `POST /functions/v1/n8n-data-sync`

**Payload Options**:
```json
{
  "syncType": "notion_kb" | "metrics_import" | "dpr_update" | "full_sync",
  "data": [
    // Array of records matching the sync type
  ]
}
```

---

## Next Steps

1. **Create workflows in n8n** using the blueprints above
2. **Enable "Available in MCP"** for each workflow
3. **Test each workflow** individually before enabling
4. Once enabled, ask me: *"Show me available n8n workflows"* to verify

After you create the workflows, I'll be able to:
- Execute them on demand
- Pass data to them
- Monitor their results


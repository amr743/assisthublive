

# Miro Workflow Diagrams for Automation Processes

## Overview

Create three comprehensive flowchart diagrams on your Miro board that document the automation workflows for:
1. **Automated Reports** - DPR, weekly summaries, quality audits
2. **Smart Ticket Routing** - Workload-based assignment logic  
3. **Data Synchronization** - Notion KB, metrics, and DPR updates

These diagrams will serve as visual documentation accessible via the Coaching Hub's Miro Board Viewer.

---

## Diagram 1: Automated Reports Workflow

```text
+------------------+     +-----------------+     +------------------+
| Schedule Trigger | --> | Report Type     | --> | Query Database   |
| (Daily 6PM)      |     | Detection       |     | Tables           |
+------------------+     +-----------------+     +------------------+
                                                         |
         +------------------------------------------+----+
         |                    |                    |
         v                    v                    v
+----------------+   +----------------+   +------------------+
| Daily DPR      |   | Weekly Summary |   | Quality Audit    |
| - dpr_reports  |   | - metrics      |   | - call_audits    |
| - agents data  |   | - coaching     |   | - scores         |
+----------------+   +----------------+   +------------------+
         |                    |                    |
         +--------------------+--------------------+
                              |
                              v
                    +------------------+
                    | Calculate        |
                    | Aggregates       |
                    +------------------+
                              |
                              v
                    +------------------+
                    | Format Output    |
                    | (JSON/CSV/PDF)   |
                    +------------------+
                              |
                              v
                    +------------------+
                    | Send via Email/  |
                    | Teams/Dashboard  |
                    +------------------+
```

---

## Diagram 2: Smart Ticket Routing Workflow

```text
+------------------+
| New Ticket       |
| Created          |
+------------------+
         |
         v
+------------------+
| Ticket Type?     |
+------------------+
    |   |   |   |
    v   v   v   v
+-----+ +-----+ +-----+ +-----+
|Escal| |Agent| |Cust | |Dept |
|ation| |Req  | |Req  | |Cons |
+-----+ +-----+ +-----+ +-----+
    |   |   |   |
    v   v   v   v
+-------+ +-------+ +-------+ +-------+
|Team   | |Senior | |Agent  | |Quality|
|Leader | |Agent  | |       | |       |
+-------+ +-------+ +-------+ +-------+
         \    |    /    /
          v   v   v   v
        +------------------+
        | Query Available  |
        | Agents by Role   |
        +------------------+
                 |
                 v
        +------------------+
        | Check Workload   |
        | (Open Tickets)   |
        +------------------+
                 |
                 v
        +------------------+
        | Select Agent with|
        | Lowest Workload  |
        +------------------+
                 |
                 v
        +------------------+
        | Assign Ticket &  |
        | Send Notification|
        +------------------+
```

---

## Diagram 3: Data Synchronization Workflow

```text
+------------------+     +------------------+
| External Source  |     | Webhook Trigger  |
| (Notion/Excel)   | --> | n8n-data-sync    |
+------------------+     +------------------+
                                  |
                                  v
                         +------------------+
                         | Sync Type?       |
                         +------------------+
            +------------|-------------+----+
            |            |             |    |
            v            v             v    v
    +----------+  +----------+  +--------+  +-------+
    |Notion KB |  |Metrics   |  |DPR     |  |Full   |
    |Sync      |  |Import    |  |Update  |  |Sync   |
    +----------+  +----------+  +--------+  +-------+
            |            |             |
            v            v             v
    +----------+  +----------+  +--------+
    |knowledge_|  |metrics_  |  |dpr_    |
    |articles  |  |snapshots |  |reports |
    +----------+  +----------+  +--------+
            |            |             |
            +------------+-------------+
                         |
                         v
                +------------------+
                | Log Results      |
                | Records/Errors   |
                +------------------+
                         |
                         v
                +------------------+
                | Dashboard Update |
                | Notification     |
                +------------------+
```

---

## Implementation Steps

### Phase 1: Create Automated Reports Flowchart
- Position at x=0, y=0 on the Miro board
- Use color scheme: Blue for triggers, Yellow for processes, Green for outputs
- Include clusters for "Data Sources", "Processing", and "Delivery"

### Phase 2: Create Ticket Routing Flowchart  
- Position at x=2000, y=0 (offset to avoid overlap)
- Use color scheme: Orange for decisions, Blue for roles, Green for actions
- Include clusters for "Ticket Types", "Role Mapping", and "Assignment"

### Phase 3: Create Data Sync Flowchart
- Position at x=4000, y=0 
- Use color scheme: Purple for sources, Yellow for sync types, Green for database tables
- Include clusters for "Sources", "Sync Operations", and "Output"

### Phase 4: Create Documentation Doc
- Add a summary document on the board explaining:
  - Edge function endpoints
  - Webhook URLs for n8n integration
  - Expected payloads and responses

---

## Technical Details

### Edge Function Endpoints (Already Deployed)

| Function | Purpose | Trigger |
|----------|---------|---------|
| `n8n-report-generation` | Generate DPR, weekly, quality, coaching reports | Webhook |
| `n8n-ticket-routing` | Smart workload-based ticket assignment | Webhook |
| `n8n-data-sync` | Sync Notion/Excel data to database | Webhook |

### n8n Webhook URLs

```text
Reports:  https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-report-generation
Tickets:  https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-ticket-routing
Data:     https://pqbnkujddktdwjcszpep.supabase.co/functions/v1/n8n-data-sync
```

### Report Types Supported
- `daily_dpr` - Agent performance metrics
- `weekly_summary` - Metrics and coaching overview
- `quality_audit` - Call audit scores and status
- `coaching_progress` - Session counts and minutes

### Ticket Types and Role Mapping
- `escalation` → Team Leader
- `agent_request` → Senior Agent  
- `customer_request` → Agent
- `department_consultation` → Quality

### Sync Types Supported
- `notion_kb` - Knowledge base articles
- `metrics_import` - Excel/external metrics
- `dpr_update` - DPR report data
- `full_sync` - Comprehensive sync

---

## Files Affected

| Action | Location | Purpose |
|--------|----------|---------|
| Create | Miro Board `uXjVGHKq4pk=` | 3 flowchart diagrams |
| Create | Miro Board | Documentation doc |

---

## Expected Outcome

After implementation, you will have:
1. Three professional flowchart diagrams visualizing the automation workflows
2. A documentation document with technical details
3. All diagrams accessible via the Coaching Hub's Miro Board Viewer
4. Clear visual reference for team training and onboarding


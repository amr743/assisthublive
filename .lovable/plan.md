

# Google Cloud Backend SharePoint History Integration Plan

## Overview
This plan creates a robust backend sync history system that tracks all data operations, integrates with Google Cloud for stable storage/backup, and connects through Miro documentation and n8n workflows for improved traceability and automation.

---

## Current State Analysis

The project currently has:
- **SharePointDatabase.tsx** - Admin-only page with static mock data (45,231 records shown)
- **LeadsImporter** - CSV/Excel import for leads with basic logging
- **n8n-data-sync** - Webhook for Notion KB, metrics import, DPR updates
- **Miro workspace** - Documentation with Board ID `uXjVGHKq4pk=`
- **Google integration** - Gmail/Chat proxies just added

**Gap identified**: No comprehensive sync history tracking, no real-time backend stats, and limited visibility into data flow operations.

---

## Technical Architecture

```text
┌─────────────────────────────────────────────────────────────────────┐
│                    Frontend (SharePoint Database)                    │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │ SyncHistoryPanel │  │ BackendStatsCard │  │ DataFlowMonitor  │  │
│  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘  │
└───────────┼─────────────────────┼─────────────────────┼──────────────┘
            │                     │                     │
            ▼                     ▼                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Backend Edge Functions                            │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────┐  │
│  │backend-sync-    │  │google-drive-    │  │n8n-sync-history     │  │
│  │history          │  │backup           │  │                     │  │
│  └────────┬────────┘  └────────┬────────┘  └──────────┬──────────┘  │
└───────────┼─────────────────────┼─────────────────────┼──────────────┘
            │                     │                     │
            ▼                     ▼                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│              Database (sync_operations + sync_history)               │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │ sync_operations │ sync_history │ backend_metrics │ data_flows │  │
│  └───────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
            │                     │                     │
            ▼                     ▼                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│               External Integrations                                  │
│  ┌───────────────┐  ┌───────────────┐  ┌─────────────────────────┐  │
│  │ Google Drive  │  │ n8n Webhooks  │  │ Miro Documentation      │  │
│  │ (Backup)      │  │ (Automation)  │  │ (Visual Flows)          │  │
│  └───────────────┘  └───────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Plan

### Phase 1: Database Schema for Sync History

**New Tables:**

1. **sync_operations** - Tracks all backend sync operations
   - `id` (uuid, PK)
   - `operation_type` (enum: import, export, backup, sync, delete)
   - `source_system` (text: n8n, manual, google_drive, notion)
   - `target_table` (text)
   - `status` (enum: pending, in_progress, completed, failed)
   - `records_processed` (integer)
   - `records_failed` (integer)
   - `error_details` (jsonb)
   - `triggered_by` (uuid, FK to profiles)
   - `started_at` (timestamptz)
   - `completed_at` (timestamptz)
   - `metadata` (jsonb)

2. **backend_metrics** - Real-time backend statistics
   - `id` (uuid, PK)
   - `metric_date` (date)
   - `total_records` (integer) - per table counts
   - `table_name` (text)
   - `sync_operations_count` (integer)
   - `last_sync_at` (timestamptz)
   - `data_size_bytes` (bigint)
   - `created_at` (timestamptz)

3. **data_flow_logs** - Tracks data movement through the system
   - `id` (uuid, PK)
   - `flow_name` (text: notion_to_kb, excel_to_metrics, n8n_to_dpr)
   - `source_endpoint` (text)
   - `destination_table` (text)
   - `payload_hash` (text)
   - `processing_time_ms` (integer)
   - `created_at` (timestamptz)

### Phase 2: Edge Functions

**2.1 backend-sync-history**
New edge function to manage sync history operations:
- `GET /` - List sync operations with filters
- `POST /start` - Record start of sync operation
- `POST /complete` - Record completion with stats
- `POST /fail` - Record failure with error details
- `GET /stats` - Get aggregated backend statistics

**2.2 google-drive-backup**
New edge function for Google Drive backup integration:
- `POST /backup` - Create backup of specified table data
- `GET /backups` - List available backups
- `POST /restore` - Restore from backup
- `GET /status` - Check backup service status

**2.3 Update n8n-data-sync**
Enhance existing function to log all operations:
- Add sync history logging for every operation
- Track processing time and record counts
- Log to data_flow_logs table

### Phase 3: Frontend Components

**3.1 SyncHistoryPanel**
New component showing real-time sync activity:
- Live sync operation list with status indicators
- Filter by operation type, source, date range
- Details modal with full operation info
- Export sync history to CSV

**3.2 BackendStatsCard**
Real-time backend statistics:
- Total records per table (live counts)
- Sync operations today/week/month
- Success/failure rate visualization
- Data growth trends chart

**3.3 DataFlowMonitor**
Visual data flow tracking:
- Active data flows with status
- Processing times and throughput
- Error alerts and notifications
- Link to Miro flow diagrams

**3.4 Update SharePointDatabase.tsx**
Replace mock data with real metrics:
- Real record counts from backend_metrics
- Recent sync operations panel
- Data category stats from live queries
- Quick actions with sync status

### Phase 4: n8n Workflow Enhancements

**4.1 Sync History Webhook**
New n8n workflow endpoint that:
- Receives sync completion notifications
- Updates dashboard metrics
- Triggers alerts on failures
- Logs to external monitoring (optional)

**4.2 Backup Automation Workflow**
Daily backup automation:
- Scheduled trigger for key tables
- Export to Google Drive backup folder
- Retention policy management
- Notification on backup completion/failure

### Phase 5: Miro Documentation Updates

Update Miro workspace (Board ID: uXjVGHKq4pk=) with:
- New "Backend Sync History" flow diagram
- Google Drive backup integration flow
- Updated n8n webhook documentation
- Data flow monitoring architecture

---

## Files to Create

| File | Purpose |
|------|---------|
| `supabase/functions/backend-sync-history/index.ts` | Sync history management API |
| `supabase/functions/google-drive-backup/index.ts` | Google Drive backup operations |
| `src/components/sharepoint/SyncHistoryPanel.tsx` | Sync history UI component |
| `src/components/sharepoint/BackendStatsCard.tsx` | Real-time stats display |
| `src/components/sharepoint/DataFlowMonitor.tsx` | Data flow visualization |
| `src/hooks/useSyncHistory.ts` | Sync history data hook |
| `src/hooks/useBackendMetrics.ts` | Backend metrics hook |

## Files to Modify

| File | Changes |
|------|---------|
| `src/pages/SharePointDatabase.tsx` | Replace mock data with real metrics, add new panels |
| `supabase/functions/n8n-data-sync/index.ts` | Add sync history logging |
| `supabase/functions/n8n-ticket-routing/index.ts` | Add operation logging |
| `src/hooks/useIntegrationStatus.ts` | Add sync history status checks |
| `supabase/config.toml` | Add new edge function configs |

---

## Database Migrations Required

1. Create `sync_operations` table with RLS policies
2. Create `backend_metrics` table with automatic aggregation
3. Create `data_flow_logs` table for audit trail
4. Add database triggers to auto-update backend_metrics on table changes

---

## Security Considerations

- All sync operations logged with user attribution
- Admin-only access to sync history management
- RLS policies restrict access based on role hierarchy
- Google Drive backup encrypted at rest
- n8n webhooks secured with HMAC signatures (existing)

---

## API Keys/Secrets Required

The Google integration secrets (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) already exist. For Drive backup:
- Google Drive API scope must be added to OAuth consent
- May need additional scope: `https://www.googleapis.com/auth/drive.file`

---

## Testing Checklist

After implementation:
1. Verify sync operations are logged for all n8n imports
2. Test manual import logging in LeadsImporter
3. Verify real-time stats update on SharePoint page
4. Test Google Drive backup create/restore cycle
5. Confirm Miro documentation links work
6. Verify RLS policies restrict access correctly

---

## Summary

This integration creates a comprehensive backend history system that:
- Tracks all data sync operations with full audit trail
- Provides real-time backend statistics on the SharePoint page
- Enables Google Drive backup for data resilience
- Enhances n8n workflows with better logging
- Documents all flows in Miro for team reference

The result is a more stable, traceable, and manageable backend with clear visibility into all data operations.


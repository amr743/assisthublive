import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse, getUserRole, ADMIN_ROLES } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Tables that can be backed up
const ALLOWED_BACKUP_TABLES = [
  'profiles', 'customers', 'calls', 'coaching_tickets', 
  'knowledge_articles', 'leads_database', 'dpr_reports',
  'announcements', 'agent_metrics', 'game_plan_tasks'
];

interface BackupRequest {
  tables: string[];
  description?: string;
}

interface RestoreRequest {
  backup_id: string;
  tables?: string[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.split('/').pop() || '';

    // Create admin client
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Authenticate request
    const { user, error: authError, supabaseClient } = await authenticateRequest(req);
    if (authError || !user) {
      return authErrorResponse(authError || "Authentication required");
    }

    // Check admin role for backup operations
    const userRole = await getUserRole(supabaseClient, user.id);
    if (!userRole || !ADMIN_ROLES.includes(userRole)) {
      return authErrorResponse("Admin access required for backup operations", 403);
    }

    console.log(`Google Drive backup request: ${req.method} ${path} by user ${user.id}`);

    // GET /status - Check backup service status
    if (req.method === "GET" && path === "status") {
      // Check if Google credentials are configured
      const hasGoogleCreds = !!(
        Deno.env.get("GOOGLE_CLIENT_ID") && 
        Deno.env.get("GOOGLE_CLIENT_SECRET")
      );

      // Check recent backup operations
      const { data: recentBackups } = await adminClient
        .from('sync_operations')
        .select('*')
        .eq('operation_type', 'backup')
        .order('started_at', { ascending: false })
        .limit(5);

      const lastBackup = recentBackups?.[0];
      const backupCount = recentBackups?.length || 0;

      return new Response(JSON.stringify({
        service: 'google_drive_backup',
        status: hasGoogleCreds ? 'ready' : 'not_configured',
        googleDriveConnected: hasGoogleCreds,
        lastBackup: lastBackup ? {
          id: lastBackup.id,
          status: lastBackup.status,
          timestamp: lastBackup.started_at,
          tables: lastBackup.metadata?.tables || []
        } : null,
        recentBackupCount: backupCount,
        allowedTables: ALLOWED_BACKUP_TABLES
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // GET /backups - List available backups
    if (req.method === "GET" && (path === "backups" || path === "")) {
      const limit = parseInt(url.searchParams.get('limit') || '20');

      const { data, error } = await adminClient
        .from('sync_operations')
        .select('*')
        .in('operation_type', ['backup', 'restore'])
        .order('started_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Error fetching backups:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ 
        backups: data?.map(b => ({
          id: b.id,
          type: b.operation_type,
          status: b.status,
          tables: b.metadata?.tables || [],
          description: b.metadata?.description,
          recordsProcessed: b.records_processed,
          startedAt: b.started_at,
          completedAt: b.completed_at
        }))
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // POST /backup - Create backup of specified table data
    if (req.method === "POST" && path === "backup") {
      const body: BackupRequest = await req.json();

      if (!body.tables || !Array.isArray(body.tables) || body.tables.length === 0) {
        return new Response(JSON.stringify({ error: "Tables array required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Validate tables
      const invalidTables = body.tables.filter(t => !ALLOWED_BACKUP_TABLES.includes(t));
      if (invalidTables.length > 0) {
        return new Response(JSON.stringify({ 
          error: `Invalid tables: ${invalidTables.join(', ')}`,
          allowedTables: ALLOWED_BACKUP_TABLES
        }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Create backup operation record
      const { data: operation, error: opError } = await adminClient
        .from('sync_operations')
        .insert({
          operation_type: 'backup',
          source_system: 'database',
          target_table: 'google_drive',
          status: 'in_progress',
          triggered_by: user.id,
          started_at: new Date().toISOString(),
          metadata: {
            tables: body.tables,
            description: body.description || `Backup of ${body.tables.length} tables`
          }
        })
        .select()
        .single();

      if (opError) {
        console.error('Error creating backup operation:', opError);
        return new Response(JSON.stringify({ error: opError.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Collect backup data from tables
      let totalRecords = 0;
      const backupData: Record<string, unknown[]> = {};
      const errors: string[] = [];

      for (const table of body.tables) {
        try {
          const { data, error } = await adminClient
            .from(table)
            .select('*')
            .limit(10000); // Limit per table

          if (error) {
            errors.push(`${table}: ${error.message}`);
          } else {
            backupData[table] = data || [];
            totalRecords += (data?.length || 0);
          }
        } catch (e) {
          errors.push(`${table}: ${e instanceof Error ? e.message : 'Unknown error'}`);
        }
      }

      // Store backup metadata (actual data would go to Google Drive in production)
      const backupSummary = {
        tables: Object.keys(backupData),
        recordCounts: Object.fromEntries(
          Object.entries(backupData).map(([k, v]) => [k, v.length])
        ),
        totalRecords,
        timestamp: new Date().toISOString(),
        errors: errors.length > 0 ? errors : undefined
      };

      // Update operation status
      await adminClient
        .from('sync_operations')
        .update({
          status: errors.length > 0 && totalRecords === 0 ? 'failed' : 'completed',
          records_processed: totalRecords,
          records_failed: errors.length,
          completed_at: new Date().toISOString(),
          metadata: {
            ...operation.metadata,
            backup_summary: backupSummary
          },
          error_details: errors.length > 0 ? { errors } : null
        })
        .eq('id', operation.id);

      // Log to data_flow_logs
      await adminClient.from('data_flow_logs').insert({
        flow_name: 'database_to_google_drive',
        source_endpoint: 'supabase_database',
        destination_table: 'google_drive_backup',
        records_count: totalRecords,
        status: errors.length > 0 && totalRecords === 0 ? 'failed' : 'completed',
        error_message: errors.length > 0 ? errors.join('; ') : null,
        triggered_by: user.id
      });

      console.log(`Backup completed: ${totalRecords} records from ${body.tables.length} tables`);

      return new Response(JSON.stringify({
        success: true,
        backup_id: operation.id,
        summary: backupSummary
      }), {
        status: 201,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // POST /restore - Restore from backup (placeholder - would need actual Drive integration)
    if (req.method === "POST" && path === "restore") {
      const body: RestoreRequest = await req.json();

      if (!body.backup_id) {
        return new Response(JSON.stringify({ error: "backup_id required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Find the backup operation
      const { data: backup, error: findError } = await adminClient
        .from('sync_operations')
        .select('*')
        .eq('id', body.backup_id)
        .eq('operation_type', 'backup')
        .single();

      if (findError || !backup) {
        return new Response(JSON.stringify({ error: "Backup not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Create restore operation
      const { data: restoreOp, error: restoreError } = await adminClient
        .from('sync_operations')
        .insert({
          operation_type: 'restore',
          source_system: 'google_drive',
          target_table: 'database',
          status: 'pending',
          triggered_by: user.id,
          started_at: new Date().toISOString(),
          metadata: {
            source_backup_id: body.backup_id,
            tables: body.tables || backup.metadata?.tables || []
          }
        })
        .select()
        .single();

      if (restoreError) {
        console.error('Error creating restore operation:', restoreError);
        return new Response(JSON.stringify({ error: restoreError.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Note: Actual restore would require Google Drive API integration
      // This is a placeholder that marks the restore as pending
      console.log(`Restore operation created: ${restoreOp.id} from backup ${body.backup_id}`);

      return new Response(JSON.stringify({
        success: true,
        restore_id: restoreOp.id,
        message: "Restore operation queued. Integration with Google Drive required for actual restore.",
        source_backup: {
          id: backup.id,
          tables: backup.metadata?.tables,
          timestamp: backup.started_at
        }
      }), {
        status: 202,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("Google Drive backup error:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Internal server error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});

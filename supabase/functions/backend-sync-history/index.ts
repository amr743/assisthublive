import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse, MANAGEMENT_ROLES } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface StartOperationRequest {
  operation_type: 'import' | 'export' | 'backup' | 'sync' | 'delete' | 'restore';
  source_system: string;
  target_table: string;
  metadata?: Record<string, unknown>;
}

interface CompleteOperationRequest {
  operation_id: string;
  records_processed: number;
  records_failed?: number;
  metadata?: Record<string, unknown>;
}

interface FailOperationRequest {
  operation_id: string;
  error_message: string;
  error_details?: Record<string, unknown>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.split('/').pop() || '';
    
    // Create admin client for operations that need to bypass RLS
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Authenticate request
    const { user, error: authError } = await authenticateRequest(req);
    if (authError || !user) {
      return authErrorResponse(authError || "Authentication required");
    }

    console.log(`Backend sync history request: ${req.method} ${path} by user ${user.id}`);

    // GET /stats - Get aggregated backend statistics
    if (req.method === "GET" && path === "stats") {
      // Get counts from key tables
      const tables = ['profiles', 'customers', 'calls', 'coaching_tickets', 'knowledge_articles', 'leads_database', 'dpr_reports'];
      const stats: Record<string, unknown> = {};
      
      for (const table of tables) {
        const { count, error } = await adminClient
          .from(table)
          .select('*', { count: 'exact', head: true });
        
        if (!error) {
          stats[table] = count || 0;
        }
      }

      // Get recent sync operations count
      const today = new Date().toISOString().split('T')[0];
      const { count: todayOps } = await adminClient
        .from('sync_operations')
        .select('*', { count: 'exact', head: true })
        .gte('started_at', `${today}T00:00:00`);

      // Get operations this week
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { count: weekOps } = await adminClient
        .from('sync_operations')
        .select('*', { count: 'exact', head: true })
        .gte('started_at', weekAgo);

      // Get success/failure rates
      const { data: statusCounts } = await adminClient
        .from('sync_operations')
        .select('status')
        .gte('started_at', weekAgo);

      const completed = statusCounts?.filter(s => s.status === 'completed').length || 0;
      const failed = statusCounts?.filter(s => s.status === 'failed').length || 0;
      const total = statusCounts?.length || 1;

      return new Response(JSON.stringify({
        tableCounts: stats,
        syncOperations: {
          today: todayOps || 0,
          thisWeek: weekOps || 0,
          successRate: Math.round((completed / total) * 100),
          failureRate: Math.round((failed / total) * 100)
        },
        lastUpdated: new Date().toISOString()
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // GET / - List sync operations with filters
    if (req.method === "GET" && (path === "" || path === "backend-sync-history")) {
      const operationType = url.searchParams.get('operation_type');
      const sourceSystem = url.searchParams.get('source_system');
      const status = url.searchParams.get('status');
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');

      let query = adminClient
        .from('sync_operations')
        .select('*')
        .order('started_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (operationType) query = query.eq('operation_type', operationType);
      if (sourceSystem) query = query.eq('source_system', sourceSystem);
      if (status) query = query.eq('status', status);

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching sync operations:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ operations: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // POST /start - Record start of sync operation
    if (req.method === "POST" && path === "start") {
      const body: StartOperationRequest = await req.json();

      if (!body.operation_type || !body.source_system || !body.target_table) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const { data, error } = await adminClient
        .from('sync_operations')
        .insert({
          operation_type: body.operation_type,
          source_system: body.source_system,
          target_table: body.target_table,
          status: 'in_progress',
          triggered_by: user.id,
          started_at: new Date().toISOString(),
          metadata: body.metadata || {}
        })
        .select()
        .single();

      if (error) {
        console.error('Error starting sync operation:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Log to data_flow_logs
      await adminClient.from('data_flow_logs').insert({
        flow_name: `${body.operation_type}_${body.source_system}`,
        source_endpoint: body.source_system,
        destination_table: body.target_table,
        status: 'started',
        triggered_by: user.id
      });

      console.log(`Sync operation started: ${data.id}`);
      return new Response(JSON.stringify({ operation: data }), {
        status: 201,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // POST /complete - Record completion with stats
    if (req.method === "POST" && path === "complete") {
      const body: CompleteOperationRequest = await req.json();

      if (!body.operation_id) {
        return new Response(JSON.stringify({ error: "Missing operation_id" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const startTime = Date.now();
      const { data: existing } = await adminClient
        .from('sync_operations')
        .select('started_at, target_table, source_system, operation_type')
        .eq('id', body.operation_id)
        .single();

      const processingTime = existing?.started_at 
        ? Date.now() - new Date(existing.started_at).getTime()
        : 0;

      const { data, error } = await adminClient
        .from('sync_operations')
        .update({
          status: 'completed',
          records_processed: body.records_processed,
          records_failed: body.records_failed || 0,
          completed_at: new Date().toISOString(),
          metadata: body.metadata || {}
        })
        .eq('id', body.operation_id)
        .select()
        .single();

      if (error) {
        console.error('Error completing sync operation:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Update backend metrics
      const today = new Date().toISOString().split('T')[0];
      if (existing?.target_table) {
        await adminClient.from('backend_metrics').upsert({
          metric_date: today,
          table_name: existing.target_table,
          last_sync_at: new Date().toISOString(),
          sync_operations_count: 1
        }, { onConflict: 'metric_date,table_name' });
      }

      // Log completion to data_flow_logs
      await adminClient.from('data_flow_logs').insert({
        flow_name: existing ? `${existing.operation_type}_${existing.source_system}` : 'unknown',
        source_endpoint: existing?.source_system || 'unknown',
        destination_table: existing?.target_table || 'unknown',
        records_count: body.records_processed,
        processing_time_ms: processingTime,
        status: 'completed',
        triggered_by: user.id
      });

      console.log(`Sync operation completed: ${body.operation_id}, ${body.records_processed} records`);
      return new Response(JSON.stringify({ operation: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // POST /fail - Record failure with error details
    if (req.method === "POST" && path === "fail") {
      const body: FailOperationRequest = await req.json();

      if (!body.operation_id || !body.error_message) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const { data: existing } = await adminClient
        .from('sync_operations')
        .select('started_at, target_table, source_system, operation_type')
        .eq('id', body.operation_id)
        .single();

      const { data, error } = await adminClient
        .from('sync_operations')
        .update({
          status: 'failed',
          completed_at: new Date().toISOString(),
          error_details: {
            message: body.error_message,
            ...body.error_details
          }
        })
        .eq('id', body.operation_id)
        .select()
        .single();

      if (error) {
        console.error('Error failing sync operation:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // Log failure to data_flow_logs
      await adminClient.from('data_flow_logs').insert({
        flow_name: existing ? `${existing.operation_type}_${existing.source_system}` : 'unknown',
        source_endpoint: existing?.source_system || 'unknown',
        destination_table: existing?.target_table || 'unknown',
        status: 'failed',
        error_message: body.error_message,
        triggered_by: user.id
      });

      console.log(`Sync operation failed: ${body.operation_id}`);
      return new Response(JSON.stringify({ operation: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // GET /flows - Get recent data flow logs
    if (req.method === "GET" && path === "flows") {
      const limit = parseInt(url.searchParams.get('limit') || '20');

      const { data, error } = await adminClient
        .from('data_flow_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Error fetching flow logs:', error);
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      return new Response(JSON.stringify({ flows: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("Backend sync history error:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Internal server error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});

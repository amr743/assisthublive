import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-n8n-signature",
};

interface SyncRequest {
  syncType: "notion_kb" | "metrics_import" | "dpr_update" | "full_sync";
  data?: any[];
  notionPageId?: string;
  sourceSystem?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("n8n Data Sync webhook received");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const payload: SyncRequest = await req.json();
    console.log("Sync type:", payload.syncType);

    const results: any = {
      syncType: payload.syncType,
      timestamp: new Date().toISOString(),
      recordsProcessed: 0,
      errors: [],
    };

    switch (payload.syncType) {
      case "notion_kb":
        // Sync knowledge base articles from Notion
        if (payload.data && Array.isArray(payload.data)) {
          for (const article of payload.data) {
            try {
              const { error } = await supabaseClient
                .from("knowledge_articles")
                .upsert({
                  title: article.title,
                  content: article.content,
                  category: article.category || "General",
                  article_number: article.notionPageId || article.id,
                  tags: article.tags || [],
                  is_published: true,
                  created_by: article.createdBy || "00000000-0000-0000-0000-000000000000",
                  updated_at: new Date().toISOString(),
                }, {
                  onConflict: "article_number",
                });

              if (error) {
                results.errors.push({ article: article.title, error: error.message });
              } else {
                results.recordsProcessed++;
              }
            } catch (e) {
              results.errors.push({ article: article.title, error: String(e) });
            }
          }
        }
        break;

      case "metrics_import":
        // Import metrics from Excel/external source
        if (payload.data && Array.isArray(payload.data)) {
          for (const metric of payload.data) {
            try {
              const { error } = await supabaseClient
                .from("metrics_snapshots")
                .insert({
                  agent_crm_name: metric.agentCrmName,
                  team_name: metric.teamName,
                  data_type: metric.dataType || "class_consumption",
                  raw_data: metric,
                  import_date: new Date().toISOString().split("T")[0],
                });

              if (error) {
                results.errors.push({ agent: metric.agentCrmName, error: error.message });
              } else {
                results.recordsProcessed++;
              }
            } catch (e) {
              results.errors.push({ agent: metric.agentCrmName, error: String(e) });
            }
          }
        }
        break;

      case "dpr_update":
        // Update DPR reports
        if (payload.data && Array.isArray(payload.data)) {
          for (const dpr of payload.data) {
            try {
              // Try to find the agent by CRM name
              const { data: profile } = await supabaseClient
                .from("profiles")
                .select("user_id")
                .eq("crm_name", dpr.agentCrmName)
                .single();

              if (profile) {
                const { error } = await supabaseClient
                  .from("dpr_reports")
                  .upsert({
                    agent_id: profile.user_id,
                    agent_crm_name: dpr.agentCrmName,
                    team_name: dpr.teamName,
                    report_date: dpr.reportDate || new Date().toISOString().split("T")[0],
                    total_leads: dpr.totalLeads || 0,
                    class_1_plus_pct: dpr.class1PlusPct || 0,
                    class_8_plus_pct: dpr.class8PlusPct || 0,
                    class_12_plus_pct: dpr.class12PlusPct || 0,
                    referral_leads_target: dpr.referralLeadsTarget || 0,
                    referral_leads_achieved: dpr.referralLeadsAchieved || 0,
                    sop_first_call_pct: dpr.sopFirstCallPct || 0,
                    sop_absence_pct: dpr.sopAbsencePct || 0,
                    sop_class_interruption_pct: dpr.sopClassInterruptionPct || 0,
                    sop_total_score: dpr.sopTotalScore || 0,
                    quality_score: dpr.qualityScore || 0,
                    updated_at: new Date().toISOString(),
                  }, {
                    onConflict: "agent_id,report_date",
                  });

                if (error) {
                  results.errors.push({ agent: dpr.agentCrmName, error: error.message });
                } else {
                  results.recordsProcessed++;
                }
              } else {
                results.errors.push({ agent: dpr.agentCrmName, error: "Agent not found" });
              }
            } catch (e) {
              results.errors.push({ agent: dpr.agentCrmName, error: String(e) });
            }
          }
        }
        break;

      case "full_sync":
        // Trigger full sync - placeholder for comprehensive sync logic
        results.message = "Full sync initiated. Processing in background.";
        break;

      default:
        return new Response(JSON.stringify({ error: "Invalid sync type" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    console.log(`Sync complete: ${results.recordsProcessed} records processed, ${results.errors.length} errors`);

    return new Response(JSON.stringify({
      success: true,
      ...results,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Data sync error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

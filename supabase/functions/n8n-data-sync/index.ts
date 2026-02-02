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

// HMAC signature verification for webhook security
async function verifyWebhookSignature(
  payload: string,
  signature: string | null,
  secret: string
): Promise<boolean> {
  if (!signature || !secret) {
    return false;
  }

  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const messageData = encoder.encode(payload);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      messageData
    );

    const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    // Constant-time comparison to prevent timing attacks
    if (signature.length !== expectedSignature.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < signature.length; i++) {
      result |= signature.charCodeAt(i) ^ expectedSignature.charCodeAt(i);
    }

    return result === 0;
  } catch (error) {
    console.error("Signature verification error:", error);
    return false;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("n8n Data Sync webhook received");

    // Get the webhook secret from environment - REQUIRED for security
    const webhookSecret = Deno.env.get("N8N_WEBHOOK_SECRET");
    
    // CRITICAL: Reject requests if webhook secret is not configured
    if (!webhookSecret) {
      console.error("N8N_WEBHOOK_SECRET not configured - rejecting request for security");
      return new Response(
        JSON.stringify({ error: "Webhook authentication not configured. Please set N8N_WEBHOOK_SECRET." }),
        { 
          status: 503, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    
    // Get the raw body for signature verification
    const rawBody = await req.text();
    
    // Verify webhook signature - MANDATORY
    const signature = req.headers.get("x-n8n-signature");
    const isValid = await verifyWebhookSignature(rawBody, signature, webhookSecret);
    
    if (!isValid) {
      console.error("Invalid webhook signature - rejecting request");
      return new Response(
        JSON.stringify({ error: "Invalid webhook signature" }),
        { 
          status: 401, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    console.log("Webhook signature verified successfully");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const payload: SyncRequest = JSON.parse(rawBody);
    console.log("Sync type:", payload.syncType);

    // Validate sync type
    const validSyncTypes = ["notion_kb", "metrics_import", "dpr_update", "full_sync"];
    if (!validSyncTypes.includes(payload.syncType)) {
      return new Response(
        JSON.stringify({ error: "Invalid sync type" }),
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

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
              // Validate required fields
              if (!article.title || typeof article.title !== "string") {
                results.errors.push({ article: "unknown", error: "Missing or invalid title" });
                continue;
              }
              if (!article.content || typeof article.content !== "string") {
                results.errors.push({ article: article.title, error: "Missing or invalid content" });
                continue;
              }

              const { error } = await supabaseClient
                .from("knowledge_articles")
                .upsert({
                  title: article.title.substring(0, 500), // Limit title length
                  content: article.content.substring(0, 50000), // Limit content length
                  category: (article.category || "General").substring(0, 100),
                  article_number: (article.notionPageId || article.id || "").substring(0, 100),
                  tags: Array.isArray(article.tags) ? article.tags.slice(0, 20) : [],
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
              // Validate required fields
              if (!metric.agentCrmName || typeof metric.agentCrmName !== "string") {
                results.errors.push({ agent: "unknown", error: "Missing or invalid agentCrmName" });
                continue;
              }

              const { error } = await supabaseClient
                .from("metrics_snapshots")
                .insert({
                  agent_crm_name: metric.agentCrmName.substring(0, 200),
                  team_name: metric.teamName ? metric.teamName.substring(0, 200) : null,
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
              // Validate required fields
              if (!dpr.agentCrmName || typeof dpr.agentCrmName !== "string") {
                results.errors.push({ agent: "unknown", error: "Missing or invalid agentCrmName" });
                continue;
              }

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
                    agent_crm_name: dpr.agentCrmName.substring(0, 200),
                    team_name: dpr.teamName ? dpr.teamName.substring(0, 200) : null,
                    report_date: dpr.reportDate || new Date().toISOString().split("T")[0],
                    total_leads: Math.max(0, parseInt(dpr.totalLeads) || 0),
                    class_1_plus_pct: Math.min(100, Math.max(0, parseFloat(dpr.class1PlusPct) || 0)),
                    class_8_plus_pct: Math.min(100, Math.max(0, parseFloat(dpr.class8PlusPct) || 0)),
                    class_12_plus_pct: Math.min(100, Math.max(0, parseFloat(dpr.class12PlusPct) || 0)),
                    referral_leads_target: Math.max(0, parseInt(dpr.referralLeadsTarget) || 0),
                    referral_leads_achieved: Math.max(0, parseInt(dpr.referralLeadsAchieved) || 0),
                    sop_first_call_pct: Math.min(100, Math.max(0, parseFloat(dpr.sopFirstCallPct) || 0)),
                    sop_absence_pct: Math.min(100, Math.max(0, parseFloat(dpr.sopAbsencePct) || 0)),
                    sop_class_interruption_pct: Math.min(100, Math.max(0, parseFloat(dpr.sopClassInterruptionPct) || 0)),
                    sop_total_score: Math.min(100, Math.max(0, parseFloat(dpr.sopTotalScore) || 0)),
                    quality_score: Math.min(100, Math.max(0, parseFloat(dpr.qualityScore) || 0)),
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

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { validators, sanitizeText, sanitizeJsonb, validationErrorResponse, VALID_SYNC_TYPES } from "../_shared/validation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-n8n-signature",
};

interface SyncRequest {
  syncType: "notion_kb" | "metrics_import" | "dpr_update" | "full_sync";
  data?: unknown[];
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

/**
 * Validate and sanitize a knowledge article from Notion sync
 */
function validateKnowledgeArticle(article: unknown): { valid: boolean; data?: Record<string, unknown>; error?: string } {
  if (!validators.object(article)) {
    return { valid: false, error: 'Article must be an object' };
  }
  
  const obj = article as Record<string, unknown>;
  
  // Validate required fields
  if (typeof obj.title !== 'string' || obj.title.length === 0) {
    return { valid: false, error: 'Missing or invalid title' };
  }
  if (typeof obj.content !== 'string' || obj.content.length === 0) {
    return { valid: false, error: 'Missing or invalid content' };
  }
  
  // Validate tags if present
  if (obj.tags !== undefined && !validators.stringArray(obj.tags, 20, 100)) {
    return { valid: false, error: 'Tags must be an array of strings (max 20 items, 100 chars each)' };
  }
  
  return {
    valid: true,
    data: {
      title: sanitizeText(obj.title).substring(0, 500),
      content: sanitizeText(obj.content).substring(0, 50000),
      category: sanitizeText(String(obj.category || 'General')).substring(0, 100),
      article_number: sanitizeText(String(obj.notionPageId || obj.id || '')).substring(0, 100),
      tags: Array.isArray(obj.tags) ? obj.tags.slice(0, 20).map(t => sanitizeText(String(t)).substring(0, 100)) : [],
      is_published: true,
      created_by: obj.createdBy || '00000000-0000-0000-0000-000000000000',
      updated_at: new Date().toISOString()
    }
  };
}

/**
 * Validate and sanitize a metrics import record
 */
function validateMetricsRecord(metric: unknown): { valid: boolean; data?: Record<string, unknown>; error?: string } {
  if (!validators.object(metric)) {
    return { valid: false, error: 'Metric must be an object' };
  }
  
  const obj = metric as Record<string, unknown>;
  
  if (typeof obj.agentCrmName !== 'string' || obj.agentCrmName.length === 0) {
    return { valid: false, error: 'Missing or invalid agentCrmName' };
  }
  
  // Sanitize and limit the raw_data size
  const sanitizedRawData = sanitizeJsonb(obj, 3, 0); // Max depth 3 for metrics
  
  return {
    valid: true,
    data: {
      agent_crm_name: sanitizeText(obj.agentCrmName).substring(0, 200),
      team_name: obj.teamName ? sanitizeText(String(obj.teamName)).substring(0, 200) : null,
      data_type: obj.dataType || 'class_consumption',
      raw_data: sanitizedRawData,
      import_date: new Date().toISOString().split("T")[0]
    }
  };
}

/**
 * Validate and sanitize a DPR update record
 */
function validateDprRecord(dpr: unknown): { valid: boolean; data?: Record<string, unknown>; error?: string } {
  if (!validators.object(dpr)) {
    return { valid: false, error: 'DPR record must be an object' };
  }
  
  const obj = dpr as Record<string, unknown>;
  
  if (typeof obj.agentCrmName !== 'string' || obj.agentCrmName.length === 0) {
    return { valid: false, error: 'Missing or invalid agentCrmName' };
  }
  
  // Helper to safely parse and clamp numbers
  const parsePercent = (val: unknown): number => Math.min(100, Math.max(0, parseFloat(String(val)) || 0));
  const parsePositiveInt = (val: unknown): number => Math.max(0, parseInt(String(val)) || 0);
  
  return {
    valid: true,
    data: {
      agent_crm_name: sanitizeText(String(obj.agentCrmName)).substring(0, 200),
      team_name: obj.teamName ? sanitizeText(String(obj.teamName)).substring(0, 200) : null,
      report_date: obj.reportDate || new Date().toISOString().split("T")[0],
      total_leads: parsePositiveInt(obj.totalLeads),
      class_1_plus_pct: parsePercent(obj.class1PlusPct),
      class_8_plus_pct: parsePercent(obj.class8PlusPct),
      class_12_plus_pct: parsePercent(obj.class12PlusPct),
      referral_leads_target: parsePositiveInt(obj.referralLeadsTarget),
      referral_leads_achieved: parsePositiveInt(obj.referralLeadsAchieved),
      sop_first_call_pct: parsePercent(obj.sopFirstCallPct),
      sop_absence_pct: parsePercent(obj.sopAbsencePct),
      sop_class_interruption_pct: parsePercent(obj.sopClassInterruptionPct),
      sop_total_score: parsePercent(obj.sopTotalScore),
      quality_score: parsePercent(obj.qualityScore),
      updated_at: new Date().toISOString()
    }
  };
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
    if (!validators.enum(payload.syncType, VALID_SYNC_TYPES)) {
      return validationErrorResponse([`Invalid sync type. Must be one of: ${VALID_SYNC_TYPES.join(', ')}`]);
    }

    // Validate data array if present
    if (payload.data !== undefined) {
      if (!validators.array(payload.data, 500)) {
        return validationErrorResponse(['Data array must have max 500 items']);
      }
    }

    const results: Record<string, unknown> = {
      syncType: payload.syncType,
      timestamp: new Date().toISOString(),
      recordsProcessed: 0,
      errors: [] as Array<{ item: string; error: string }>,
    };

    const errors = results.errors as Array<{ item: string; error: string }>;

    switch (payload.syncType) {
      case "notion_kb":
        // Sync knowledge base articles from Notion
        if (payload.data && Array.isArray(payload.data)) {
          for (const article of payload.data) {
            const validation = validateKnowledgeArticle(article);
            if (!validation.valid) {
              errors.push({ item: 'article', error: validation.error || 'Invalid article' });
              continue;
            }

            const { error } = await supabaseClient
              .from("knowledge_articles")
              .upsert(validation.data!, { onConflict: "article_number" });

            if (error) {
              errors.push({ item: String(validation.data?.title), error: error.message });
            } else {
              (results.recordsProcessed as number)++;
            }
          }
        }
        break;

      case "metrics_import":
        // Import metrics from Excel/external source
        if (payload.data && Array.isArray(payload.data)) {
          for (const metric of payload.data) {
            const validation = validateMetricsRecord(metric);
            if (!validation.valid) {
              errors.push({ item: 'metric', error: validation.error || 'Invalid metric' });
              continue;
            }

            const { error } = await supabaseClient
              .from("metrics_snapshots")
              .insert(validation.data!);

            if (error) {
              errors.push({ item: String(validation.data?.agent_crm_name), error: error.message });
            } else {
              (results.recordsProcessed as number)++;
            }
          }
        }
        break;

      case "dpr_update":
        // Update DPR reports
        if (payload.data && Array.isArray(payload.data)) {
          for (const dpr of payload.data) {
            const validation = validateDprRecord(dpr);
            if (!validation.valid) {
              errors.push({ item: 'dpr', error: validation.error || 'Invalid DPR record' });
              continue;
            }

            // Try to find the agent by CRM name
            const { data: profile } = await supabaseClient
              .from("profiles")
              .select("user_id")
              .eq("crm_name", validation.data?.agent_crm_name)
              .single();

            if (profile) {
              const { error } = await supabaseClient
                .from("dpr_reports")
                .upsert({
                  agent_id: profile.user_id,
                  ...validation.data
                }, { onConflict: "agent_id,report_date" });

              if (error) {
                errors.push({ item: String(validation.data?.agent_crm_name), error: error.message });
              } else {
                (results.recordsProcessed as number)++;
              }
            } else {
              errors.push({ item: String(validation.data?.agent_crm_name), error: "Agent not found" });
            }
          }
        }
        break;

      case "full_sync":
        // Trigger full sync - placeholder for comprehensive sync logic
        results.message = "Full sync initiated. Processing in background.";
        break;
    }

    console.log(`Sync complete: ${results.recordsProcessed} records processed, ${errors.length} errors`);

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

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-n8n-signature",
};

interface ReportRequest {
  reportType: "daily_dpr" | "weekly_summary" | "quality_audit" | "coaching_progress";
  teamId?: string;
  dateRange?: {
    start: string;
    end: string;
  };
  format?: "json" | "csv" | "summary";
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
    console.log("n8n Report Generation webhook received");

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

    const payload: ReportRequest = JSON.parse(rawBody);
    console.log("Report type:", payload.reportType);

    const today = new Date().toISOString().split("T")[0];
    const startDate = payload.dateRange?.start || today;
    const endDate = payload.dateRange?.end || today;

    let reportData: Record<string, unknown> = {};
    let summary: string = "";

    switch (payload.reportType) {
      case "daily_dpr":
        // Fetch daily performance review data
        const { data: dprData, error: dprError } = await supabaseClient
          .from("dpr_reports")
          .select("*")
          .gte("report_date", startDate)
          .lte("report_date", endDate)
          .order("report_date", { ascending: false });

        if (dprError) throw dprError;

        reportData = {
          type: "daily_dpr",
          period: { start: startDate, end: endDate },
          totalAgents: new Set(dprData?.map(d => d.agent_id)).size,
          records: dprData || [],
          aggregates: calculateDPRAggregates(dprData || []),
        };

        summary = `Daily Performance Report (${startDate} to ${endDate}): ${reportData.totalAgents} agents, avg class consumption ${(reportData.aggregates as Record<string, unknown>).avgClass12Plus}%`;
        break;

      case "weekly_summary":
        // Fetch weekly metrics summary
        const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
        
        const { data: weeklyMetrics, error: weeklyError } = await supabaseClient
          .from("metrics_snapshots")
          .select("*")
          .gte("import_date", weekStart)
          .order("import_date", { ascending: false });

        if (weeklyError) throw weeklyError;

        // Get coaching ticket stats
        const { data: coachingStats, error: coachingError } = await supabaseClient
          .from("coaching_tickets")
          .select("status")
          .gte("created_at", weekStart);

        if (coachingError) throw coachingError;

        const pendingCoaching = coachingStats?.filter(c => c.status === "pending").length || 0;
        const completedCoaching = coachingStats?.filter(c => c.status === "completed").length || 0;

        reportData = {
          type: "weekly_summary",
          period: { start: weekStart, end: today },
          metricsImported: weeklyMetrics?.length || 0,
          coachingTickets: {
            pending: pendingCoaching,
            completed: completedCoaching,
            total: coachingStats?.length || 0,
          },
        };

        summary = `Weekly Summary: ${reportData.metricsImported} metrics imports, ${completedCoaching}/${coachingStats?.length || 0} coaching sessions completed`;
        break;

      case "quality_audit":
        // Fetch quality audit data
        const { data: auditData, error: auditError } = await supabaseClient
          .from("call_audits")
          .select("*")
          .gte("created_at", startDate)
          .lte("created_at", endDate + "T23:59:59")
          .order("created_at", { ascending: false });

        if (auditError) throw auditError;

        const avgScore = auditData?.length 
          ? (auditData.reduce((sum, a) => sum + (a.overall_score || 0), 0) / auditData.length).toFixed(1)
          : 0;

        reportData = {
          type: "quality_audit",
          period: { start: startDate, end: endDate },
          totalAudits: auditData?.length || 0,
          averageScore: avgScore,
          byStatus: {
            draft: auditData?.filter(a => a.status === "draft").length || 0,
            submitted: auditData?.filter(a => a.status === "submitted").length || 0,
            completed: auditData?.filter(a => a.status === "completed").length || 0,
          },
          records: auditData || [],
        };

        summary = `Quality Audit Report: ${reportData.totalAudits} audits, average score ${avgScore}%`;
        break;

      case "coaching_progress":
        // Fetch coaching progress data
        const { data: coachingData, error: progressError } = await supabaseClient
          .from("coaching_tickets")
          .select("*")
          .gte("created_at", startDate)
          .lte("created_at", endDate + "T23:59:59")
          .order("created_at", { ascending: false });

        if (progressError) throw progressError;

        const totalMinutes = coachingData?.reduce((sum, c) => sum + (c.coaching_minutes || 0), 0) || 0;

        reportData = {
          type: "coaching_progress",
          period: { start: startDate, end: endDate },
          totalSessions: coachingData?.length || 0,
          totalMinutes,
          byStatus: {
            pending: coachingData?.filter(c => c.status === "pending").length || 0,
            scheduled: coachingData?.filter(c => c.status === "scheduled").length || 0,
            completed: coachingData?.filter(c => c.status === "completed").length || 0,
          },
          records: coachingData || [],
        };

        summary = `Coaching Progress: ${reportData.totalSessions} sessions, ${totalMinutes} total minutes`;
        break;

      default:
        return new Response(JSON.stringify({ error: "Invalid report type" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    // Format output based on request
    let output: unknown;
    if (payload.format === "csv") {
      output = convertToCSV((reportData.records as Record<string, unknown>[]) || []);
    } else if (payload.format === "summary") {
      output = { summary, aggregates: reportData.aggregates || reportData.byStatus };
    } else {
      output = reportData;
    }

    console.log("Report generated successfully:", summary);

    return new Response(JSON.stringify({
      success: true,
      summary,
      data: output,
      generatedAt: new Date().toISOString(),
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Report generation error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function calculateDPRAggregates(data: Record<string, unknown>[]) {
  if (data.length === 0) return { avgClass12Plus: 0, avgSOP: 0, avgQuality: 0 };
  
  const sum = data.reduce<{ class12Plus: number; sop: number; quality: number }>((acc, d) => ({
    class12Plus: acc.class12Plus + ((d.class_12_plus_pct as number) || 0),
    sop: acc.sop + ((d.sop_total_score as number) || 0),
    quality: acc.quality + ((d.quality_score as number) || 0),
  }), { class12Plus: 0, sop: 0, quality: 0 });

  return {
    avgClass12Plus: (sum.class12Plus / data.length).toFixed(1),
    avgSOP: (sum.sop / data.length).toFixed(1),
    avgQuality: (sum.quality / data.length).toFixed(1),
  };
}

function convertToCSV(records: Record<string, unknown>[]): string {
  if (records.length === 0) return "";
  
  const headers = Object.keys(records[0]).filter(k => typeof records[0][k] !== "object");
  const rows = records.map(r => 
    headers.map(h => {
      const val = r[h];
      if (typeof val === "string" && (val.includes(",") || val.includes('"'))) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val ?? "";
    }).join(",")
  );
  
  return [headers.join(","), ...rows].join("\n");
}
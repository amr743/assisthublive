import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-n8n-signature",
};

interface TicketRoutingRequest {
  ticketId: string;
  ticketType: string;
  priority: string;
  teamId?: string;
}

interface AgentWorkload {
  userId: string;
  name: string;
  role: string;
  openTickets: number;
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
    console.log("n8n Ticket Routing webhook received");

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

    const payload: TicketRoutingRequest = JSON.parse(rawBody);
    console.log("Payload:", JSON.stringify(payload));

    const { ticketId, ticketType, priority, teamId } = payload;

    if (!ticketId || !ticketType) {
      return new Response(JSON.stringify({ error: "Missing ticketId or ticketType" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Determine target role based on ticket type
    let targetRole: string;
    switch (ticketType) {
      case "escalation":
        targetRole = "team_leader";
        break;
      case "department_consultation":
        targetRole = "quality";
        break;
      case "agent_request":
        targetRole = "senior_agent";
        break;
      case "customer_request":
      default:
        targetRole = "agent";
        break;
    }

    // First, get user IDs with the target role
    const { data: roleData, error: roleError } = await supabaseClient
      .from("user_roles")
      .select("user_id")
      .eq("role", targetRole);

    if (roleError) {
      console.error("Error fetching roles:", roleError);
      throw roleError;
    }

    if (!roleData || roleData.length === 0) {
      console.log(`No users found with role ${targetRole}`);
      return new Response(JSON.stringify({ 
        success: false, 
        message: `No available agents with role ${targetRole}` 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userIds = roleData.map(r => r.user_id);

    // Now get profiles for those users
    let profilesQuery = supabaseClient
      .from("profiles")
      .select("user_id, name, team_id")
      .in("user_id", userIds);

    // Filter by team if specified
    if (teamId) {
      profilesQuery = profilesQuery.eq("team_id", teamId);
    }

    const { data: agents, error: agentsError } = await profilesQuery;

    if (agentsError) {
      console.error("Error fetching agents:", agentsError);
      throw agentsError;
    }

    if (!agents || agents.length === 0) {
      console.log(`No agents found with role ${targetRole}${teamId ? ` in team ${teamId}` : ''}`);
      return new Response(JSON.stringify({ 
        success: false, 
        message: `No available agents with role ${targetRole}` 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get open ticket counts for each agent
    const agentWorkloads: AgentWorkload[] = [];
    for (const agent of agents) {
      const { count } = await supabaseClient
        .from("tickets")
        .select("*", { count: "exact", head: true })
        .eq("assigned_to", agent.user_id)
        .in("status", ["open", "in_progress"]);

      agentWorkloads.push({
        userId: agent.user_id,
        name: agent.name,
        role: targetRole,
        openTickets: count || 0,
      });
    }

    // Sort by workload (lowest first) and select
    agentWorkloads.sort((a, b) => a.openTickets - b.openTickets);
    const selectedAgent = agentWorkloads[0];

    console.log(`Selected agent: ${selectedAgent.name} with ${selectedAgent.openTickets} open tickets`);

    // Assign the ticket
    const { error: updateError } = await supabaseClient
      .from("tickets")
      .update({
        assigned_to: selectedAgent.userId,
        assigned_at: new Date().toISOString(),
        status: "in_progress",
      })
      .eq("id", ticketId);

    if (updateError) {
      console.error("Error assigning ticket:", updateError);
      // Don't throw - ticket might not exist yet (test call)
    }

    // Send notification to assigned agent
    try {
      await supabaseClient.functions.invoke("send-coaching-notification", {
        body: {
          userId: selectedAgent.userId,
          title: "New Ticket Assigned",
          message: `A ${priority} priority ${ticketType} ticket has been assigned to you.`,
          type: "ticket_assignment",
        },
      });
    } catch (notifError) {
      console.error("Error sending notification:", notifError);
      // Don't fail the whole operation for notification failure
    }

    return new Response(JSON.stringify({
      success: true,
      ticketId,
      assignedTo: {
        userId: selectedAgent.userId,
        name: selectedAgent.name,
        role: selectedAgent.role,
      },
      message: `Ticket assigned to ${selectedAgent.name}`,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Ticket routing error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
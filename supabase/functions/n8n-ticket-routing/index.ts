import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    console.log("n8n Ticket Routing webhook received");
    
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const payload: TicketRoutingRequest = await req.json();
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

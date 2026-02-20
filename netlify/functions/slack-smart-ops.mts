import type { Context } from "@netlify/functions";

/**
 * Slack Smart Operations - Automated operations hub that connects
 * frontend smart operations with Slack workspace for monitoring,
 * alerting, and team coordination.
 *
 * Handles: automated alerts, ticket routing notifications, shift updates,
 * team broadcasts, escalation chains, and operational dashboards via Slack.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SmartOpsRequest {
  action:
    | "broadcast_alert"
    | "route_ticket"
    | "escalate"
    | "shift_update"
    | "team_notify"
    | "ops_dashboard"
    | "sync_status"
    | "health_check";
  payload: Record<string, unknown>;
  target_channels?: string[];
}

// Post to one or more Slack channels
async function postToChannels(
  channels: string[],
  blocks: Array<Record<string, unknown>>,
  fallbackText: string
) {
  const botToken = process.env.SLACK_BOT_TOKEN;
  if (!botToken) return [];

  const results = await Promise.all(
    channels.map(async (channel) => {
      const response = await fetch("https://slack.com/api/chat.postMessage", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${botToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          channel,
          text: fallbackText,
          blocks,
          unfurl_links: false,
        }),
      });
      return response.json();
    })
  );

  return results;
}

// Build escalation chain message
function buildEscalationBlocks(payload: Record<string, unknown>) {
  const level = (payload.level as number) || 1;
  const levelLabel = level === 1 ? "L1 - Team Leader" : level === 2 ? "L2 - Operations Manager" : "L3 - Business Line Manager";
  const urgencyBar = ":red_circle:".repeat(Math.min(level, 3));

  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":rotating_light: Escalation Alert" },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Level:*\n${urgencyBar} ${levelLabel}` },
        { type: "mrkdwn", text: `*Source:*\n${payload.source || "AssistHub"}` },
        { type: "mrkdwn", text: `*Agent:*\n${payload.agent_name || "N/A"}` },
        { type: "mrkdwn", text: `*Customer:*\n${payload.customer_id || "N/A"}` },
      ],
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Reason:*\n${(payload.reason as string)?.substring(0, 500) || "No reason provided"}`,
      },
    },
    {
      type: "actions",
      elements: [
        {
          type: "button",
          text: { type: "plain_text", text: "Acknowledge" },
          style: "primary",
          action_id: `ack_escalation_${Date.now()}`,
        },
        {
          type: "button",
          text: { type: "plain_text", text: "View in AssistHub" },
          url: `${process.env.URL || "https://gilded-quokka-7df672.netlify.app"}/tickets`,
          action_id: "open_escalation",
        },
      ],
    },
  ];
}

// Build ticket routing notification
function buildTicketRouteBlocks(payload: Record<string, unknown>) {
  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":ticket: Ticket Routed" },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Ticket:*\n#${payload.ticket_id || "N/A"}` },
        { type: "mrkdwn", text: `*Assigned To:*\n${payload.assigned_to || "Unassigned"}` },
        { type: "mrkdwn", text: `*Priority:*\n${payload.priority || "Normal"}` },
        { type: "mrkdwn", text: `*Category:*\n${payload.category || "General"}` },
      ],
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Description:*\n${(payload.description as string)?.substring(0, 500) || "No description"}`,
      },
    },
  ];
}

// Build shift update message
function buildShiftUpdateBlocks(payload: Record<string, unknown>) {
  const agents = (payload.agents as Array<Record<string, string>>) || [];
  const agentList = agents
    .slice(0, 20)
    .map((a) => `- ${a.name} (${a.status || "active"})`)
    .join("\n");

  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":clock3: Shift Update" },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Shift:*\n${payload.shift_name || "Current"}` },
        { type: "mrkdwn", text: `*Team:*\n${payload.team_name || "N/A"}` },
        { type: "mrkdwn", text: `*Active Agents:*\n${agents.length}` },
        { type: "mrkdwn", text: `*Time:*\n${new Date().toLocaleTimeString("en-PH", { timeZone: "Asia/Manila" })}` },
      ],
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Agent Roster:*\n${agentList || "No agents listed"}`,
      },
    },
  ];
}

// Build operational dashboard summary
function buildOpsDashboardBlocks(payload: Record<string, unknown>) {
  const appUrl = process.env.URL || "https://gilded-quokka-7df672.netlify.app";

  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":bar_chart: Operations Dashboard Summary" },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Active Calls:*\n${payload.active_calls || 0}` },
        { type: "mrkdwn", text: `*Queue Size:*\n${payload.queue_size || 0}` },
        { type: "mrkdwn", text: `*Avg Quality Score:*\n${payload.avg_quality_score || "N/A"}%` },
        { type: "mrkdwn", text: `*Open Tickets:*\n${payload.open_tickets || 0}` },
        { type: "mrkdwn", text: `*Occupancy:*\n${payload.occupancy_rate || "N/A"}%` },
        { type: "mrkdwn", text: `*CSAT:*\n${payload.csat_score || "N/A"}%` },
      ],
    },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `:clock1: Updated: ${new Date().toISOString()} | <${appUrl}/metrics-dashboard|View Full Dashboard>`,
        },
      ],
    },
  ];
}

// Build health check results
function buildHealthCheckBlocks(payload: Record<string, unknown>) {
  const services = (payload.services as Array<Record<string, string>>) || [
    { name: "Supabase", status: "operational" },
    { name: "AI Services", status: "operational" },
    { name: "Slack Integration", status: "operational" },
    { name: "n8n Webhooks", status: "operational" },
  ];

  const statusEmoji: Record<string, string> = {
    operational: ":white_check_mark:",
    degraded: ":warning:",
    down: ":x:",
  };

  const serviceList = services
    .map((s) => `${statusEmoji[s.status] || ":question:"} *${s.name}:* ${s.status}`)
    .join("\n");

  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":heartpulse: System Health Check" },
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: serviceList },
    },
    {
      type: "context",
      elements: [
        { type: "mrkdwn", text: `:clock1: Checked: ${new Date().toISOString()}` },
      ],
    },
  ];
}

export default async function handler(req: Request, _context: Context) {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  try {
    const botToken = process.env.SLACK_BOT_TOKEN;
    if (!botToken) {
      return new Response(
        JSON.stringify({ error: "Slack bot token not configured. Set SLACK_BOT_TOKEN environment variable." }),
        { status: 503, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    const body: SmartOpsRequest = await req.json();

    if (!body.action || !body.payload) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: action, payload" }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    let blocks: Array<Record<string, unknown>> = [];
    let fallbackText = "";
    let channels: string[] = body.target_channels || [];

    switch (body.action) {
      case "broadcast_alert": {
        blocks = [
          {
            type: "header",
            text: { type: "plain_text", text: `:loudspeaker: ${body.payload.title || "Alert"}` },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: (body.payload.message as string)?.substring(0, 3000) || "No message",
            },
          },
        ];
        fallbackText = `Alert: ${body.payload.title}`;
        if (channels.length === 0) channels = [process.env.SLACK_CHANNEL_SYSTEM || "#system-alerts"];
        break;
      }

      case "route_ticket": {
        blocks = buildTicketRouteBlocks(body.payload);
        fallbackText = `Ticket #${body.payload.ticket_id} routed to ${body.payload.assigned_to}`;
        if (channels.length === 0) channels = [process.env.SLACK_CHANNEL_TICKETS || "#support-tickets"];
        break;
      }

      case "escalate": {
        blocks = buildEscalationBlocks(body.payload);
        fallbackText = `Escalation: ${body.payload.reason}`;
        if (channels.length === 0) {
          channels = [
            process.env.SLACK_CHANNEL_ESCALATION || "#escalations",
            process.env.SLACK_CHANNEL_SYSTEM || "#system-alerts",
          ];
        }
        break;
      }

      case "shift_update": {
        blocks = buildShiftUpdateBlocks(body.payload);
        fallbackText = `Shift update: ${body.payload.shift_name || "Current shift"}`;
        if (channels.length === 0) channels = [process.env.SLACK_CHANNEL_OPS || "#operations"];
        break;
      }

      case "team_notify": {
        blocks = [
          {
            type: "header",
            text: { type: "plain_text", text: `:mega: ${body.payload.title || "Team Notification"}` },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: (body.payload.message as string)?.substring(0, 3000) || "No message",
            },
          },
        ];
        if (body.payload.mentions) {
          const mentions = (body.payload.mentions as string[]).map((m) => `<@${m}>`).join(" ");
          blocks.push({
            type: "context",
            elements: [{ type: "mrkdwn", text: `cc: ${mentions}` }],
          });
        }
        fallbackText = `Team notification: ${body.payload.title}`;
        if (channels.length === 0) channels = [process.env.SLACK_CHANNEL_OPS || "#operations"];
        break;
      }

      case "ops_dashboard": {
        blocks = buildOpsDashboardBlocks(body.payload);
        fallbackText = "Operations dashboard summary";
        if (channels.length === 0) channels = [process.env.SLACK_CHANNEL_OPS || "#operations"];
        break;
      }

      case "sync_status": {
        blocks = [
          {
            type: "header",
            text: { type: "plain_text", text: ":arrows_counterclockwise: Sync Status" },
          },
          {
            type: "section",
            fields: [
              { type: "mrkdwn", text: `*Type:*\n${body.payload.sync_type || "N/A"}` },
              { type: "mrkdwn", text: `*Status:*\n${body.payload.status || "N/A"}` },
              { type: "mrkdwn", text: `*Records:*\n${body.payload.records_processed || 0}` },
              { type: "mrkdwn", text: `*Errors:*\n${body.payload.error_count || 0}` },
            ],
          },
        ];
        fallbackText = `Sync ${body.payload.sync_type}: ${body.payload.status}`;
        if (channels.length === 0) channels = [process.env.SLACK_CHANNEL_SYSTEM || "#system-alerts"];
        break;
      }

      case "health_check": {
        blocks = buildHealthCheckBlocks(body.payload);
        fallbackText = "System health check results";
        if (channels.length === 0) channels = [process.env.SLACK_CHANNEL_SYSTEM || "#system-alerts"];
        break;
      }

      default:
        return new Response(
          JSON.stringify({
            error: `Unknown action: ${body.action}. Valid: broadcast_alert, route_ticket, escalate, shift_update, team_notify, ops_dashboard, sync_status, health_check`,
          }),
          { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
        );
    }

    const results = await postToChannels(channels, blocks, fallbackText);
    const successful = results.filter((r) => r.ok).length;

    return new Response(
      JSON.stringify({
        success: true,
        action: body.action,
        channels_notified: successful,
        total_channels: channels.length,
        results: results.map((r) => ({ ok: r.ok, channel: r.channel, error: r.error })),
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Slack smart ops error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal error" }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }
}

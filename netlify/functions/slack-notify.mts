import type { Context } from "@netlify/functions";

/**
 * Slack Notification Sender - Sends operational notifications, alerts,
 * and AI-generated insights to configured Slack channels.
 * Called by the frontend or other serverless functions.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SlackNotifyRequest {
  channel: string;
  type: "quality_alert" | "coaching_update" | "ticket_created" | "metrics_report" | "ai_insight" | "system_alert" | "custom";
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  urgency?: "low" | "medium" | "high" | "critical";
  thread_ts?: string;
}

// Channel mapping for different notification types
function resolveChannel(type: SlackNotifyRequest["type"], explicitChannel?: string): string {
  if (explicitChannel && explicitChannel.startsWith("#")) return explicitChannel;
  if (explicitChannel && explicitChannel.startsWith("C")) return explicitChannel;

  const channelMap: Record<string, string> = {
    quality_alert: process.env.SLACK_CHANNEL_QUALITY || "#quality-alerts",
    coaching_update: process.env.SLACK_CHANNEL_COACHING || "#coaching-updates",
    ticket_created: process.env.SLACK_CHANNEL_TICKETS || "#support-tickets",
    metrics_report: process.env.SLACK_CHANNEL_METRICS || "#metrics-reports",
    ai_insight: process.env.SLACK_CHANNEL_AI || "#ai-insights",
    system_alert: process.env.SLACK_CHANNEL_SYSTEM || "#system-alerts",
    custom: explicitChannel || "#general",
  };

  return channelMap[type] || "#general";
}

// Build Slack Block Kit message based on notification type
function buildBlocks(req: SlackNotifyRequest) {
  const urgencyEmoji: Record<string, string> = {
    low: ":large_blue_circle:",
    medium: ":large_yellow_circle:",
    high: ":large_orange_circle:",
    critical: ":red_circle:",
  };

  const typeEmoji: Record<string, string> = {
    quality_alert: ":mag:",
    coaching_update: ":mortar_board:",
    ticket_created: ":ticket:",
    metrics_report: ":bar_chart:",
    ai_insight: ":robot_face:",
    system_alert: ":warning:",
    custom: ":bell:",
  };

  const blocks: Array<Record<string, unknown>> = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `${typeEmoji[req.type] || ":bell:"} ${req.title}`,
      },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: req.message,
      },
    },
  ];

  // Add urgency indicator
  if (req.urgency) {
    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `${urgencyEmoji[req.urgency]} *Priority:* ${req.urgency.toUpperCase()} | *Source:* 51Talk AssistHub`,
        },
      ],
    });
  }

  // Add metadata fields if present
  if (req.metadata && Object.keys(req.metadata).length > 0) {
    const fields = Object.entries(req.metadata)
      .slice(0, 10) // Limit to 10 fields
      .map(([key, value]) => ({
        type: "mrkdwn",
        text: `*${key}:*\n${String(value).substring(0, 200)}`,
      }));

    blocks.push({ type: "section", fields });
  }

  // Add action buttons based on type
  const appUrl = process.env.URL || "https://gilded-quokka-7df672.netlify.app";
  const actionMap: Record<string, { text: string; url: string }> = {
    quality_alert: { text: "Open Monitor", url: `${appUrl}/monitor` },
    coaching_update: { text: "Open Coaching Hub", url: `${appUrl}/coaching-hub` },
    ticket_created: { text: "View Tickets", url: `${appUrl}/tickets` },
    metrics_report: { text: "View Dashboard", url: `${appUrl}/metrics-dashboard` },
    ai_insight: { text: "Open 51Talk Assist", url: `${appUrl}/51talk-assist` },
    system_alert: { text: "System Settings", url: `${appUrl}/system-settings` },
  };

  const action = actionMap[req.type];
  if (action) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          text: { type: "plain_text", text: action.text },
          url: action.url,
          action_id: `open_${req.type}`,
        },
      ],
    });
  }

  blocks.push({ type: "divider" });

  return blocks;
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

    const body: SlackNotifyRequest = await req.json();

    // Validate required fields
    if (!body.type || !body.title || !body.message) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: type, title, message" }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    // Validate type
    const validTypes = ["quality_alert", "coaching_update", "ticket_created", "metrics_report", "ai_insight", "system_alert", "custom"];
    if (!validTypes.includes(body.type)) {
      return new Response(
        JSON.stringify({ error: `Invalid type. Must be one of: ${validTypes.join(", ")}` }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    // Sanitize inputs
    const sanitizedTitle = body.title.substring(0, 150);
    const sanitizedMessage = body.message.substring(0, 3000);
    const sanitizedBody = { ...body, title: sanitizedTitle, message: sanitizedMessage };

    const channel = resolveChannel(body.type, body.channel);
    const blocks = buildBlocks(sanitizedBody);

    // Send to Slack
    const slackResponse = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        channel,
        text: `${sanitizedTitle}: ${sanitizedMessage}`, // Fallback text
        blocks,
        thread_ts: body.thread_ts,
        unfurl_links: false,
        unfurl_media: false,
      }),
    });

    const slackResult = await slackResponse.json();

    if (!slackResult.ok) {
      console.error("Slack API error:", slackResult.error);
      return new Response(
        JSON.stringify({
          error: `Slack API error: ${slackResult.error}`,
          details: slackResult.response_metadata?.messages,
        }),
        { status: 502, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        channel: slackResult.channel,
        timestamp: slackResult.ts,
        message_id: slackResult.ts,
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Slack notify error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal error" }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }
}

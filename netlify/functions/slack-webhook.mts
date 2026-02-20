import type { Context } from "@netlify/functions";

/**
 * Slack Webhook Receiver - Handles incoming events from Slack workspace.
 * Processes slash commands, interactive payloads, and event subscriptions
 * to bridge Slack operations with the 51Talk AssistHub platform.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-slack-signature, x-slack-request-timestamp",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Verify Slack request signature using HMAC-SHA256
async function verifySlackSignature(
  body: string,
  timestamp: string | null,
  signature: string | null,
  signingSecret: string
): Promise<boolean> {
  if (!timestamp || !signature) return false;

  // Reject requests older than 5 minutes to prevent replay attacks
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(timestamp)) > 300) return false;

  const sigBasestring = `v0:${timestamp}:${body}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(signingSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(sigBasestring));
  const computed = "v0=" + Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // Constant-time comparison
  if (computed.length !== signature.length) return false;
  let mismatch = 0;
  for (let i = 0; i < computed.length; i++) {
    mismatch |= computed.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return mismatch === 0;
}

// Route slash commands to appropriate handlers
function handleSlashCommand(command: string, text: string, userId: string, channelId: string) {
  switch (command) {
    case "/assisthub-quality":
      return {
        response_type: "ephemeral",
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Quality Analysis Request Received*\nAnalyzing: _${text || "latest call"}_\nRequested by: <@${userId}>`
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: { type: "plain_text", text: "View in AssistHub" },
                url: `${process.env.URL || "https://gilded-quokka-7df672.netlify.app"}/monitor`,
                action_id: "open_monitor"
              }
            ]
          }
        ]
      };

    case "/assisthub-assist":
      return {
        response_type: "ephemeral",
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*51Talk Assist*\nProcessing your question: _${text || "No question provided"}_`
            }
          }
        ]
      };

    case "/assisthub-ticket":
      return {
        response_type: "in_channel",
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*New Ticket Created*\nDescription: _${text || "No description"}_\nCreated by: <@${userId}> in <#${channelId}>`
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: { type: "plain_text", text: "View Tickets" },
                url: `${process.env.URL || "https://gilded-quokka-7df672.netlify.app"}/tickets`,
                action_id: "open_tickets"
              }
            ]
          }
        ]
      };

    case "/assisthub-metrics":
      return {
        response_type: "ephemeral",
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: "*Metrics Dashboard*\nFetching latest KPIs..."
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: { type: "plain_text", text: "Open Dashboard" },
                url: `${process.env.URL || "https://gilded-quokka-7df672.netlify.app"}/metrics-dashboard`,
                action_id: "open_metrics"
              }
            ]
          }
        ]
      };

    case "/assisthub-coaching":
      return {
        response_type: "ephemeral",
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Coaching Request*\nTopic: _${text || "General coaching"}_\nAgent: <@${userId}>`
            }
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: { type: "plain_text", text: "Open Coaching Hub" },
                url: `${process.env.URL || "https://gilded-quokka-7df672.netlify.app"}/coaching-hub`,
                action_id: "open_coaching"
              }
            ]
          }
        ]
      };

    default:
      return {
        response_type: "ephemeral",
        text: `Unknown command: ${command}. Available commands: /assisthub-quality, /assisthub-assist, /assisthub-ticket, /assisthub-metrics, /assisthub-coaching`
      };
  }
}

// Handle Slack interactive payloads (button clicks, modal submissions)
function handleInteractivePayload(payload: Record<string, unknown>) {
  const type = payload.type as string;

  if (type === "block_actions") {
    const actions = payload.actions as Array<{ action_id: string }>;
    const actionId = actions?.[0]?.action_id;
    console.log(`Interactive action received: ${actionId}`);
    return { text: "Action processed." };
  }

  if (type === "view_submission") {
    console.log("Modal submission received");
    return { response_action: "clear" };
  }

  return { text: "Event acknowledged." };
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
    const signingSecret = process.env.SLACK_SIGNING_SECRET;
    const rawBody = await req.text();

    // Verify signature if signing secret is configured
    if (signingSecret) {
      const timestamp = req.headers.get("x-slack-request-timestamp");
      const signature = req.headers.get("x-slack-signature");

      const isValid = await verifySlackSignature(rawBody, timestamp, signature, signingSecret);
      if (!isValid) {
        console.error("Invalid Slack signature - rejecting request");
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
      }
    }

    // Handle URL verification challenge (initial Slack setup)
    let body: Record<string, unknown>;
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const params = new URLSearchParams(rawBody);

      // Check for interactive payload
      const payloadStr = params.get("payload");
      if (payloadStr) {
        const payload = JSON.parse(payloadStr);
        const result = handleInteractivePayload(payload);
        return new Response(JSON.stringify(result), {
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
      }

      // Slash command
      const command = params.get("command") || "";
      const text = params.get("text") || "";
      const userId = params.get("user_id") || "";
      const channelId = params.get("channel_id") || "";

      const result = handleSlashCommand(command, text, userId, channelId);
      return new Response(JSON.stringify(result), {
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // JSON body (Events API)
    body = JSON.parse(rawBody);

    // URL verification challenge
    if (body.type === "url_verification") {
      return new Response(JSON.stringify({ challenge: body.challenge }), {
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // Event callback
    if (body.type === "event_callback") {
      const event = body.event as Record<string, unknown>;
      const eventType = event?.type as string;

      console.log(`Slack event received: ${eventType}`);

      // Handle app_mention events - when someone @mentions the bot
      if (eventType === "app_mention") {
        const text = (event.text as string) || "";
        const channel = (event.channel as string) || "";
        const user = (event.user as string) || "";

        console.log(`Bot mentioned in channel ${channel} by ${user}: ${text}`);

        // Post an acknowledgment back to Slack
        const botToken = process.env.SLACK_BOT_TOKEN;
        if (botToken) {
          await fetch("https://slack.com/api/chat.postMessage", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${botToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              channel,
              text: `Got it, <@${user}>! Processing your request through AssistHub AI...`,
              thread_ts: event.ts,
            }),
          });
        }
      }

      // Handle message events in channels the bot is in
      if (eventType === "message" && !event.bot_id) {
        console.log(`Message in channel ${event.channel}: ${(event.text as string)?.substring(0, 50)}`);
      }

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Slack webhook error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal error" }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }
}

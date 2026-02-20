/**
 * Slack Service - Client library for interacting with Slack-powered
 * backend operations via Netlify serverless functions.
 *
 * All Slack API calls are proxied through Netlify Functions to keep
 * tokens secure on the server side.
 */

const FUNCTIONS_BASE = "/.netlify/functions";

// ─── Types ───────────────────────────────────────────────────────────────────

export type NotificationType =
  | "quality_alert"
  | "coaching_update"
  | "ticket_created"
  | "metrics_report"
  | "ai_insight"
  | "system_alert"
  | "custom";

export type AIOperation =
  | "quality_summary"
  | "coaching_points"
  | "ai_assist"
  | "kb_search"
  | "sentiment_report"
  | "agent_performance";

export type SmartOpsAction =
  | "broadcast_alert"
  | "route_ticket"
  | "escalate"
  | "shift_update"
  | "team_notify"
  | "ops_dashboard"
  | "sync_status"
  | "health_check";

export type Urgency = "low" | "medium" | "high" | "critical";

export interface SlackNotification {
  type: NotificationType;
  title: string;
  message: string;
  channel?: string;
  urgency?: Urgency;
  metadata?: Record<string, unknown>;
  thread_ts?: string;
}

export interface SlackAIRequest {
  operation: AIOperation;
  input: Record<string, unknown>;
  slack_channel?: string;
  slack_thread_ts?: string;
  notify_slack?: boolean;
}

export interface SmartOpsRequest {
  action: SmartOpsAction;
  payload: Record<string, unknown>;
  target_channels?: string[];
}

export interface SlackNotifyResponse {
  success: boolean;
  channel?: string;
  timestamp?: string;
  message_id?: string;
  error?: string;
}

export interface SlackAIResponse {
  success: boolean;
  operation: string;
  result: Record<string, unknown>;
  slack_posted: boolean;
  error?: string;
}

export interface SmartOpsResponse {
  success: boolean;
  action: string;
  channels_notified: number;
  total_channels: number;
  results: Array<{ ok: boolean; channel: string; error?: string }>;
  error?: string;
}

// ─── API Functions ───────────────────────────────────────────────────────────

async function callFunction<T>(endpoint: string, body: unknown): Promise<T> {
  const response = await fetch(`${FUNCTIONS_BASE}/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data as T;
}

/**
 * Send a notification to a Slack channel
 */
export async function sendSlackNotification(
  notification: SlackNotification
): Promise<SlackNotifyResponse> {
  return callFunction<SlackNotifyResponse>("slack-notify", notification);
}

/**
 * Run an AI operation and optionally post results to Slack
 */
export async function runSlackAIOperation(
  request: SlackAIRequest
): Promise<SlackAIResponse> {
  return callFunction<SlackAIResponse>("slack-ai-ops", request);
}

/**
 * Execute a smart operations action via Slack
 */
export async function executeSmartOps(
  request: SmartOpsRequest
): Promise<SmartOpsResponse> {
  return callFunction<SmartOpsResponse>("slack-smart-ops", request);
}

// ─── Convenience Functions ───────────────────────────────────────────────────

/** Send a quality alert notification to Slack */
export async function notifyQualityAlert(
  title: string,
  message: string,
  metadata?: Record<string, unknown>
) {
  return sendSlackNotification({
    type: "quality_alert",
    title,
    message,
    urgency: "high",
    metadata,
  });
}

/** Send a coaching update notification to Slack */
export async function notifyCoachingUpdate(
  agentName: string,
  topic: string,
  details: string
) {
  return sendSlackNotification({
    type: "coaching_update",
    title: `Coaching: ${agentName}`,
    message: `*Topic:* ${topic}\n${details}`,
    metadata: { agent: agentName, topic },
  });
}

/** Notify Slack about a new ticket */
export async function notifyTicketCreated(
  ticketId: string,
  description: string,
  priority: string
) {
  return sendSlackNotification({
    type: "ticket_created",
    title: `New Ticket #${ticketId}`,
    message: description,
    urgency: priority === "high" ? "high" : priority === "urgent" ? "critical" : "medium",
    metadata: { ticket_id: ticketId, priority },
  });
}

/** Run AI quality analysis and post summary to Slack */
export async function analyzeQualityToSlack(
  transcript: string,
  agentName: string,
  callType?: string
) {
  return runSlackAIOperation({
    operation: "quality_summary",
    input: { transcript, agent_name: agentName, call_type: callType },
    notify_slack: true,
  });
}

/** Ask 51Talk Assist via Slack */
export async function askAssistViaSlack(query: string) {
  return runSlackAIOperation({
    operation: "ai_assist",
    input: { message: query },
    notify_slack: true,
  });
}

/** Search knowledge base and post results to Slack */
export async function searchKBToSlack(query: string) {
  return runSlackAIOperation({
    operation: "kb_search",
    input: { query, limit: 5 },
    notify_slack: true,
  });
}

/** Escalate an issue through Slack */
export async function escalateViaSlack(
  level: number,
  reason: string,
  agentName: string,
  customerId?: string
) {
  return executeSmartOps({
    action: "escalate",
    payload: { level, reason, agent_name: agentName, customer_id: customerId, source: "AssistHub" },
  });
}

/** Broadcast a team alert via Slack */
export async function broadcastAlert(title: string, message: string, channels?: string[]) {
  return executeSmartOps({
    action: "broadcast_alert",
    payload: { title, message },
    target_channels: channels,
  });
}

/** Post operations dashboard summary to Slack */
export async function postOpsDashboard(metrics: Record<string, unknown>) {
  return executeSmartOps({
    action: "ops_dashboard",
    payload: metrics,
  });
}

/** Run a system health check and post to Slack */
export async function runHealthCheckToSlack(services?: Array<Record<string, string>>) {
  return executeSmartOps({
    action: "health_check",
    payload: { services },
  });
}

/** Post sync status update to Slack */
export async function notifySyncStatus(
  syncType: string,
  status: string,
  recordsProcessed: number,
  errorCount: number
) {
  return executeSmartOps({
    action: "sync_status",
    payload: { sync_type: syncType, status, records_processed: recordsProcessed, error_count: errorCount },
  });
}

/** Check if Slack integration is configured (test connectivity) */
export async function checkSlackConnection(): Promise<{
  connected: boolean;
  details: string;
}> {
  try {
    const result = await executeSmartOps({
      action: "health_check",
      payload: {
        services: [
          { name: "Slack Bot", status: "operational" },
        ],
      },
    });
    return {
      connected: result.success && result.channels_notified > 0,
      details: result.success
        ? `Connected - ${result.channels_notified} channel(s) reachable`
        : "Bot token configured but channels not reachable",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const isNotConfigured = message.includes("not configured");
    return {
      connected: false,
      details: isNotConfigured
        ? "Slack bot token not configured"
        : `Connection error: ${message}`,
    };
  }
}

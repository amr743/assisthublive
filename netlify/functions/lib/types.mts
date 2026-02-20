// Slack Integration Type Definitions for 51Talk AssistHub

// ─── Slack API Types ───────────────────────────────────────────────

export interface SlackEvent {
  type: string;
  challenge?: string;
  token?: string;
  event?: SlackEventPayload;
  event_id?: string;
  team_id?: string;
  api_app_id?: string;
}

export interface SlackEventPayload {
  type: string;
  user?: string;
  text?: string;
  channel?: string;
  ts?: string;
  thread_ts?: string;
  reaction?: string;
  item?: { type: string; channel: string; ts: string };
  bot_id?: string;
}

export interface SlackCommandPayload {
  command: string;
  text: string;
  response_url: string;
  trigger_id: string;
  user_id: string;
  user_name: string;
  channel_id: string;
  channel_name: string;
  team_id: string;
  team_domain: string;
}

export interface SlackInteractionPayload {
  type: string;
  trigger_id: string;
  user: { id: string; username: string; name: string };
  channel?: { id: string; name: string };
  team: { id: string; domain: string };
  actions?: SlackAction[];
  view?: SlackView;
  message?: SlackMessage;
  response_url?: string;
  callback_id?: string;
}

export interface SlackAction {
  action_id: string;
  block_id: string;
  type: string;
  value?: string;
  selected_option?: { value: string; text: { text: string } };
  text?: { text: string };
}

export interface SlackView {
  id: string;
  callback_id: string;
  state?: {
    values: Record<string, Record<string, { value?: string; selected_option?: { value: string } }>>;
  };
  private_metadata?: string;
}

export interface SlackMessage {
  ts: string;
  text: string;
  blocks?: SlackBlock[];
}

// ─── Block Kit Types ───────────────────────────────────────────────

export interface SlackBlock {
  type: string;
  block_id?: string;
  text?: SlackTextObject;
  elements?: SlackBlockElement[];
  fields?: SlackTextObject[];
  accessory?: SlackBlockElement;
  label?: SlackTextObject;
  element?: SlackBlockElement;
}

export interface SlackTextObject {
  type: 'plain_text' | 'mrkdwn';
  text: string;
  emoji?: boolean;
}

export interface SlackBlockElement {
  type: string;
  action_id?: string;
  text?: SlackTextObject;
  value?: string;
  style?: 'primary' | 'danger';
  url?: string;
  options?: SlackOption[];
  placeholder?: SlackTextObject;
}

export interface SlackOption {
  text: SlackTextObject;
  value: string;
  description?: SlackTextObject;
}

// ─── Notification Types ────────────────────────────────────────────

export interface SlackNotificationRequest {
  channel?: string;
  type: NotificationType;
  data: Record<string, unknown>;
}

export type NotificationType =
  | 'ticket_created'
  | 'ticket_assigned'
  | 'ticket_escalated'
  | 'ticket_resolved'
  | 'coaching_scheduled'
  | 'coaching_reminder'
  | 'coaching_completed'
  | 'report_ready'
  | 'sla_breach'
  | 'quality_alert'
  | 'agent_status_change'
  | 'daily_summary'
  | 'weekly_digest'
  | 'system_alert'
  | 'custom';

// ─── OAuth Types ───────────────────────────────────────────────────

export interface SlackOAuthResponse {
  ok: boolean;
  access_token?: string;
  token_type?: string;
  scope?: string;
  bot_user_id?: string;
  app_id?: string;
  team?: { id: string; name: string };
  authed_user?: { id: string; scope: string; access_token: string };
  incoming_webhook?: { channel: string; channel_id: string; configuration_url: string; url: string };
  error?: string;
}

// ─── Supabase Data Types ───────────────────────────────────────────

export interface TicketData {
  id: string;
  title: string;
  description?: string;
  type: string;
  priority: string;
  status: string;
  assigned_to?: string;
  created_by?: string;
  created_at: string;
}

export interface CoachingTicket {
  id: string;
  agent_id: string;
  auditor_id?: string;
  status: string;
  coaching_minutes?: number;
  scheduled_date?: string;
  created_at: string;
  overall_score?: number;
}

export interface DprReport {
  id: string;
  agent_id: string;
  report_date: string;
  class_12_plus_pct?: number;
  sop_total_score?: number;
  quality_score?: number;
}

export interface AgentProfile {
  user_id: string;
  name: string;
  email?: string;
  team_id?: string;
  role?: string;
}

export interface KbArticle {
  id: string;
  title: string;
  content?: string;
  category_id?: string;
  status: string;
}

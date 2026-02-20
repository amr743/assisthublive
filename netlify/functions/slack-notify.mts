// Slack Notification Sender
// Internal API endpoint for sending notifications to Slack from the app.
// Called by Supabase edge functions, n8n workflows, or the frontend.
// Supports all notification types: tickets, coaching, reports, SLA, alerts.

import type { Config, Context } from '@netlify/functions';
import type { SlackNotificationRequest, NotificationType } from './lib/types.mts';
import {
  postMessage,
  headerBlock,
  sectionBlock,
  fieldsBlock,
  actionsBlock,
  buttonElement,
  dividerBlock,
  contextBlock,
} from './lib/slack-client.mts';

export default async (req: Request, context: Context) => {
  // Verify internal API key for security
  const apiKey = req.headers.get('x-api-key') || req.headers.get('authorization')?.replace('Bearer ', '');
  const expectedKey = Netlify.env.get('SLACK_INTERNAL_API_KEY');

  if (!expectedKey) {
    return Response.json({ error: 'SLACK_INTERNAL_API_KEY not configured' }, { status: 503 });
  }

  if (apiKey !== expectedKey) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: SlackNotificationRequest;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { type, data, channel } = body;
  const targetChannel = channel || Netlify.env.get('SLACK_DEFAULT_CHANNEL');

  if (!targetChannel) {
    return Response.json({ error: 'No target channel specified and SLACK_DEFAULT_CHANNEL not set' }, { status: 400 });
  }

  if (!type) {
    return Response.json({ error: 'Notification type is required' }, { status: 400 });
  }

  try {
    const result = await sendNotification(targetChannel, type, data || {});
    return Response.json({ success: true, ...result });
  } catch (err) {
    console.error('Notification error:', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Failed to send notification' },
      { status: 500 }
    );
  }
};

async function sendNotification(
  channel: string,
  type: NotificationType,
  data: Record<string, unknown>
) {
  switch (type) {
    case 'ticket_created':
      return sendTicketCreatedNotification(channel, data);
    case 'ticket_assigned':
      return sendTicketAssignedNotification(channel, data);
    case 'ticket_escalated':
      return sendTicketEscalatedNotification(channel, data);
    case 'ticket_resolved':
      return sendTicketResolvedNotification(channel, data);
    case 'coaching_scheduled':
      return sendCoachingScheduledNotification(channel, data);
    case 'coaching_reminder':
      return sendCoachingReminderNotification(channel, data);
    case 'coaching_completed':
      return sendCoachingCompletedNotification(channel, data);
    case 'report_ready':
      return sendReportReadyNotification(channel, data);
    case 'sla_breach':
      return sendSlaBreachNotification(channel, data);
    case 'quality_alert':
      return sendQualityAlertNotification(channel, data);
    case 'agent_status_change':
      return sendAgentStatusNotification(channel, data);
    case 'daily_summary':
      return sendDailySummaryNotification(channel, data);
    case 'weekly_digest':
      return sendWeeklyDigestNotification(channel, data);
    case 'system_alert':
      return sendSystemAlertNotification(channel, data);
    case 'custom':
      return sendCustomNotification(channel, data);
    default:
      throw new Error(`Unknown notification type: ${type}`);
  }
}

// ─── Ticket Notifications ──────────────────────────────────────────

async function sendTicketCreatedNotification(channel: string, data: Record<string, unknown>) {
  const priorityEmoji = getPriorityEmoji(data.priority as string);
  return postMessage(channel, `New ticket: ${data.title}`, [
    headerBlock('New Ticket Created'),
    sectionBlock(
      `${priorityEmoji} *${data.title}*\n${data.description ? (data.description as string).substring(0, 200) : '_No description_'}`
    ),
    fieldsBlock([
      `*Type:*\n\`${formatLabel(data.type as string)}\``,
      `*Priority:*\n\`${data.priority}\``,
      `*Created by:*\n${data.created_by || 'System'}`,
      `*Status:*\n\`open\``,
    ]),
    dividerBlock(),
    actionsBlock('ticket_notify_actions', [
      buttonElement('assign_ticket', 'Take Ownership', data.id as string, 'primary'),
      buttonElement('escalate_ticket', 'Escalate', data.id as string, 'danger'),
    ]),
  ]);
}

async function sendTicketAssignedNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `Ticket assigned: ${data.title}`, [
    sectionBlock(
      `:bust_in_silhouette: *Ticket Assigned*\n*${data.title}* has been assigned to *${data.assigned_to_name || data.assigned_to}*`
    ),
    fieldsBlock([
      `*Priority:*\n\`${data.priority}\``,
      `*Assigned by:*\n${data.assigned_by || 'Auto-routing'}`,
    ]),
  ]);
}

async function sendTicketEscalatedNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `ESCALATION: ${data.title}`, [
    headerBlock(':rotating_light: Ticket Escalated'),
    sectionBlock(
      `*${data.title}* has been escalated and requires immediate attention.\n${data.reason || ''}`
    ),
    fieldsBlock([
      `*Original Priority:*\n\`${data.priority}\``,
      `*Escalated by:*\n${data.escalated_by || 'System'}`,
    ]),
    dividerBlock(),
    actionsBlock('escalation_notify_actions', [
      buttonElement('assign_ticket', 'Take Ownership', data.id as string, 'primary'),
    ]),
  ]);
}

async function sendTicketResolvedNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `Ticket resolved: ${data.title}`, [
    sectionBlock(
      `:white_check_mark: *Ticket Resolved*\n*${data.title}* has been resolved by *${data.resolved_by || 'Unknown'}*`
    ),
    ...(data.resolution
      ? [contextBlock([`Resolution: ${data.resolution as string}`])]
      : []),
  ]);
}

// ─── Coaching Notifications ────────────────────────────────────────

async function sendCoachingScheduledNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `Coaching session scheduled`, [
    headerBlock(':calendar: Coaching Session Scheduled'),
    fieldsBlock([
      `*Agent:*\n${data.agent_name || data.agent_id}`,
      `*Coach:*\n${data.coach_name || data.auditor_id}`,
      `*Date:*\n${data.scheduled_date}`,
      `*Duration:*\n${data.coaching_minutes || 'TBD'} min`,
    ]),
    ...(data.overall_score
      ? [sectionBlock(`Quality Score: *${data.overall_score}%*`)]
      : []),
  ]);
}

async function sendCoachingReminderNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `Coaching reminder`, [
    sectionBlock(
      `:bell: *Coaching Reminder*\nYou have a coaching session ${data.time_until || 'soon'}.\n` +
        `Agent: *${data.agent_name || 'Unknown'}* | Duration: *${data.coaching_minutes || 'TBD'} min*`
    ),
  ]);
}

async function sendCoachingCompletedNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `Coaching session completed`, [
    sectionBlock(
      `:star: *Coaching Completed*\nSession with *${data.agent_name || 'Unknown'}* has been completed.\n` +
        `Score: *${data.overall_score || 'N/A'}%* | Duration: *${data.coaching_minutes || 'N/A'} min*`
    ),
  ]);
}

// ─── Report Notifications ──────────────────────────────────────────

async function sendReportReadyNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `Report ready: ${data.report_type}`, [
    headerBlock(':bar_chart: Report Ready'),
    sectionBlock(`*${formatLabel(data.report_type as string)}* report has been generated.`),
    ...(data.summary ? [sectionBlock(data.summary as string)] : []),
    ...(data.highlights
      ? [
          fieldsBlock(
            Object.entries(data.highlights as Record<string, unknown>).map(
              ([key, val]) => `*${formatLabel(key)}:*\n${val}`
            )
          ),
        ]
      : []),
    contextBlock([`Generated: ${new Date().toLocaleString()}`]),
  ]);
}

// ─── SLA Notifications ─────────────────────────────────────────────

async function sendSlaBreachNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `SLA BREACH: ${data.breach_type}`, [
    headerBlock(':warning: SLA Breach Detected'),
    sectionBlock(
      `*Type:* \`${data.breach_type}\`\n*Details:* ${data.details || 'SLA threshold exceeded'}`
    ),
    fieldsBlock([
      `*Threshold:*\n${data.threshold || 'N/A'}`,
      `*Current Value:*\n${data.current_value || 'N/A'}`,
      `*Affected:*\n${data.affected_entity || 'N/A'}`,
      `*Severity:*\n\`${data.severity || 'high'}\``,
    ]),
    dividerBlock(),
    actionsBlock('sla_breach_actions', [
      buttonElement('acknowledge_sla', 'Acknowledge', data.id as string || 'ack', 'danger'),
    ]),
  ]);
}

// ─── Quality Notifications ─────────────────────────────────────────

async function sendQualityAlertNotification(channel: string, data: Record<string, unknown>) {
  const score = data.score as number;
  const scoreEmoji = score >= 75 ? ':large_green_circle:' : score >= 50 ? ':large_yellow_circle:' : ':red_circle:';

  return postMessage(channel, `Quality alert: Score ${score}%`, [
    sectionBlock(
      `${scoreEmoji} *Quality Alert*\nAgent: *${data.agent_name || 'Unknown'}*\nScore: *${score}%*\n` +
        (score < 50 ? '_Immediate coaching recommended_' : score < 75 ? '_Improvement needed_' : '_Above target_')
    ),
  ]);
}

// ─── Agent Status Notifications ────────────────────────────────────

async function sendAgentStatusNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, `Agent status: ${data.agent_name}`, [
    sectionBlock(
      `:bust_in_silhouette: *Agent Status Change*\n*${data.agent_name}*: \`${data.old_status}\` → \`${data.new_status}\``
    ),
  ]);
}

// ─── Summary Notifications ─────────────────────────────────────────

async function sendDailySummaryNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, 'Daily Summary', [
    headerBlock(':newspaper: Daily Summary'),
    sectionBlock(`*${new Date().toLocaleDateString()}*`),
    dividerBlock(),
    fieldsBlock([
      `*Tickets Created:*\n${data.tickets_created || 0}`,
      `*Tickets Resolved:*\n${data.tickets_resolved || 0}`,
      `*Coaching Sessions:*\n${data.coaching_sessions || 0}`,
      `*Audits Completed:*\n${data.audits_completed || 0}`,
    ]),
    ...(data.highlights
      ? [dividerBlock(), sectionBlock(`*Highlights*\n${data.highlights}`)]
      : []),
    contextBlock(['Automated daily summary from AssistHub']),
  ]);
}

async function sendWeeklyDigestNotification(channel: string, data: Record<string, unknown>) {
  return postMessage(channel, 'Weekly Digest', [
    headerBlock(':calendar: Weekly Digest'),
    sectionBlock(`*Week of ${data.week_start || 'N/A'}*`),
    dividerBlock(),
    fieldsBlock([
      `*Total Tickets:*\n${data.total_tickets || 0}`,
      `*Resolution Rate:*\n${data.resolution_rate || 'N/A'}%`,
      `*Avg Quality Score:*\n${data.avg_quality_score || 'N/A'}%`,
      `*Coaching Completion:*\n${data.coaching_completion || 'N/A'}%`,
    ]),
    ...(data.top_performers
      ? [dividerBlock(), sectionBlock(`*Top Performers*\n${data.top_performers}`)]
      : []),
    ...(data.areas_of_concern
      ? [sectionBlock(`*Areas of Concern*\n${data.areas_of_concern}`)]
      : []),
    contextBlock(['Automated weekly digest from AssistHub']),
  ]);
}

// ─── System Alert ──────────────────────────────────────────────────

async function sendSystemAlertNotification(channel: string, data: Record<string, unknown>) {
  const severity = (data.severity as string) || 'info';
  const emoji = severity === 'critical' ? ':rotating_light:' : severity === 'warning' ? ':warning:' : ':information_source:';

  return postMessage(channel, `System Alert: ${data.title}`, [
    sectionBlock(
      `${emoji} *System Alert: ${data.title}*\n${data.message || ''}`
    ),
    contextBlock([`Severity: ${severity} | ${new Date().toLocaleString()}`]),
  ]);
}

// ─── Custom Notification ───────────────────────────────────────────

async function sendCustomNotification(channel: string, data: Record<string, unknown>) {
  const blocks = [];
  if (data.title) blocks.push(headerBlock(data.title as string));
  if (data.message) blocks.push(sectionBlock(data.message as string));
  if (data.fields) {
    blocks.push(
      fieldsBlock(
        Object.entries(data.fields as Record<string, unknown>).map(
          ([key, val]) => `*${key}:*\n${val}`
        )
      )
    );
  }
  return postMessage(channel, (data.title as string) || 'Notification', blocks);
}

// ─── Helpers ───────────────────────────────────────────────────────

function getPriorityEmoji(priority: string): string {
  switch (priority) {
    case 'critical': return ':rotating_light:';
    case 'high': return ':warning:';
    case 'medium': return ':large_blue_circle:';
    case 'low': return ':white_circle:';
    default: return ':large_blue_circle:';
  }
}

function formatLabel(str: string): string {
  if (!str) return '';
  return str.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const config: Config = {
  path: '/api/slack/notify',
  method: 'POST',
};

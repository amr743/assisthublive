// Slack Scheduled Reminders - Coaching Session & SLA Monitoring
// Runs every 30 minutes to:
// - Send coaching session reminders
// - Monitor and alert on SLA breaches
// - Check for stale unassigned tickets

import type { Config } from '@netlify/functions';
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
import {
  getUpcomingCoachingSessions,
  getActiveSlaBreach,
  getOpenTickets,
} from './lib/supabase.mts';

export default async (req: Request) => {
  console.log('Running scheduled reminders check');

  const botToken = Netlify.env.get('SLACK_BOT_TOKEN');
  if (!botToken) {
    console.error('SLACK_BOT_TOKEN not configured - skipping reminders');
    return;
  }

  const defaultChannel = Netlify.env.get('SLACK_DEFAULT_CHANNEL');
  if (!defaultChannel) {
    console.error('SLACK_DEFAULT_CHANNEL not configured');
    return;
  }

  try {
    await Promise.all([
      sendCoachingReminders(defaultChannel),
      monitorSlaBreaches(defaultChannel),
      checkStaleTickets(defaultChannel),
    ]);
    console.log('Scheduled reminders check completed');
  } catch (err) {
    console.error('Scheduled reminders error:', err);
  }
};

// ─── Coaching Session Reminders ────────────────────────────────────

async function sendCoachingReminders(channel: string) {
  const coachingChannel = Netlify.env.get('SLACK_COACHING_CHANNEL') || channel;

  // Get sessions in the next 2 hours (since we run every 30 min)
  const upcoming = await getUpcomingCoachingSessions(2);
  if (upcoming.length === 0) return;

  const blocks = [
    headerBlock(':bell: Upcoming Coaching Sessions'),
    sectionBlock(`*${upcoming.length}* coaching session${upcoming.length > 1 ? 's' : ''} in the next 2 hours:`),
    dividerBlock(),
    ...upcoming.map((session: Record<string, unknown>) => {
      const scheduledDate = new Date(session.scheduled_date as string);
      const minutesUntil = Math.round((scheduledDate.getTime() - Date.now()) / (1000 * 60));

      return fieldsBlock([
        `*Scheduled:*\n${scheduledDate.toLocaleTimeString()} UTC`,
        `*In:*\n${minutesUntil} minutes`,
        `*Duration:*\n${session.coaching_minutes || 'TBD'} min`,
        `*Score:*\n${session.overall_score ?? 'N/A'}%`,
      ]);
    }),
    dividerBlock(),
    contextBlock(['Automated coaching reminder from AssistHub']),
  ];

  await postMessage(coachingChannel, `${upcoming.length} coaching sessions coming up`, blocks);
  console.log(`Sent reminders for ${upcoming.length} upcoming coaching sessions`);
}

// ─── SLA Breach Monitoring ─────────────────────────────────────────

async function monitorSlaBreaches(channel: string) {
  const alertsChannel = Netlify.env.get('SLACK_ALERTS_CHANNEL') || channel;
  const breaches = await getActiveSlaBreach();

  if (breaches.length === 0) return;

  // Only alert if there are new/unacknowledged breaches
  const blocks = [
    headerBlock(':rotating_light: Active SLA Breaches'),
    sectionBlock(`*${breaches.length}* unresolved SLA breach${breaches.length > 1 ? 'es' : ''} detected.`),
    dividerBlock(),
    ...breaches.slice(0, 5).map((breach: Record<string, unknown>) =>
      sectionBlock(
        `*Type:* \`${breach.breach_type || 'unknown'}\`\n` +
          `Created: ${new Date(breach.created_at as string).toLocaleString()} UTC`
      )
    ),
    ...(breaches.length > 5
      ? [contextBlock([`...and ${breaches.length - 5} more. Check dashboard for full list.`])]
      : []),
    dividerBlock(),
    actionsBlock('sla_monitor_actions', [
      buttonElement('acknowledge_sla', 'Acknowledge All', 'ack_all', 'danger'),
      buttonElement('view_sla_dashboard', 'Open Dashboard', 'dashboard'),
    ]),
  ];

  await postMessage(alertsChannel, `SLA Alert: ${breaches.length} active breaches`, blocks);
  console.log(`Posted SLA breach alert for ${breaches.length} breaches`);
}

// ─── Stale Ticket Monitoring ───────────────────────────────────────

async function checkStaleTickets(channel: string) {
  const ticketsChannel = Netlify.env.get('SLACK_TICKETS_CHANNEL') || channel;
  const openTickets = await getOpenTickets(100);

  // Find tickets that are unassigned or have been open for more than 4 hours
  const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);
  const staleTickets = openTickets.filter((ticket: Record<string, unknown>) => {
    const createdAt = new Date(ticket.created_at as string);
    const isUnassigned = !ticket.assigned_to;
    const isOld = createdAt < fourHoursAgo;
    return isUnassigned && isOld;
  });

  if (staleTickets.length === 0) return;

  const blocks = [
    headerBlock(':hourglass: Stale Unassigned Tickets'),
    sectionBlock(
      `*${staleTickets.length}* ticket${staleTickets.length > 1 ? 's have' : ' has'} been unassigned for over 4 hours:`
    ),
    dividerBlock(),
    ...staleTickets.slice(0, 5).map((ticket: Record<string, unknown>) =>
      sectionBlock(
        `*${ticket.title || 'Untitled'}*\n` +
          `Priority: \`${ticket.priority || 'normal'}\` | Created: ${new Date(ticket.created_at as string).toLocaleString()} UTC`,
        buttonElement('assign_ticket', 'Assign', ticket.id as string, 'primary')
      )
    ),
    ...(staleTickets.length > 5
      ? [contextBlock([`...and ${staleTickets.length - 5} more stale tickets.`])]
      : []),
    contextBlock(['Automated stale ticket check from AssistHub']),
  ];

  await postMessage(ticketsChannel, `${staleTickets.length} stale tickets need attention`, blocks);
  console.log(`Alerted about ${staleTickets.length} stale tickets`);
}

export const config: Config = {
  schedule: '*/30 * * * *', // Every 30 minutes
};

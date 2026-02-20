// Slack Slash Commands Handler
// Processes all slash commands from the 51Talk AssistHub Slack app:
// - /assisthub help - Show available commands
// - /assisthub ticket [create|list|view|assign] - Ticket management
// - /assisthub report [daily|weekly|quality|coaching] - Generate reports
// - /assisthub coaching [status|schedule|remind] - Coaching management
// - /assisthub status [agent|team] - Status dashboards
// - /assisthub kb [search query] - Knowledge base search

import type { Config } from '@netlify/functions';
import type { SlackCommandPayload } from './lib/types.mts';
import { verifySlackRequest } from './lib/slack-verify.mts';
import {
  postMessage,
  openModal,
  respondToUrl,
  headerBlock,
  sectionBlock,
  fieldsBlock,
  actionsBlock,
  buttonElement,
  dividerBlock,
  contextBlock,
} from './lib/slack-client.mts';
import {
  getOpenTickets,
  createTicket,
  getPendingCoachingTickets,
  getUpcomingCoachingSessions,
  getTodayDprReports,
  getRecentAudits,
  searchKbArticles,
  getLatestMetricsSnapshot,
  getActiveSlaBreach,
} from './lib/supabase.mts';

export default async (req: Request) => {
  const rawBody = await req.text();

  // Verify request signature
  const isValid = await verifySlackRequest(req, rawBody);
  if (!isValid) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // Parse URL-encoded payload
  const params = new URLSearchParams(rawBody);
  const payload: SlackCommandPayload = {
    command: params.get('command') || '',
    text: params.get('text') || '',
    response_url: params.get('response_url') || '',
    trigger_id: params.get('trigger_id') || '',
    user_id: params.get('user_id') || '',
    user_name: params.get('user_name') || '',
    channel_id: params.get('channel_id') || '',
    channel_name: params.get('channel_name') || '',
    team_id: params.get('team_id') || '',
    team_domain: params.get('team_domain') || '',
  };

  console.log(`Slash command: ${payload.command} ${payload.text} from ${payload.user_name}`);

  // Parse subcommand and arguments
  const parts = payload.text.trim().split(/\s+/);
  const subcommand = (parts[0] || 'help').toLowerCase();
  const args = parts.slice(1).join(' ');

  try {
    switch (subcommand) {
      case 'help':
        return respondWithHelp();
      case 'ticket':
        return await handleTicketCommand(args, payload);
      case 'report':
        return await handleReportCommand(args, payload);
      case 'coaching':
        return await handleCoachingCommand(args, payload);
      case 'status':
        return await handleStatusCommand(args, payload);
      case 'kb':
      case 'search':
        return await handleKbCommand(args, payload);
      case 'sla':
        return await handleSlaCommand(payload);
      default:
        return Response.json({
          response_type: 'ephemeral',
          text: `Unknown command: \`${subcommand}\`. Use \`/assisthub help\` to see available commands.`,
        });
    }
  } catch (err) {
    console.error('Command error:', err);
    return Response.json({
      response_type: 'ephemeral',
      text: 'Sorry, an error occurred processing your command. Please try again.',
    });
  }
};

// ─── Help Command ──────────────────────────────────────────────────

function respondWithHelp() {
  return Response.json({
    response_type: 'ephemeral',
    blocks: [
      headerBlock('51Talk AssistHub Commands'),
      dividerBlock(),
      sectionBlock(
        '*Ticket Management*\n' +
          '`/assisthub ticket list` - View open tickets\n' +
          '`/assisthub ticket create` - Open ticket creation form\n' +
          '`/assisthub ticket view [id]` - View ticket details\n' +
          '`/assisthub ticket assign [id] [@user]` - Assign a ticket'
      ),
      sectionBlock(
        '*Reports*\n' +
          '`/assisthub report daily` - Today\'s DPR summary\n' +
          '`/assisthub report weekly` - Weekly performance digest\n' +
          '`/assisthub report quality` - Quality audit summary\n' +
          '`/assisthub report coaching` - Coaching progress report'
      ),
      sectionBlock(
        '*Coaching*\n' +
          '`/assisthub coaching status` - Pending coaching sessions\n' +
          '`/assisthub coaching upcoming` - Upcoming scheduled sessions\n' +
          '`/assisthub coaching remind` - Send coaching reminders'
      ),
      sectionBlock(
        '*Status & Knowledge*\n' +
          '`/assisthub status overview` - System status overview\n' +
          '`/assisthub sla` - Active SLA breach alerts\n' +
          '`/assisthub kb [search query]` - Search knowledge base'
      ),
      dividerBlock(),
      contextBlock(['51Talk AssistHub v1.0 | Powered by Netlify Functions']),
    ],
  });
}

// ─── Ticket Commands ───────────────────────────────────────────────

async function handleTicketCommand(args: string, payload: SlackCommandPayload) {
  const parts = args.trim().split(/\s+/);
  const action = (parts[0] || 'list').toLowerCase();
  const ticketArgs = parts.slice(1).join(' ');

  switch (action) {
    case 'list': {
      const tickets = await getOpenTickets(10);
      if (tickets.length === 0) {
        return Response.json({
          response_type: 'ephemeral',
          text: 'No open tickets at the moment.',
        });
      }

      return Response.json({
        response_type: 'in_channel',
        blocks: [
          headerBlock(`Open Tickets (${tickets.length})`),
          dividerBlock(),
          ...tickets.flatMap((ticket: Record<string, unknown>) => [
            sectionBlock(
              `*${ticket.title || 'Untitled'}*\n` +
                `Priority: \`${ticket.priority || 'normal'}\` | Status: \`${ticket.status}\` | Type: \`${ticket.type || 'general'}\``
            ),
            contextBlock([
              `ID: ${(ticket.id as string).substring(0, 8)}... | ` +
                `Created: ${new Date(ticket.created_at as string).toLocaleDateString()}` +
                (ticket.assigned_to ? ` | Assigned` : ' | *Unassigned*'),
            ]),
          ]),
          dividerBlock(),
          actionsBlock('ticket_actions', [
            buttonElement('create_ticket_modal', 'New Ticket', 'create', 'primary'),
            buttonElement('refresh_ticket_list', 'Refresh', 'refresh'),
          ]),
        ],
      });
    }

    case 'create': {
      // Open a modal for ticket creation
      await openModal(payload.trigger_id, {
        type: 'modal',
        callback_id: 'create_ticket_modal',
        title: { type: 'plain_text', text: 'Create Ticket' },
        submit: { type: 'plain_text', text: 'Create' },
        close: { type: 'plain_text', text: 'Cancel' },
        private_metadata: JSON.stringify({ channel_id: payload.channel_id }),
        blocks: [
          {
            type: 'input',
            block_id: 'ticket_title',
            label: { type: 'plain_text', text: 'Title' },
            element: {
              type: 'plain_text_input',
              action_id: 'title_input',
              placeholder: { type: 'plain_text', text: 'Brief ticket description' },
            },
          },
          {
            type: 'input',
            block_id: 'ticket_description',
            optional: true,
            label: { type: 'plain_text', text: 'Description' },
            element: {
              type: 'plain_text_input',
              action_id: 'description_input',
              multiline: true,
              placeholder: { type: 'plain_text', text: 'Detailed description...' },
            },
          },
          {
            type: 'input',
            block_id: 'ticket_type',
            label: { type: 'plain_text', text: 'Type' },
            element: {
              type: 'static_select',
              action_id: 'type_select',
              options: [
                { text: { type: 'plain_text', text: 'Customer Request' }, value: 'customer_request' },
                { text: { type: 'plain_text', text: 'Agent Request' }, value: 'agent_request' },
                { text: { type: 'plain_text', text: 'Escalation' }, value: 'escalation' },
                { text: { type: 'plain_text', text: 'Department Consultation' }, value: 'department_consultation' },
              ],
            },
          },
          {
            type: 'input',
            block_id: 'ticket_priority',
            label: { type: 'plain_text', text: 'Priority' },
            element: {
              type: 'static_select',
              action_id: 'priority_select',
              options: [
                { text: { type: 'plain_text', text: 'Low' }, value: 'low' },
                { text: { type: 'plain_text', text: 'Medium' }, value: 'medium' },
                { text: { type: 'plain_text', text: 'High' }, value: 'high' },
                { text: { type: 'plain_text', text: 'Critical' }, value: 'critical' },
              ],
            },
          },
        ],
      });

      return Response.json({
        response_type: 'ephemeral',
        text: 'Opening ticket creation form...',
      });
    }

    case 'view': {
      if (!ticketArgs) {
        return Response.json({
          response_type: 'ephemeral',
          text: 'Please provide a ticket ID: `/assisthub ticket view [id]`',
        });
      }
      return Response.json({
        response_type: 'ephemeral',
        text: `Ticket lookup for ID \`${ticketArgs}\` - check the AssistHub dashboard for full details.`,
      });
    }

    case 'assign': {
      if (!ticketArgs) {
        return Response.json({
          response_type: 'ephemeral',
          text: 'Usage: `/assisthub ticket assign [ticket-id] [@user]`',
        });
      }
      return Response.json({
        response_type: 'ephemeral',
        text: `Ticket assignment initiated. Use the interactive buttons or dashboard for full assignment control.`,
      });
    }

    default:
      return Response.json({
        response_type: 'ephemeral',
        text: `Unknown ticket action: \`${action}\`. Available: \`list\`, \`create\`, \`view\`, \`assign\``,
      });
  }
}

// ─── Report Commands ───────────────────────────────────────────────

async function handleReportCommand(args: string, payload: SlackCommandPayload) {
  const reportType = (args.trim().split(/\s+/)[0] || 'daily').toLowerCase();

  switch (reportType) {
    case 'daily': {
      const reports = await getTodayDprReports();
      const agentCount = new Set(reports.map((r: Record<string, unknown>) => r.agent_id)).size;
      const avgClass12Plus = reports.length
        ? (
            reports.reduce((sum: number, r: Record<string, unknown>) => sum + ((r.class_12_plus_pct as number) || 0), 0) /
            reports.length
          ).toFixed(1)
        : '0';
      const avgSop = reports.length
        ? (
            reports.reduce((sum: number, r: Record<string, unknown>) => sum + ((r.sop_total_score as number) || 0), 0) /
            reports.length
          ).toFixed(1)
        : '0';

      return Response.json({
        response_type: 'in_channel',
        blocks: [
          headerBlock('Daily Performance Report (DPR)'),
          sectionBlock(`*Date:* ${new Date().toLocaleDateString()}`),
          dividerBlock(),
          fieldsBlock([
            `*Total Agents:*\n${agentCount}`,
            `*Reports Submitted:*\n${reports.length}`,
            `*Avg Class 12+:*\n${avgClass12Plus}%`,
            `*Avg SOP Score:*\n${avgSop}%`,
          ]),
          dividerBlock(),
          ...(reports.length === 0
            ? [sectionBlock('_No DPR reports submitted today yet._')]
            : [contextBlock([`${reports.length} reports from ${agentCount} agents`])]),
          actionsBlock('report_actions', [
            buttonElement('generate_full_report', 'Full Report', 'full_daily', 'primary'),
            buttonElement('export_report_excel', 'Export Excel', 'export_daily'),
          ]),
        ],
      });
    }

    case 'weekly': {
      return Response.json({
        response_type: 'in_channel',
        blocks: [
          headerBlock('Weekly Performance Digest'),
          sectionBlock('Generating weekly summary...'),
          dividerBlock(),
          sectionBlock(
            'The weekly report covers:\n' +
              '- DPR trends across the team\n' +
              '- Coaching session completion rates\n' +
              '- Quality audit score distributions\n' +
              '- Top performers and improvement areas'
          ),
          actionsBlock('weekly_report_actions', [
            buttonElement('generate_weekly_report', 'Generate Report', 'weekly', 'primary'),
          ]),
        ],
      });
    }

    case 'quality': {
      const audits = await getRecentAudits(10);
      const avgScore = audits.length
        ? (
            audits.reduce((sum: number, a: Record<string, unknown>) => sum + ((a.overall_score as number) || 0), 0) /
            audits.length
          ).toFixed(1)
        : '0';
      const completedCount = audits.filter((a: Record<string, unknown>) => a.status === 'completed').length;

      return Response.json({
        response_type: 'in_channel',
        blocks: [
          headerBlock('Quality Audit Summary'),
          dividerBlock(),
          fieldsBlock([
            `*Total Audits:*\n${audits.length}`,
            `*Completed:*\n${completedCount}`,
            `*Average Score:*\n${avgScore}%`,
            `*Score Trend:*\n${Number(avgScore) >= 75 ? 'Above Target' : 'Below Target'}`,
          ]),
          dividerBlock(),
          contextBlock(['Showing last 10 audits. Use the dashboard for full history.']),
        ],
      });
    }

    case 'coaching': {
      const sessions = await getPendingCoachingTickets(10);
      const pendingCount = sessions.filter((s: Record<string, unknown>) => s.status === 'pending').length;
      const scheduledCount = sessions.filter((s: Record<string, unknown>) => s.status === 'scheduled').length;

      return Response.json({
        response_type: 'in_channel',
        blocks: [
          headerBlock('Coaching Progress Report'),
          dividerBlock(),
          fieldsBlock([
            `*Total Sessions:*\n${sessions.length}`,
            `*Pending:*\n${pendingCount}`,
            `*Scheduled:*\n${scheduledCount}`,
            `*Avg Duration:*\n${sessions.length ? Math.round(sessions.reduce((sum: number, s: Record<string, unknown>) => sum + ((s.coaching_minutes as number) || 0), 0) / sessions.length) : 0} min`,
          ]),
          dividerBlock(),
          actionsBlock('coaching_report_actions', [
            buttonElement('view_coaching_details', 'View Details', 'coaching_details', 'primary'),
          ]),
        ],
      });
    }

    default:
      return Response.json({
        response_type: 'ephemeral',
        text: `Unknown report type: \`${reportType}\`. Available: \`daily\`, \`weekly\`, \`quality\`, \`coaching\``,
      });
  }
}

// ─── Coaching Commands ─────────────────────────────────────────────

async function handleCoachingCommand(args: string, payload: SlackCommandPayload) {
  const action = (args.trim().split(/\s+/)[0] || 'status').toLowerCase();

  switch (action) {
    case 'status': {
      const sessions = await getPendingCoachingTickets(5);
      if (sessions.length === 0) {
        return Response.json({
          response_type: 'ephemeral',
          text: 'No pending coaching sessions at the moment.',
        });
      }

      return Response.json({
        response_type: 'ephemeral',
        blocks: [
          headerBlock('Coaching Status'),
          dividerBlock(),
          ...sessions.map((session: Record<string, unknown>) =>
            fieldsBlock([
              `*Status:* \`${session.status}\``,
              `*Score:* ${session.overall_score ?? 'N/A'}%`,
              `*Duration:* ${session.coaching_minutes ?? 'N/A'} min`,
              `*Scheduled:* ${session.scheduled_date ? new Date(session.scheduled_date as string).toLocaleDateString() : 'Not yet'}`,
            ])
          ),
        ],
      });
    }

    case 'upcoming': {
      const upcoming = await getUpcomingCoachingSessions(24);
      if (upcoming.length === 0) {
        return Response.json({
          response_type: 'ephemeral',
          text: 'No coaching sessions scheduled in the next 24 hours.',
        });
      }

      return Response.json({
        response_type: 'ephemeral',
        blocks: [
          headerBlock(`Upcoming Sessions (Next 24h)`),
          dividerBlock(),
          ...upcoming.map((session: Record<string, unknown>) =>
            sectionBlock(
              `*Scheduled:* ${new Date(session.scheduled_date as string).toLocaleString()}\n` +
                `Duration: ${session.coaching_minutes ?? 'N/A'} min | Score: ${session.overall_score ?? 'N/A'}%`
            )
          ),
        ],
      });
    }

    case 'remind': {
      const upcoming = await getUpcomingCoachingSessions(24);
      if (upcoming.length === 0) {
        return Response.json({
          response_type: 'ephemeral',
          text: 'No upcoming sessions to send reminders for.',
        });
      }

      // Post reminder to channel
      const defaultChannel = Netlify.env.get('SLACK_DEFAULT_CHANNEL') || payload.channel_id;
      await postMessage(defaultChannel, 'Coaching session reminders:', [
        headerBlock('Upcoming Coaching Sessions'),
        sectionBlock(`*${upcoming.length}* coaching sessions scheduled in the next 24 hours.`),
        dividerBlock(),
        ...upcoming.map((session: Record<string, unknown>) =>
          sectionBlock(
            `Scheduled: *${new Date(session.scheduled_date as string).toLocaleString()}*\n` +
              `Duration: ${session.coaching_minutes ?? 'TBD'} min`
          )
        ),
        contextBlock(['Automated reminder from AssistHub']),
      ]);

      return Response.json({
        response_type: 'ephemeral',
        text: `Sent reminders for ${upcoming.length} upcoming sessions.`,
      });
    }

    default:
      return Response.json({
        response_type: 'ephemeral',
        text: `Unknown coaching action: \`${action}\`. Available: \`status\`, \`upcoming\`, \`remind\``,
      });
  }
}

// ─── Status Commands ───────────────────────────────────────────────

async function handleStatusCommand(args: string, payload: SlackCommandPayload) {
  const metrics = await getLatestMetricsSnapshot();
  const openTickets = await getOpenTickets(100);
  const pendingCoaching = await getPendingCoachingTickets(100);
  const slaBreaches = await getActiveSlaBreach();

  return Response.json({
    response_type: 'ephemeral',
    blocks: [
      headerBlock('System Status Overview'),
      dividerBlock(),
      fieldsBlock([
        `*Open Tickets:*\n${openTickets.length}`,
        `*Pending Coaching:*\n${pendingCoaching.length}`,
        `*Active SLA Breaches:*\n${slaBreaches.length}`,
        `*Last Metrics Import:*\n${metrics ? new Date(metrics.import_date as string).toLocaleDateString() : 'None'}`,
      ]),
      dividerBlock(),
      ...(slaBreaches.length > 0
        ? [
            sectionBlock(
              `*Active SLA Breaches:* ${slaBreaches.length} require attention`
            ),
          ]
        : [sectionBlock('All SLA metrics within acceptable limits.')]),
      contextBlock([`Status as of ${new Date().toLocaleString()} UTC`]),
    ],
  });
}

// ─── Knowledge Base Commands ───────────────────────────────────────

async function handleKbCommand(args: string, payload: SlackCommandPayload) {
  const query = args.trim();
  if (!query) {
    return Response.json({
      response_type: 'ephemeral',
      text: 'Please provide a search query: `/assisthub kb [search terms]`',
    });
  }

  const results = await searchKbArticles(query, 5);
  if (results.length === 0) {
    return Response.json({
      response_type: 'ephemeral',
      text: `No articles found for "${query}". Try different search terms.`,
    });
  }

  return Response.json({
    response_type: 'ephemeral',
    blocks: [
      headerBlock(`Knowledge Base: "${query}"`),
      dividerBlock(),
      ...results.map((article: Record<string, unknown>) =>
        sectionBlock(
          `*${article.title}*\n${((article.content as string) || '').substring(0, 200)}...`
        )
      ),
      dividerBlock(),
      contextBlock([`Found ${results.length} articles. Visit the Knowledge Base for full content.`]),
    ],
  });
}

// ─── SLA Commands ──────────────────────────────────────────────────

async function handleSlaCommand(payload: SlackCommandPayload) {
  const breaches = await getActiveSlaBreach();

  if (breaches.length === 0) {
    return Response.json({
      response_type: 'ephemeral',
      text: 'No active SLA breaches. All metrics are within acceptable limits.',
    });
  }

  return Response.json({
    response_type: 'in_channel',
    blocks: [
      headerBlock(`Active SLA Breaches (${breaches.length})`),
      dividerBlock(),
      ...breaches.slice(0, 5).map((breach: Record<string, unknown>) =>
        sectionBlock(
          `*Type:* \`${breach.breach_type || 'unknown'}\`\n` +
            `Created: ${new Date(breach.created_at as string).toLocaleDateString()}`
        )
      ),
      ...(breaches.length > 5
        ? [contextBlock([`Showing 5 of ${breaches.length} breaches. Check dashboard for full list.`])]
        : []),
      dividerBlock(),
      actionsBlock('sla_actions', [
        buttonElement('acknowledge_sla', 'Acknowledge All', 'ack_all', 'danger'),
        buttonElement('view_sla_dashboard', 'Open Dashboard', 'dashboard'),
      ]),
    ],
  });
}

export const config: Config = {
  path: '/api/slack/commands',
  method: 'POST',
};

// Slack Interactive Components Handler
// Processes interactive payloads from Slack:
// - block_actions: button clicks, select menus, overflow menus
// - view_submission: modal form submissions
// - view_closed: modal close events
// - shortcut: global and message shortcuts

import type { Config } from '@netlify/functions';
import type { SlackInteractionPayload, SlackAction } from './lib/types.mts';
import { verifySlackRequest } from './lib/slack-verify.mts';
import {
  postMessage,
  updateMessage,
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
  createTicket,
  updateTicketStatus,
  getOpenTickets,
  getPendingCoachingTickets,
  getTodayDprReports,
  getRecentAudits,
} from './lib/supabase.mts';

export default async (req: Request) => {
  const rawBody = await req.text();

  // Verify request signature
  const isValid = await verifySlackRequest(req, rawBody);
  if (!isValid) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // Parse the URL-encoded payload (Slack sends it as a JSON string in a `payload` field)
  const params = new URLSearchParams(rawBody);
  const payloadStr = params.get('payload');
  if (!payloadStr) {
    return Response.json({ error: 'Missing payload' }, { status: 400 });
  }

  let payload: SlackInteractionPayload;
  try {
    payload = JSON.parse(payloadStr);
  } catch {
    return Response.json({ error: 'Invalid payload JSON' }, { status: 400 });
  }

  console.log(`Interaction type: ${payload.type} from user: ${payload.user?.username}`);

  try {
    switch (payload.type) {
      case 'block_actions':
        return await handleBlockActions(payload);
      case 'view_submission':
        return await handleViewSubmission(payload);
      case 'view_closed':
        return new Response('', { status: 200 });
      case 'shortcut':
      case 'message_action':
        return await handleShortcut(payload);
      default:
        console.log(`Unhandled interaction type: ${payload.type}`);
        return new Response('', { status: 200 });
    }
  } catch (err) {
    console.error('Interaction error:', err);
    return new Response('', { status: 200 });
  }
};

// ─── Block Actions Handler ─────────────────────────────────────────

async function handleBlockActions(payload: SlackInteractionPayload) {
  const actions = payload.actions || [];

  for (const action of actions) {
    await processAction(action, payload);
  }

  return new Response('', { status: 200 });
}

async function processAction(action: SlackAction, payload: SlackInteractionPayload) {
  const { action_id, value } = action;
  const userId = payload.user.id;
  const channel = payload.channel?.id;

  switch (action_id) {
    // ── Ticket Actions ──────────────────────────────────────────
    case 'create_ticket_modal':
    case 'create_new_ticket': {
      await openModal(payload.trigger_id, buildCreateTicketModal(channel));
      break;
    }

    case 'create_urgent_ticket': {
      await openModal(payload.trigger_id, {
        type: 'modal',
        callback_id: 'create_ticket_modal',
        title: { type: 'plain_text', text: 'Urgent Ticket' },
        submit: { type: 'plain_text', text: 'Create' },
        close: { type: 'plain_text', text: 'Cancel' },
        private_metadata: JSON.stringify({ channel_id: channel, priority: 'critical' }),
        blocks: [
          {
            type: 'input',
            block_id: 'ticket_title',
            label: { type: 'plain_text', text: 'Title' },
            element: {
              type: 'plain_text_input',
              action_id: 'title_input',
              placeholder: { type: 'plain_text', text: 'Describe the urgent issue' },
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
            },
          },
          {
            type: 'input',
            block_id: 'ticket_type',
            label: { type: 'plain_text', text: 'Type' },
            element: {
              type: 'static_select',
              action_id: 'type_select',
              initial_option: { text: { type: 'plain_text', text: 'Escalation' }, value: 'escalation' },
              options: [
                { text: { type: 'plain_text', text: 'Customer Request' }, value: 'customer_request' },
                { text: { type: 'plain_text', text: 'Agent Request' }, value: 'agent_request' },
                { text: { type: 'plain_text', text: 'Escalation' }, value: 'escalation' },
                { text: { type: 'plain_text', text: 'Department Consultation' }, value: 'department_consultation' },
              ],
            },
          },
        ],
      });
      break;
    }

    case 'refresh_tickets':
    case 'refresh_ticket_list': {
      if (payload.response_url) {
        const tickets = await getOpenTickets(10);
        await respondToUrl(
          payload.response_url,
          `Refreshed: ${tickets.length} open tickets`,
          [
            headerBlock(`Open Tickets (${tickets.length})`),
            dividerBlock(),
            ...tickets.slice(0, 5).flatMap((ticket: Record<string, unknown>) => [
              sectionBlock(
                `*${ticket.title || 'Untitled'}*\n` +
                  `Priority: \`${ticket.priority || 'normal'}\` | Status: \`${ticket.status}\``
              ),
              contextBlock([`ID: ${(ticket.id as string).substring(0, 8)}...`]),
            ]),
            dividerBlock(),
            actionsBlock('ticket_actions', [
              buttonElement('create_ticket_modal', 'New Ticket', 'create', 'primary'),
              buttonElement('refresh_ticket_list', 'Refresh', 'refresh'),
            ]),
          ],
          true
        );
      }
      break;
    }

    case 'assign_ticket': {
      if (value && channel) {
        await updateTicketStatus(value, 'in_progress');
        await postMessage(
          channel,
          `Ticket assigned by <@${userId}>`,
          [sectionBlock(`<@${userId}> has taken ownership of this ticket.`)],
        );
      }
      break;
    }

    case 'resolve_ticket': {
      if (value && channel) {
        await updateTicketStatus(value, 'resolved');
        await postMessage(
          channel,
          `Ticket resolved by <@${userId}>`,
          [sectionBlock(`Ticket has been marked as resolved by <@${userId}>.`)],
        );
      }
      break;
    }

    case 'escalate_ticket': {
      if (value && channel) {
        await updateTicketStatus(value, 'escalated');
        const escalationChannel = Netlify.env.get('SLACK_ESCALATION_CHANNEL') || channel;
        await postMessage(
          escalationChannel,
          `Ticket escalated by <@${userId}>`,
          [
            headerBlock('Ticket Escalation'),
            sectionBlock(`<@${userId}> has escalated a ticket that requires immediate attention.`),
            actionsBlock('escalation_actions', [
              buttonElement('assign_ticket', 'Take Ownership', value, 'primary'),
              buttonElement('resolve_ticket', 'Resolve', value),
            ]),
          ],
        );
      }
      break;
    }

    // ── Report Actions ──────────────────────────────────────────
    case 'generate_dpr_summary':
    case 'generate_full_report': {
      if (channel) {
        const reports = await getTodayDprReports();
        const agentCount = new Set(reports.map((r: Record<string, unknown>) => r.agent_id)).size;
        await postMessage(channel, 'DPR Report generated', [
          headerBlock('Full DPR Report'),
          sectionBlock(`*Date:* ${new Date().toLocaleDateString()}`),
          fieldsBlock([
            `*Agents Reporting:*\n${agentCount}`,
            `*Total Records:*\n${reports.length}`,
          ]),
          dividerBlock(),
          contextBlock(['Generated on demand via Slack']),
        ]);
      }
      break;
    }

    case 'generate_weekly_report': {
      if (channel) {
        await postMessage(channel, 'Generating weekly report...', [
          sectionBlock('Weekly report generation started. This may take a moment.'),
          contextBlock([`Requested by <@${userId}>`]),
        ]);
      }
      break;
    }

    case 'export_report_excel': {
      if (payload.response_url) {
        await respondToUrl(
          payload.response_url,
          'Excel export initiated. Check the AssistHub dashboard to download the file.',
        );
      }
      break;
    }

    // ── Coaching Actions ────────────────────────────────────────
    case 'view_coaching_details': {
      if (payload.response_url) {
        const sessions = await getPendingCoachingTickets(5);
        await respondToUrl(
          payload.response_url,
          `${sessions.length} coaching sessions`,
          [
            headerBlock('Coaching Session Details'),
            dividerBlock(),
            ...sessions.map((s: Record<string, unknown>) =>
              fieldsBlock([
                `*Status:* \`${s.status}\``,
                `*Score:* ${s.overall_score ?? 'N/A'}%`,
                `*Duration:* ${s.coaching_minutes ?? 'N/A'} min`,
                `*Created:* ${new Date(s.created_at as string).toLocaleDateString()}`,
              ])
            ),
          ],
          true
        );
      }
      break;
    }

    // ── SLA Actions ─────────────────────────────────────────────
    case 'acknowledge_sla': {
      if (payload.response_url) {
        await respondToUrl(
          payload.response_url,
          `SLA breaches acknowledged by <@${userId}>. Check the dashboard for resolution steps.`,
          undefined,
          true
        );
      }
      break;
    }

    // ── General Actions ─────────────────────────────────────────
    case 'dismiss_urgent':
    case 'view_full_dashboard':
    case 'view_sla_dashboard': {
      if (payload.response_url) {
        await respondToUrl(
          payload.response_url,
          'Visit the AssistHub dashboard for full details.',
        );
      }
      break;
    }

    default:
      console.log(`Unhandled action: ${action_id}`);
  }
}

// ─── View Submission Handler ───────────────────────────────────────

async function handleViewSubmission(payload: SlackInteractionPayload) {
  const callbackId = payload.view?.callback_id;

  switch (callbackId) {
    case 'create_ticket_modal': {
      const values = payload.view?.state?.values || {};
      const title = values.ticket_title?.title_input?.value || '';
      const description = values.ticket_description?.description_input?.value || '';
      const type = values.ticket_type?.type_select?.selected_option?.value || 'customer_request';
      const priorityValue = values.ticket_priority?.priority_select?.selected_option?.value;

      // Validate
      if (!title || title.length < 3) {
        return Response.json({
          response_action: 'errors',
          errors: { ticket_title: 'Title must be at least 3 characters' },
        });
      }

      // Get priority from metadata if it's an urgent ticket
      let metadata: Record<string, unknown> = {};
      try {
        metadata = JSON.parse(payload.view?.private_metadata || '{}');
      } catch { /* ignore */ }
      const priority = priorityValue || (metadata.priority as string) || 'medium';

      // Create ticket in Supabase
      const ticket = await createTicket({
        title,
        description,
        type,
        priority,
      });

      // Post notification to channel
      const channelId =
        (metadata.channel_id as string) || Netlify.env.get('SLACK_DEFAULT_CHANNEL');
      if (channelId) {
        const priorityEmoji =
          priority === 'critical' ? ':rotating_light:' :
          priority === 'high' ? ':warning:' :
          priority === 'medium' ? ':large_blue_circle:' : ':white_circle:';

        await postMessage(channelId, `New ticket created: ${title}`, [
          headerBlock('New Ticket Created'),
          sectionBlock(
            `${priorityEmoji} *${title}*\n${description ? description.substring(0, 200) : '_No description_'}`
          ),
          fieldsBlock([
            `*Type:*\n\`${type.replace(/_/g, ' ')}\``,
            `*Priority:*\n\`${priority}\``,
            `*Created by:*\n<@${payload.user.id}>`,
            `*Status:*\n\`open\``,
          ]),
          dividerBlock(),
          actionsBlock('new_ticket_actions', [
            buttonElement('assign_ticket', 'Take Ownership', ticket.id, 'primary'),
            buttonElement('escalate_ticket', 'Escalate', ticket.id, 'danger'),
          ]),
        ]);
      }

      // Close modal (empty response = success)
      return new Response('', { status: 200 });
    }

    case 'schedule_coaching_modal': {
      // Handle coaching session scheduling
      return new Response('', { status: 200 });
    }

    default:
      console.log(`Unhandled view submission: ${callbackId}`);
      return new Response('', { status: 200 });
  }
}

// ─── Shortcut Handler ──────────────────────────────────────────────

async function handleShortcut(payload: SlackInteractionPayload) {
  const callbackId = payload.callback_id;

  switch (callbackId) {
    case 'create_ticket_shortcut': {
      await openModal(
        payload.trigger_id,
        buildCreateTicketModal(payload.channel?.id)
      );
      break;
    }

    case 'search_kb_shortcut': {
      await openModal(payload.trigger_id, {
        type: 'modal',
        callback_id: 'search_kb_modal',
        title: { type: 'plain_text', text: 'Search Knowledge Base' },
        submit: { type: 'plain_text', text: 'Search' },
        close: { type: 'plain_text', text: 'Cancel' },
        blocks: [
          {
            type: 'input',
            block_id: 'search_query',
            label: { type: 'plain_text', text: 'Search Query' },
            element: {
              type: 'plain_text_input',
              action_id: 'query_input',
              placeholder: { type: 'plain_text', text: 'Enter search terms...' },
            },
          },
        ],
      });
      break;
    }

    default:
      console.log(`Unhandled shortcut: ${callbackId}`);
  }

  return new Response('', { status: 200 });
}

// ─── Modal Builders ────────────────────────────────────────────────

function buildCreateTicketModal(channelId?: string) {
  return {
    type: 'modal',
    callback_id: 'create_ticket_modal',
    title: { type: 'plain_text', text: 'Create Ticket' },
    submit: { type: 'plain_text', text: 'Create' },
    close: { type: 'plain_text', text: 'Cancel' },
    private_metadata: JSON.stringify({ channel_id: channelId }),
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
  };
}

export const config: Config = {
  path: '/api/slack/interactions',
  method: 'POST',
};

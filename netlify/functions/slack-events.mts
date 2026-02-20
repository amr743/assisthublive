// Slack Events API Handler
// Receives and processes events from the Slack Events API:
// - URL verification challenge
// - app_mention: respond when bot is @mentioned
// - message: track conversations, auto-respond to keywords
// - reaction_added: track feedback reactions
// - member_joined_channel: welcome messages

import type { Config } from '@netlify/functions';
import type { SlackEvent, SlackEventPayload } from './lib/types.mts';
import { verifySlackRequest } from './lib/slack-verify.mts';
import {
  postMessage,
  postEphemeral,
  addReaction,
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
  getPendingCoachingTickets,
  searchKbArticles,
  getProfileByEmail,
  getUserInfo,
} from './lib/supabase.mts';

export default async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200 });
  }

  const rawBody = await req.text();

  // Parse payload first to handle URL verification (which doesn't need signature verification)
  let payload: SlackEvent;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Slack URL verification challenge - must respond immediately
  if (payload.type === 'url_verification' && payload.challenge) {
    return Response.json({ challenge: payload.challenge });
  }

  // Verify request signature for all other events
  const isValid = await verifySlackRequest(req, rawBody);
  if (!isValid) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // Acknowledge receipt immediately (Slack expects response within 3 seconds)
  if (payload.type === 'event_callback' && payload.event) {
    // Process event asynchronously
    try {
      await handleEvent(payload.event);
    } catch (err) {
      console.error('Event processing error:', err);
    }
  }

  return new Response('', { status: 200 });
};

async function handleEvent(event: SlackEventPayload) {
  // Ignore bot messages to prevent loops
  if (event.bot_id) return;

  switch (event.type) {
    case 'app_mention':
      await handleAppMention(event);
      break;
    case 'message':
      await handleMessage(event);
      break;
    case 'reaction_added':
      await handleReactionAdded(event);
      break;
    case 'member_joined_channel':
      await handleMemberJoined(event);
      break;
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }
}

// ─── App Mention Handler ───────────────────────────────────────────

async function handleAppMention(event: SlackEventPayload) {
  const { text, channel, user, ts } = event;
  if (!text || !channel) return;

  const lowerText = text.toLowerCase();

  if (lowerText.includes('help')) {
    await postMessage(channel, 'Here are the available commands:', [
      headerBlock('51Talk AssistHub Bot'),
      sectionBlock(
        'I can help you with tickets, coaching, reports, and more. Here are some things you can ask:'
      ),
      dividerBlock(),
      sectionBlock(
        '*Tickets*\n' +
          '`@AssistHub show open tickets` - View open tickets\n' +
          '`@AssistHub create ticket [title]` - Create a new ticket'
      ),
      sectionBlock(
        '*Coaching*\n' +
          '`@AssistHub coaching status` - View pending coaching sessions\n' +
          '`@AssistHub coaching reminders` - Check upcoming sessions'
      ),
      sectionBlock(
        '*Reports & Knowledge*\n' +
          '`@AssistHub daily report` - Get today\'s DPR summary\n' +
          '`@AssistHub search [query]` - Search knowledge base'
      ),
      dividerBlock(),
      contextBlock(['Use slash commands for quick actions: `/assisthub help`']),
    ], ts);
  } else if (lowerText.includes('open ticket') || lowerText.includes('show ticket')) {
    await showOpenTickets(channel, ts);
  } else if (lowerText.includes('coaching status') || lowerText.includes('coaching')) {
    await showCoachingStatus(channel, ts);
  } else if (lowerText.includes('search')) {
    const query = text.replace(/<@[^>]+>/g, '').replace(/search/i, '').trim();
    if (query) {
      await searchAndRespond(channel, query, ts);
    } else {
      await postMessage(channel, 'Please provide a search query. Example: `@AssistHub search call quality`', [], ts);
    }
  } else if (lowerText.includes('daily report') || lowerText.includes('dpr')) {
    await postMessage(
      channel,
      'Use the `/assisthub report daily` command to generate today\'s DPR summary, or I can show you the latest data.',
      [
        sectionBlock('Would you like me to generate a quick DPR summary?'),
        actionsBlock('dpr_actions', [
          buttonElement('generate_dpr_summary', 'Generate DPR Summary', 'dpr_today', 'primary'),
          buttonElement('view_full_dashboard', 'Open Dashboard', 'dashboard'),
        ]),
      ],
      ts
    );
  } else {
    await postMessage(
      channel,
      `Hey <@${user}>! I'm the AssistHub bot. Mention me with \`help\` to see what I can do, or use \`/assisthub help\` for slash commands.`,
      [],
      ts
    );
  }
}

// ─── Message Handler ───────────────────────────────────────────────

async function handleMessage(event: SlackEventPayload) {
  const { text, channel, user } = event;
  if (!text || !channel || !user) return;

  const lowerText = text.toLowerCase();

  // Auto-respond to urgent keywords in channels
  if (lowerText.includes('urgent') && lowerText.includes('ticket')) {
    await addReaction(channel, event.ts!, 'rotating_light');
    await postMessage(
      channel,
      `<@${user}> I noticed an urgent ticket mention. Would you like to create a high-priority ticket?`,
      [
        actionsBlock('urgent_ticket_actions', [
          buttonElement('create_urgent_ticket', 'Create Urgent Ticket', 'urgent', 'danger'),
          buttonElement('dismiss_urgent', 'Dismiss', 'dismiss'),
        ]),
      ],
      event.ts
    );
  }

  // Auto-respond to SLA breach keywords
  if (lowerText.includes('sla') && (lowerText.includes('breach') || lowerText.includes('violation'))) {
    await addReaction(channel, event.ts!, 'warning');
  }

  // Auto-respond to coaching-related queries
  if (lowerText.includes('coaching') && lowerText.includes('schedule')) {
    await postEphemeral(
      channel,
      user,
      'Need to schedule a coaching session? Use `/assisthub coaching schedule` or visit the Coaching Hub in the dashboard.'
    );
  }
}

// ─── Reaction Handler ──────────────────────────────────────────────

async function handleReactionAdded(event: SlackEventPayload) {
  const { reaction, user, item } = event;
  if (!reaction || !item || !user) return;

  // Track specific reactions for feedback workflows
  if (reaction === 'white_check_mark' && item.type === 'message') {
    console.log(`User ${user} marked message as resolved in ${item.channel}`);
  }

  if (reaction === 'eyes' && item.type === 'message') {
    console.log(`User ${user} is reviewing message in ${item.channel}`);
  }
}

// ─── Member Joined Handler ─────────────────────────────────────────

async function handleMemberJoined(event: SlackEventPayload) {
  const { user, channel } = event;
  if (!user || !channel) return;

  await postEphemeral(channel, user, 'Welcome to the team!', [
    headerBlock('Welcome to 51Talk AssistHub!'),
    sectionBlock(
      `Hey <@${user}>! Welcome to the team. Here are some things to get you started:`
    ),
    dividerBlock(),
    sectionBlock(
      '*Quick Start*\n' +
        '1. Use `/assisthub help` to see all available commands\n' +
        '2. Check out the Knowledge Base with `/assisthub kb search [topic]`\n' +
        '3. View your dashboard at the AssistHub web app'
    ),
    contextBlock(['Need help? Ask in this channel or mention @AssistHub']),
  ]);
}

// ─── Helper Functions ──────────────────────────────────────────────

async function showOpenTickets(channel: string, threadTs?: string) {
  try {
    const tickets = await getOpenTickets(5);
    if (tickets.length === 0) {
      await postMessage(channel, 'No open tickets at the moment.', [], threadTs);
      return;
    }

    const blocks = [
      headerBlock(`Open Tickets (${tickets.length})`),
      dividerBlock(),
      ...tickets.flatMap((ticket: Record<string, unknown>) => [
        sectionBlock(
          `*${ticket.title || 'Untitled'}*\n` +
            `Status: \`${ticket.status}\` | Priority: \`${ticket.priority || 'normal'}\` | Type: \`${ticket.type || 'general'}\``
        ),
        contextBlock([
          `Created: ${new Date(ticket.created_at as string).toLocaleDateString()}` +
            (ticket.assigned_to ? ` | Assigned to: ${ticket.assigned_to}` : ' | Unassigned'),
        ]),
      ]),
      dividerBlock(),
      actionsBlock('ticket_list_actions', [
        buttonElement('refresh_tickets', 'Refresh', 'refresh'),
        buttonElement('create_new_ticket', 'Create Ticket', 'new', 'primary'),
      ]),
    ];

    await postMessage(channel, `Found ${tickets.length} open tickets`, blocks, threadTs);
  } catch (err) {
    console.error('Error fetching tickets:', err);
    await postMessage(channel, 'Sorry, I had trouble fetching tickets. Please try again.', [], threadTs);
  }
}

async function showCoachingStatus(channel: string, threadTs?: string) {
  try {
    const sessions = await getPendingCoachingTickets(5);
    if (sessions.length === 0) {
      await postMessage(channel, 'No pending coaching sessions.', [], threadTs);
      return;
    }

    const blocks = [
      headerBlock(`Pending Coaching Sessions (${sessions.length})`),
      dividerBlock(),
      ...sessions.map((session: Record<string, unknown>) =>
        fieldsBlock([
          `*Status:* \`${session.status}\``,
          `*Score:* ${session.overall_score ?? 'N/A'}%`,
          `*Minutes:* ${session.coaching_minutes ?? 'N/A'}`,
          `*Scheduled:* ${session.scheduled_date ? new Date(session.scheduled_date as string).toLocaleDateString() : 'Not scheduled'}`,
        ])
      ),
      dividerBlock(),
      contextBlock(['Use `/assisthub coaching schedule` to manage sessions']),
    ];

    await postMessage(channel, `Found ${sessions.length} pending coaching sessions`, blocks, threadTs);
  } catch (err) {
    console.error('Error fetching coaching:', err);
    await postMessage(channel, 'Sorry, I had trouble fetching coaching data. Please try again.', [], threadTs);
  }
}

async function searchAndRespond(channel: string, query: string, threadTs?: string) {
  try {
    const results = await searchKbArticles(query, 5);
    if (results.length === 0) {
      await postMessage(channel, `No knowledge base articles found for "${query}".`, [], threadTs);
      return;
    }

    const blocks = [
      headerBlock(`Search Results for "${query}"`),
      dividerBlock(),
      ...results.map((article: Record<string, unknown>) =>
        sectionBlock(
          `*${article.title}*\n${((article.content as string) || '').substring(0, 150)}...`
        )
      ),
      dividerBlock(),
      contextBlock([`Found ${results.length} articles. Visit the Knowledge Base for full content.`]),
    ];

    await postMessage(channel, `Found ${results.length} articles for "${query}"`, blocks, threadTs);
  } catch (err) {
    console.error('Error searching KB:', err);
    await postMessage(channel, 'Sorry, I had trouble searching the knowledge base.', [], threadTs);
  }
}

export const config: Config = {
  path: '/api/slack/events',
  method: 'POST',
};

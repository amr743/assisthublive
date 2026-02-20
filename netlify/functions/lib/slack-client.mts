// Slack Web API Client for 51Talk AssistHub
// Provides methods for posting messages, opening modals, and managing channels

import type { SlackBlock, SlackTextObject, SlackOption } from './types.mts';

const SLACK_API_BASE = 'https://slack.com/api';

function getBotToken(): string {
  const token = Netlify.env.get('SLACK_BOT_TOKEN');
  if (!token) throw new Error('SLACK_BOT_TOKEN not configured');
  return token;
}

async function slackApiCall<T = Record<string, unknown>>(
  method: string,
  body: Record<string, unknown>,
  token?: string
): Promise<T & { ok: boolean; error?: string }> {
  const response = await fetch(`${SLACK_API_BASE}/${method}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token || getBotToken()}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify(body),
  });

  const data = (await response.json()) as T & { ok: boolean; error?: string };
  if (!data.ok) {
    console.error(`Slack API ${method} error:`, data.error);
  }
  return data;
}

// ─── Message Operations ────────────────────────────────────────────

export async function postMessage(
  channel: string,
  text: string,
  blocks?: SlackBlock[],
  threadTs?: string
) {
  return slackApiCall('chat.postMessage', {
    channel,
    text,
    ...(blocks && { blocks }),
    ...(threadTs && { thread_ts: threadTs }),
    unfurl_links: false,
  });
}

export async function updateMessage(channel: string, ts: string, text: string, blocks?: SlackBlock[]) {
  return slackApiCall('chat.update', {
    channel,
    ts,
    text,
    ...(blocks && { blocks }),
  });
}

export async function postEphemeral(channel: string, user: string, text: string, blocks?: SlackBlock[]) {
  return slackApiCall('chat.postEphemeral', {
    channel,
    user,
    text,
    ...(blocks && { blocks }),
  });
}

export async function addReaction(channel: string, timestamp: string, emoji: string) {
  return slackApiCall('reactions.add', {
    channel,
    timestamp,
    name: emoji,
  });
}

// ─── Modal / View Operations ───────────────────────────────────────

export async function openModal(triggerId: string, view: Record<string, unknown>) {
  return slackApiCall('views.open', {
    trigger_id: triggerId,
    view,
  });
}

export async function updateView(viewId: string, view: Record<string, unknown>) {
  return slackApiCall('views.update', {
    view_id: viewId,
    view,
  });
}

// ─── User Operations ───────────────────────────────────────────────

export async function getUserInfo(userId: string) {
  return slackApiCall<{ user?: { id: string; name: string; real_name: string; profile: { email?: string } } }>(
    'users.info',
    { user: userId }
  );
}

export async function lookupUserByEmail(email: string) {
  return slackApiCall<{ user?: { id: string; name: string } }>('users.lookupByEmail', { email });
}

// ─── Channel Operations ────────────────────────────────────────────

export async function listChannels() {
  return slackApiCall<{ channels?: Array<{ id: string; name: string }> }>('conversations.list', {
    types: 'public_channel,private_channel',
    limit: 200,
  });
}

// ─── Respond to Interaction ────────────────────────────────────────

export async function respondToUrl(
  responseUrl: string,
  text: string,
  blocks?: SlackBlock[],
  replaceOriginal = false
) {
  await fetch(responseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      ...(blocks && { blocks }),
      replace_original: replaceOriginal,
      response_type: 'ephemeral',
    }),
  });
}

// ─── OAuth ─────────────────────────────────────────────────────────

export async function exchangeCodeForToken(code: string) {
  const clientId = Netlify.env.get('SLACK_CLIENT_ID');
  const clientSecret = Netlify.env.get('SLACK_CLIENT_SECRET');

  const response = await fetch(`${SLACK_API_BASE}/oauth.v2.access`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId || '',
      client_secret: clientSecret || '',
      code,
    }),
  });

  return response.json();
}

// ─── Block Kit Builders ────────────────────────────────────────────

export function headerBlock(text: string): SlackBlock {
  return {
    type: 'header',
    text: { type: 'plain_text', text, emoji: true },
  };
}

export function sectionBlock(text: string, accessory?: SlackBlock['accessory']): SlackBlock {
  return {
    type: 'section',
    text: { type: 'mrkdwn', text },
    ...(accessory && { accessory }),
  };
}

export function fieldsBlock(fields: string[]): SlackBlock {
  return {
    type: 'section',
    fields: fields.map((f) => ({ type: 'mrkdwn', text: f } as SlackTextObject)),
  };
}

export function actionsBlock(blockId: string, elements: SlackBlock['elements']): SlackBlock {
  return {
    type: 'actions',
    block_id: blockId,
    elements,
  };
}

export function buttonElement(
  actionId: string,
  text: string,
  value: string,
  style?: 'primary' | 'danger'
) {
  return {
    type: 'button' as const,
    action_id: actionId,
    text: { type: 'plain_text' as const, text, emoji: true },
    value,
    ...(style && { style }),
  };
}

export function dividerBlock(): SlackBlock {
  return { type: 'divider' };
}

export function contextBlock(texts: string[]): SlackBlock {
  return {
    type: 'context',
    elements: texts.map((t) => ({ type: 'mrkdwn', text: t })),
  };
}

export function selectMenuElement(
  actionId: string,
  placeholder: string,
  options: SlackOption[]
) {
  return {
    type: 'static_select' as const,
    action_id: actionId,
    placeholder: { type: 'plain_text' as const, text: placeholder },
    options,
  };
}

export function optionObject(text: string, value: string): SlackOption {
  return {
    text: { type: 'plain_text', text },
    value,
  };
}

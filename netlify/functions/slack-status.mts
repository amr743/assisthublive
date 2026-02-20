// Slack Connection Status & Health Check
// Returns the status of the Slack integration and validates configuration

import type { Config, Context } from '@netlify/functions';

interface ConfigStatus {
  configured: boolean;
  name: string;
  description: string;
}

export default async (req: Request, context: Context) => {
  const checks: ConfigStatus[] = [
    {
      name: 'SLACK_BOT_TOKEN',
      description: 'Bot User OAuth Token for API calls',
      configured: !!Netlify.env.get('SLACK_BOT_TOKEN'),
    },
    {
      name: 'SLACK_SIGNING_SECRET',
      description: 'Request signature verification',
      configured: !!Netlify.env.get('SLACK_SIGNING_SECRET'),
    },
    {
      name: 'SLACK_CLIENT_ID',
      description: 'OAuth app client ID',
      configured: !!Netlify.env.get('SLACK_CLIENT_ID'),
    },
    {
      name: 'SLACK_CLIENT_SECRET',
      description: 'OAuth app client secret',
      configured: !!Netlify.env.get('SLACK_CLIENT_SECRET'),
    },
    {
      name: 'SLACK_DEFAULT_CHANNEL',
      description: 'Default channel for notifications',
      configured: !!Netlify.env.get('SLACK_DEFAULT_CHANNEL'),
    },
    {
      name: 'SLACK_INTERNAL_API_KEY',
      description: 'Internal API key for notification endpoint',
      configured: !!Netlify.env.get('SLACK_INTERNAL_API_KEY'),
    },
    {
      name: 'SUPABASE_URL',
      description: 'Supabase project URL',
      configured: !!(Netlify.env.get('SUPABASE_URL') || Netlify.env.get('VITE_SUPABASE_URL')),
    },
    {
      name: 'SUPABASE_SERVICE_ROLE_KEY',
      description: 'Supabase service role key',
      configured: !!Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    },
  ];

  const optionalChecks: ConfigStatus[] = [
    {
      name: 'SLACK_REPORTS_CHANNEL',
      description: 'Channel for automated reports',
      configured: !!Netlify.env.get('SLACK_REPORTS_CHANNEL'),
    },
    {
      name: 'SLACK_ALERTS_CHANNEL',
      description: 'Channel for SLA/system alerts',
      configured: !!Netlify.env.get('SLACK_ALERTS_CHANNEL'),
    },
    {
      name: 'SLACK_COACHING_CHANNEL',
      description: 'Channel for coaching notifications',
      configured: !!Netlify.env.get('SLACK_COACHING_CHANNEL'),
    },
    {
      name: 'SLACK_TICKETS_CHANNEL',
      description: 'Channel for ticket notifications',
      configured: !!Netlify.env.get('SLACK_TICKETS_CHANNEL'),
    },
    {
      name: 'SLACK_ESCALATION_CHANNEL',
      description: 'Channel for escalated tickets',
      configured: !!Netlify.env.get('SLACK_ESCALATION_CHANNEL'),
    },
  ];

  const requiredConfigured = checks.filter((c) => c.configured).length;
  const optionalConfigured = optionalChecks.filter((c) => c.configured).length;
  const allRequiredConfigured = requiredConfigured === checks.length;

  const endpoints = [
    { path: '/api/slack/events', method: 'POST', description: 'Slack Events API handler' },
    { path: '/api/slack/commands', method: 'POST', description: 'Slash command handler' },
    { path: '/api/slack/interactions', method: 'POST', description: 'Interactive components handler' },
    { path: '/api/slack/notify', method: 'POST', description: 'Internal notification API' },
    { path: '/api/slack/oauth/install', method: 'GET', description: 'OAuth install redirect' },
    { path: '/api/slack/oauth/callback', method: 'GET', description: 'OAuth callback handler' },
    { path: '/api/slack/status', method: 'GET', description: 'Integration status (this endpoint)' },
  ];

  const scheduledJobs = [
    { name: 'slack-cron-reports', schedule: '0 18 * * *', description: 'Daily operations report at 6 PM UTC' },
    { name: 'slack-cron-reminders', schedule: '*/30 * * * *', description: 'Coaching reminders & SLA monitoring every 30 min' },
  ];

  return Response.json({
    status: allRequiredConfigured ? 'ready' : 'configuration_needed',
    integration: '51Talk AssistHub Slack Integration',
    version: '1.0.0',
    configuration: {
      required: {
        total: checks.length,
        configured: requiredConfigured,
        items: checks.map(({ name, description, configured }) => ({
          name,
          description,
          status: configured ? 'configured' : 'missing',
        })),
      },
      optional: {
        total: optionalChecks.length,
        configured: optionalConfigured,
        items: optionalChecks.map(({ name, description, configured }) => ({
          name,
          description,
          status: configured ? 'configured' : 'not_set',
        })),
      },
    },
    endpoints,
    scheduledJobs,
    features: [
      'Events API (app mentions, messages, reactions, member joins)',
      'Slash commands (/assisthub help, ticket, report, coaching, status, kb, sla)',
      'Interactive components (modals, buttons, select menus)',
      'OAuth 2.0 installation flow',
      'Internal notification API (14 notification types)',
      'Daily automated reports (DPR, quality, coaching, tickets)',
      'Coaching session reminders (every 30 minutes)',
      'SLA breach monitoring and alerts',
      'Stale ticket detection and alerts',
      'Knowledge base search from Slack',
    ],
    slackAppSetup: {
      eventSubscriptions: '/api/slack/events',
      slashCommands: '/api/slack/commands',
      interactivity: '/api/slack/interactions',
      oauthRedirect: '/api/slack/oauth/callback',
    },
  });
};

export const config: Config = {
  path: '/api/slack/status',
  method: 'GET',
};

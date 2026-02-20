// Slack OAuth 2.0 Handler
// Manages Slack app installation flow:
// - GET /api/slack/oauth/install → Redirects to Slack authorization
// - GET /api/slack/oauth/callback → Handles callback, stores tokens

import type { Config, Context } from '@netlify/functions';
import { exchangeCodeForToken } from './lib/slack-client.mts';
import { storeSlackConnection } from './lib/supabase.mts';
import type { SlackOAuthResponse } from './lib/types.mts';

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const path = url.pathname;

  if (path.endsWith('/install')) {
    return handleInstall(url);
  }

  if (path.endsWith('/callback')) {
    return await handleCallback(url);
  }

  return Response.json({ error: 'Unknown OAuth endpoint' }, { status: 404 });
};

// ─── Install: Redirect to Slack Authorization ──────────────────────

function handleInstall(url: URL) {
  const clientId = Netlify.env.get('SLACK_CLIENT_ID');
  if (!clientId) {
    return new Response('SLACK_CLIENT_ID not configured', { status: 503 });
  }

  // Build the OAuth authorization URL
  const scopes = [
    'app_mentions:read',
    'channels:history',
    'channels:read',
    'chat:write',
    'chat:write.public',
    'commands',
    'groups:history',
    'groups:read',
    'im:history',
    'im:read',
    'im:write',
    'reactions:read',
    'reactions:write',
    'users:read',
    'users:read.email',
    'team:read',
  ].join(',');

  const redirectUri = `${url.origin}/api/slack/oauth/callback`;
  const state = generateState();

  const authUrl = new URL('https://slack.com/oauth/v2/authorize');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('scope', scopes);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('state', state);

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl.toString(),
      'Set-Cookie': `slack_oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
}

// ─── Callback: Exchange Code for Token ─────────────────────────────

async function handleCallback(url: URL) {
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');

  if (error) {
    return buildHtmlResponse(
      'Installation Cancelled',
      `The Slack app installation was cancelled: ${error}`,
      false
    );
  }

  if (!code) {
    return buildHtmlResponse(
      'Installation Error',
      'No authorization code received from Slack.',
      false
    );
  }

  try {
    const tokenResponse = (await exchangeCodeForToken(code)) as SlackOAuthResponse;

    if (!tokenResponse.ok) {
      console.error('OAuth error:', tokenResponse.error);
      return buildHtmlResponse(
        'Installation Failed',
        `Slack returned an error: ${tokenResponse.error}`,
        false
      );
    }

    // Store the connection data
    const teamId = tokenResponse.team?.id || 'unknown';
    await storeSlackConnection(teamId, {
      team_name: tokenResponse.team?.name,
      bot_user_id: tokenResponse.bot_user_id,
      app_id: tokenResponse.app_id,
      scope: tokenResponse.scope,
      token_type: tokenResponse.token_type,
      // Note: In production, store the access_token in a secure vault or encrypted column
      // For this implementation, we store metadata only
      has_bot_token: !!tokenResponse.access_token,
      installed_at: new Date().toISOString(),
    });

    console.log(`Slack app installed for team: ${tokenResponse.team?.name} (${teamId})`);

    return buildHtmlResponse(
      'Installation Successful!',
      `51Talk AssistHub has been installed to <strong>${tokenResponse.team?.name || 'your workspace'}</strong>. ` +
        'You can now use slash commands and receive notifications in Slack.',
      true
    );
  } catch (err) {
    console.error('OAuth callback error:', err);
    return buildHtmlResponse(
      'Installation Error',
      'An unexpected error occurred during installation. Please try again.',
      false
    );
  }
}

// ─── Helpers ───────────────────────────────────────────────────────

function generateState(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
}

function buildHtmlResponse(title: string, message: string, success: boolean): Response {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - 51Talk AssistHub</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 20px;
    }
    .card {
      background: white;
      border-radius: 16px;
      padding: 48px;
      max-width: 480px;
      width: 100%;
      text-align: center;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    }
    .icon {
      font-size: 64px;
      margin-bottom: 24px;
    }
    h1 {
      font-size: 24px;
      margin-bottom: 16px;
      color: #1a1a2e;
    }
    p {
      color: #666;
      line-height: 1.6;
      margin-bottom: 24px;
    }
    .btn {
      display: inline-block;
      padding: 12px 32px;
      border-radius: 8px;
      text-decoration: none;
      font-weight: 600;
      color: white;
      background: ${success ? '#22c55e' : '#ef4444'};
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${success ? '&#10004;' : '&#10006;'}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    <a href="/" class="btn">Return to AssistHub</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export const config: Config = {
  path: ['/api/slack/oauth/install', '/api/slack/oauth/callback'],
  method: 'GET',
};

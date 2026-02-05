import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1';

async function getAccessToken(userId: string): Promise<string | null> {
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data, error } = await adminClient
    .from('user_google_tokens')
    .select('access_token, expires_at')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    console.error('No Google tokens found for user:', userId);
    return null;
  }

  if (new Date(data.expires_at) < new Date()) {
    console.log('Token expired, needs refresh');
    return null;
  }

  return data.access_token;
}

async function logActivity(userId: string, actionType: string, details: Record<string, unknown>) {
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  await adminClient.from('google_activity_log').insert({
    user_id: userId,
    action_type: actionType,
    target_details: details
  });
}

async function gmailApiRequest(
  accessToken: string,
  endpoint: string,
  method: string = 'GET',
  body?: unknown
): Promise<Response> {
  const options: RequestInit = {
    method,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    }
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  return fetch(`${GMAIL_API_BASE}${endpoint}`, options);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabase = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY') ?? '');
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const accessToken = await getAccessToken(user.id);
    if (!accessToken) {
      return new Response(JSON.stringify({ error: 'Google account not connected or token expired' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const url = new URL(req.url);
    const action = url.searchParams.get('action');

    // List messages (inbox)
    if (action === 'list-messages') {
      const maxResults = url.searchParams.get('maxResults') || '20';
      const labelIds = url.searchParams.get('labelIds') || 'INBOX';
      const pageToken = url.searchParams.get('pageToken') || '';

      let endpoint = `/users/me/messages?maxResults=${maxResults}&labelIds=${labelIds}`;
      if (pageToken) {
        endpoint += `&pageToken=${pageToken}`;
      }

      const response = await gmailApiRequest(accessToken, endpoint);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list messages:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch messages', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get single message
    if (action === 'get-message') {
      const messageId = url.searchParams.get('messageId');
      if (!messageId) {
        return new Response(JSON.stringify({ error: 'Message ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await gmailApiRequest(accessToken, `/users/me/messages/${messageId}?format=full`);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to get message:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Send email
    if (action === 'send-message') {
      const { to, subject, body: emailBody } = await req.json();
      if (!to || !subject || !emailBody) {
        return new Response(JSON.stringify({ error: 'To, subject, and body required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Create RFC 2822 formatted email
      const email = [
        `To: ${to}`,
        `Subject: ${subject}`,
        'Content-Type: text/html; charset=utf-8',
        '',
        emailBody
      ].join('\r\n');

      // Base64url encode the email
      const encodedEmail = btoa(email)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const response = await gmailApiRequest(
        accessToken,
        '/users/me/messages/send',
        'POST',
        { raw: encodedEmail }
      );
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to send message:', data);
        return new Response(JSON.stringify({ error: 'Failed to send message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'email_sent', { to, subject });

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Modify message (mark as read/unread, archive, etc.)
    if (action === 'modify-message') {
      const { messageId, addLabelIds, removeLabelIds } = await req.json();
      if (!messageId) {
        return new Response(JSON.stringify({ error: 'Message ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await gmailApiRequest(
        accessToken,
        `/users/me/messages/${messageId}/modify`,
        'POST',
        { addLabelIds: addLabelIds || [], removeLabelIds: removeLabelIds || [] }
      );
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to modify message:', data);
        return new Response(JSON.stringify({ error: 'Failed to modify message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'email_modified', { messageId, addLabelIds, removeLabelIds });

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Delete message (trash)
    if (action === 'trash-message') {
      const { messageId } = await req.json();
      if (!messageId) {
        return new Response(JSON.stringify({ error: 'Message ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await gmailApiRequest(
        accessToken,
        `/users/me/messages/${messageId}/trash`,
        'POST'
      );
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to trash message:', data);
        return new Response(JSON.stringify({ error: 'Failed to trash message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'email_trashed', { messageId });

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get labels
    if (action === 'list-labels') {
      const response = await gmailApiRequest(accessToken, '/users/me/labels');
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list labels:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch labels', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Gmail proxy error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

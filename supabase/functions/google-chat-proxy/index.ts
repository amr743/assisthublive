import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CHAT_API_BASE = 'https://chat.googleapis.com/v1';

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

async function chatApiRequest(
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

  return fetch(`${CHAT_API_BASE}${endpoint}`, options);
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

    // List spaces (chat rooms)
    if (action === 'list-spaces') {
      const response = await chatApiRequest(accessToken, '/spaces?filter=spaceType = "SPACE" OR spaceType = "DIRECT_MESSAGE"');
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list spaces:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch spaces', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get messages from a space
    if (action === 'get-messages') {
      const spaceName = url.searchParams.get('spaceName');
      if (!spaceName) {
        return new Response(JSON.stringify({ error: 'Space name required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const pageSize = url.searchParams.get('pageSize') || '25';
      const response = await chatApiRequest(accessToken, `/${spaceName}/messages?pageSize=${pageSize}`);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to get messages:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch messages', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Send message to a space
    if (action === 'send-message') {
      const { spaceName, text } = await req.json();
      if (!spaceName || !text) {
        return new Response(JSON.stringify({ error: 'Space name and text required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await chatApiRequest(
        accessToken,
        `/${spaceName}/messages`,
        'POST',
        { text }
      );
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to send message:', data);
        return new Response(JSON.stringify({ error: 'Failed to send message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'chat_message_sent', { spaceName, textLength: text.length });

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get space details
    if (action === 'get-space') {
      const spaceName = url.searchParams.get('spaceName');
      if (!spaceName) {
        return new Response(JSON.stringify({ error: 'Space name required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await chatApiRequest(accessToken, `/${spaceName}`);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to get space:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch space', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // List members of a space
    if (action === 'list-members') {
      const spaceName = url.searchParams.get('spaceName');
      if (!spaceName) {
        return new Response(JSON.stringify({ error: 'Space name required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await chatApiRequest(accessToken, `/${spaceName}/members`);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list members:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch members', details: data }), {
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
    console.error('Google Chat proxy error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

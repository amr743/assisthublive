import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('ghhhh') ?? '';
const GRAPH_API_BASE = 'https://graph.microsoft.com/v1.0';

async function getAccessToken(userId: string): Promise<string | null> {
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data, error } = await adminClient
    .from('user_microsoft_tokens')
    .select('access_token, expires_at, refresh_token')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    console.error('No Microsoft tokens found for user:', userId);
    return null;
  }

  // Check if token is expired
  if (new Date(data.expires_at) < new Date()) {
    console.log('Token expired, needs refresh');
    // Token refresh should be handled by ms-auth function
    return null;
  }

  return data.access_token;
}

async function logActivity(userId: string, actionType: string, details: Record<string, unknown>) {
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  await adminClient.from('microsoft_activity_log').insert({
    user_id: userId,
    action_type: actionType,
    target_details: details
  });
}

async function graphApiRequest(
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

  return fetch(`${GRAPH_API_BASE}${endpoint}`, options);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Authenticate user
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
      return new Response(JSON.stringify({ error: 'Microsoft account not connected or token expired' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const url = new URL(req.url);
    const action = url.searchParams.get('action');

    // List user's chats
    if (action === 'list-chats') {
      const response = await graphApiRequest(accessToken, '/me/chats?$expand=members&$top=50');
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list chats:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch chats', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get messages from a chat
    if (action === 'get-messages') {
      const chatId = url.searchParams.get('chatId');
      if (!chatId) {
        return new Response(JSON.stringify({ error: 'Chat ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(accessToken, `/me/chats/${chatId}/messages?$top=50&$orderby=createdDateTime desc`);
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

    // Send message to a chat
    if (action === 'send-message') {
      const { chatId, content } = await req.json();
      if (!chatId || !content) {
        return new Response(JSON.stringify({ error: 'Chat ID and content required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(
        accessToken,
        `/me/chats/${chatId}/messages`,
        'POST',
        { body: { content } }
      );
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to send message:', data);
        return new Response(JSON.stringify({ error: 'Failed to send message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'teams_message_sent', { chatId, contentLength: content.length });

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // List joined teams
    if (action === 'list-teams') {
      const response = await graphApiRequest(accessToken, '/me/joinedTeams');
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list teams:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch teams', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // List team channels
    if (action === 'list-channels') {
      const teamId = url.searchParams.get('teamId');
      if (!teamId) {
        return new Response(JSON.stringify({ error: 'Team ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(accessToken, `/teams/${teamId}/channels`);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list channels:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch channels', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Post to channel
    if (action === 'post-to-channel') {
      const { teamId, channelId, content } = await req.json();
      if (!teamId || !channelId || !content) {
        return new Response(JSON.stringify({ error: 'Team ID, Channel ID, and content required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(
        accessToken,
        `/teams/${teamId}/channels/${channelId}/messages`,
        'POST',
        { body: { content } }
      );
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to post to channel:', data);
        return new Response(JSON.stringify({ error: 'Failed to post to channel', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'teams_channel_message_sent', { teamId, channelId, contentLength: content.length });

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Teams proxy error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

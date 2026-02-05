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
    .select('access_token, expires_at')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    return null;
  }

  if (new Date(data.expires_at) < new Date()) {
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

    // List inbox messages
    if (action === 'list-messages') {
      const folder = url.searchParams.get('folder') || 'inbox';
      const top = url.searchParams.get('top') || '25';
      const skip = url.searchParams.get('skip') || '0';

      const response = await graphApiRequest(
        accessToken,
        `/me/mailFolders/${folder}/messages?$top=${top}&$skip=${skip}&$orderby=receivedDateTime desc&$select=id,subject,from,receivedDateTime,isRead,bodyPreview,hasAttachments`
      );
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

      const response = await graphApiRequest(accessToken, `/me/messages/${messageId}`);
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
    if (action === 'send-email') {
      const { to, cc, subject, body, bodyType } = await req.json();
      
      if (!to || !subject || !body) {
        return new Response(JSON.stringify({ error: 'To, subject, and body required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const toRecipients = Array.isArray(to) ? to : [to];
      const ccRecipients = cc ? (Array.isArray(cc) ? cc : [cc]) : [];

      const emailPayload = {
        message: {
          subject,
          body: {
            contentType: bodyType || 'HTML',
            content: body
          },
          toRecipients: toRecipients.map((email: string) => ({
            emailAddress: { address: email }
          })),
          ccRecipients: ccRecipients.map((email: string) => ({
            emailAddress: { address: email }
          }))
        },
        saveToSentItems: true
      };

      const response = await graphApiRequest(accessToken, '/me/sendMail', 'POST', emailPayload);

      if (!response.ok && response.status !== 202) {
        const data = await response.json();
        console.error('Failed to send email:', data);
        return new Response(JSON.stringify({ error: 'Failed to send email', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'email_sent', { 
        toCount: toRecipients.length, 
        ccCount: ccRecipients.length,
        subject: subject.substring(0, 50)
      });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Mark as read/unread
    if (action === 'mark-read') {
      const { messageId, isRead } = await req.json();
      if (!messageId) {
        return new Response(JSON.stringify({ error: 'Message ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(
        accessToken,
        `/me/messages/${messageId}`,
        'PATCH',
        { isRead: isRead !== false }
      );

      if (!response.ok) {
        const data = await response.json();
        console.error('Failed to update message:', data);
        return new Response(JSON.stringify({ error: 'Failed to update message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Delete message
    if (action === 'delete-message') {
      const { messageId } = await req.json();
      if (!messageId) {
        return new Response(JSON.stringify({ error: 'Message ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(accessToken, `/me/messages/${messageId}`, 'DELETE');

      if (!response.ok && response.status !== 204) {
        const data = await response.json();
        console.error('Failed to delete message:', data);
        return new Response(JSON.stringify({ error: 'Failed to delete message', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'email_deleted', { messageId });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get mail folders
    if (action === 'list-folders') {
      const response = await graphApiRequest(accessToken, '/me/mailFolders?$top=50');
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list folders:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch folders', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get unread count
    if (action === 'unread-count') {
      const response = await graphApiRequest(accessToken, '/me/mailFolders/inbox?$select=unreadItemCount');
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to get unread count:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch unread count', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify({ unreadCount: data.unreadItemCount }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Outlook proxy error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

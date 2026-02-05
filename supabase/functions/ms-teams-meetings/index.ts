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

    // List meetings (calendar events with Teams link)
    if (action === 'list-meetings') {
      const startDate = url.searchParams.get('startDate') || new Date().toISOString();
      const endDate = url.searchParams.get('endDate') || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const response = await graphApiRequest(
        accessToken,
        `/me/calendar/calendarView?startDateTime=${startDate}&endDateTime=${endDate}&$filter=isOnlineMeeting eq true&$orderby=start/dateTime&$top=50`
      );
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to list meetings:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch meetings', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Create Teams meeting
    if (action === 'create-meeting') {
      const { subject, startDateTime, endDateTime, attendees } = await req.json();
      
      if (!subject || !startDateTime || !endDateTime) {
        return new Response(JSON.stringify({ error: 'Subject, start time, and end time required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const meetingPayload = {
        subject,
        start: {
          dateTime: startDateTime,
          timeZone: 'UTC'
        },
        end: {
          dateTime: endDateTime,
          timeZone: 'UTC'
        },
        isOnlineMeeting: true,
        onlineMeetingProvider: 'teamsForBusiness',
        attendees: attendees?.map((email: string) => ({
          emailAddress: { address: email },
          type: 'required'
        })) || []
      };

      const response = await graphApiRequest(accessToken, '/me/calendar/events', 'POST', meetingPayload);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to create meeting:', data);
        return new Response(JSON.stringify({ error: 'Failed to create meeting', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'teams_meeting_created', { 
        subject, 
        startDateTime, 
        attendeeCount: attendees?.length || 0,
        meetingId: data.id
      });

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Cancel/Delete meeting
    if (action === 'delete-meeting') {
      const { eventId } = await req.json();
      if (!eventId) {
        return new Response(JSON.stringify({ error: 'Event ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(accessToken, `/me/calendar/events/${eventId}`, 'DELETE');

      if (!response.ok && response.status !== 204) {
        const data = await response.json();
        console.error('Failed to delete meeting:', data);
        return new Response(JSON.stringify({ error: 'Failed to delete meeting', details: data }), {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      await logActivity(user.id, 'teams_meeting_deleted', { eventId });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get meeting details
    if (action === 'get-meeting') {
      const eventId = url.searchParams.get('eventId');
      if (!eventId) {
        return new Response(JSON.stringify({ error: 'Event ID required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const response = await graphApiRequest(accessToken, `/me/calendar/events/${eventId}`);
      const data = await response.json();

      if (!response.ok) {
        console.error('Failed to get meeting:', data);
        return new Response(JSON.stringify({ error: 'Failed to fetch meeting', details: data }), {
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
    console.error('Teams meetings error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

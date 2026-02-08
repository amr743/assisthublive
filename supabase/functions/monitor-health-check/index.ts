import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

interface CheckResult {
  ok: boolean;
  ms: number;
  error?: string;
}

async function timedCheck(fn: () => Promise<void>): Promise<CheckResult> {
  const start = performance.now();
  try {
    await fn();
    return { ok: true, ms: Math.round(performance.now() - start) };
  } catch (err) {
    return {
      ok: false,
      ms: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    // 1. Auth check
    const authResult = await timedCheck(async () => {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader) throw new Error('No auth header');
      const client = createClient(supabaseUrl, supabaseAnonKey);
      const token = authHeader.replace('Bearer ', '');
      const { error } = await client.auth.getUser(token);
      if (error) throw error;
    });

    // 2. Database read check
    const dbResult = await timedCheck(async () => {
      const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
      });
      const { error } = await adminClient
        .from('quality_attributes')
        .select('id')
        .limit(1);
      if (error) throw error;
    });

    // 3. Storage check
    const storageResult = await timedCheck(async () => {
      const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
      });
      const { error } = await adminClient.storage
        .from('audit-uploads')
        .list('', { limit: 1 });
      if (error) throw error;
    });

    // 4. AI gateway check
    const aiResult = await timedCheck(async () => {
      const apiKey = Deno.env.get('LOVABLE_API_KEY');
      if (!apiKey) throw new Error('LOVABLE_API_KEY not configured');

      const response = await fetch(LOVABLE_GATEWAY, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-3-flash-preview',
          messages: [{ role: 'user', content: 'Reply with OK' }],
          max_tokens: 5,
        }),
      });

      if (!response.ok) {
        throw new Error(`AI gateway returned ${response.status}`);
      }
    });

    console.log('Health check results:', {
      auth: authResult.ok,
      database: dbResult.ok,
      storage: storageResult.ok,
      ai: aiResult.ok,
    });

    return new Response(JSON.stringify({
      auth: authResult,
      database: dbResult,
      storage: storageResult,
      ai: aiResult,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Health check error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

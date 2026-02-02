import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query } = await req.json();

    if (!query) {
      return new Response(
        JSON.stringify({ success: false, message: 'Query is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Construct search prompt for educational content
    const systemPrompt = `You are a helpful research assistant specializing in English language learning, 51Talk platform, Cambridge courses, and CEFR (Common European Framework of Reference for Languages) levels.

When answering queries:
1. Provide accurate, educational information
2. Reference CEFR levels (A1, A2, B1, B2, C1, C2) when relevant
3. Include practical tips for language learners
4. Reference Cambridge assessment frameworks when applicable
5. Be helpful and supportive for language learning journeys

Keep responses concise but comprehensive.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Research and provide information about: ${query}` }
        ],
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      throw new Error('Failed to get AI response');
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content || 'No results found';

    return new Response(
      JSON.stringify({
        success: true,
        result: content,
        sources: [
          { title: '51Talk Learning Platform', url: 'https://www.51talk.com' },
          { title: 'Cambridge Assessment', url: 'https://www.cambridgeenglish.org' },
          { title: 'CEFR Framework', url: 'https://www.coe.int/en/web/common-european-framework-reference-languages' }
        ]
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Web rater search error:', error);
    const message = error instanceof Error ? error.message : 'Search failed';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

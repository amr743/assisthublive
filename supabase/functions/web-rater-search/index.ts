import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validators, sanitizeForAI, validationErrorResponse } from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Educational domains to search
const EDUCATIONAL_DOMAINS = [
  '51talk.com',
  'cambridgeenglish.org',
  'coe.int',
  'englishclub.com',
  'britishcouncil.org',
];

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";

async function callAIWithFallback(messages: any[], options: { temperature?: number; max_tokens?: number } = {}) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const OPENAI_API_KEY = Deno.env.get("assisthub");

  if (LOVABLE_API_KEY) {
    try {
      const response = await fetch(LOVABLE_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages,
          stream: false,
        }),
      });

      if (response.ok) {
        return { data: await response.json(), usedFallback: false };
      }

      if (response.status !== 429 && response.status !== 402) {
        const errorText = await response.text();
        throw new Error(`Lovable AI error: ${response.status} - ${errorText}`);
      }

      console.log(`Lovable AI rate limited (${response.status}), trying OpenAI fallback...`);
    } catch (error) {
      if (!OPENAI_API_KEY) throw error;
      console.error("Lovable AI error, trying fallback:", error);
    }
  }

  if (!OPENAI_API_KEY) {
    throw new Error("AI service unavailable - no API keys configured");
  }

  console.log("Using OpenAI fallback with assisthub key");
  
  const response = await fetch(OPENAI_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI error: ${response.status} - ${errorText}`);
  }

  return { data: await response.json(), usedFallback: true };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const { query } = await req.json();

    // INPUT VALIDATION
    if (!query || typeof query !== 'string') {
      return validationErrorResponse(['Query is required and must be a string']);
    }

    if (!validators.text(query, 1, 500)) {
      return validationErrorResponse(['Query must be 1-500 characters']);
    }

    // Sanitize query
    const sanitizedQuery = sanitizeForAI(query);

    console.log('Web rater search for user:', auth.user?.id, 'query:', sanitizedQuery);

    const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');

    let scrapedContent = '';
    let realSources: { title: string; url: string; excerpt?: string }[] = [];

    // If Firecrawl is configured, use real web search
    if (FIRECRAWL_API_KEY) {
      console.log('Using Firecrawl for real web search:', sanitizedQuery);

      // Build search query with domain filters
      const domainFilter = EDUCATIONAL_DOMAINS.map(d => `site:${d}`).join(' OR ');
      const searchQuery = `${sanitizedQuery} (${domainFilter})`;

      try {
        const searchResponse = await fetch('https://api.firecrawl.dev/v1/search', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query: searchQuery,
            limit: 5,
            scrapeOptions: {
              formats: ['markdown'],
            },
          }),
        });

        if (searchResponse.ok) {
          const searchData = await searchResponse.json();
          console.log('Firecrawl results:', searchData.data?.length || 0);

          if (searchData.data && searchData.data.length > 0) {
            realSources = searchData.data.map((item: any) => ({
              title: item.title || 'Educational Resource',
              url: item.url,
              excerpt: item.description || item.markdown?.slice(0, 200) || '',
            }));

            scrapedContent = searchData.data
              .map((item: any) => {
                const content = item.markdown || item.description || '';
                return `Source: ${item.url}\n${content.slice(0, 1500)}`;
              })
              .join('\n\n---\n\n');
          }
        } else {
          console.warn('Firecrawl search failed, falling back to AI-only');
        }
      } catch (firecrawlError) {
        console.warn('Firecrawl error, falling back to AI-only:', firecrawlError);
      }
    }

    // AI synthesis prompt
    const systemPrompt = `You are a helpful research assistant specializing in English language learning, 51Talk platform, Cambridge courses, and CEFR (Common European Framework of Reference for Languages) levels.

${scrapedContent ? `You have access to the following scraped content from educational websites. Use this information to provide accurate, well-sourced answers:

${scrapedContent}

Based on this scraped content, provide a comprehensive answer. Reference specific information from the sources when possible.` : `Provide accurate, educational information about English learning topics.`}

When answering queries:
1. Provide accurate, educational information
2. Reference CEFR levels (A1, A2, B1, B2, C1, C2) when relevant
3. Include practical tips for language learners
4. Reference Cambridge assessment frameworks when applicable
5. Be helpful and supportive for language learning journeys

Keep responses concise but comprehensive.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Research and provide information about: ${sanitizedQuery}` }
    ];

    const { data: aiResponse, usedFallback } = await callAIWithFallback(messages);

    if (usedFallback) {
      console.log("Response served via OpenAI fallback");
    }

    const content = aiResponse.choices?.[0]?.message?.content || 'No results found';

    // Use real sources if available, otherwise use default educational sources
    const sources = realSources.length > 0 ? realSources : [
      { title: '51Talk Learning Platform', url: 'https://www.51talk.com' },
      { title: 'Cambridge Assessment', url: 'https://www.cambridgeenglish.org' },
      { title: 'CEFR Framework', url: 'https://www.coe.int/en/web/common-european-framework-reference-languages' }
    ];

    return new Response(
      JSON.stringify({
        success: true,
        result: content,
        sources,
        usedRealSearch: realSources.length > 0,
        usedFallback,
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
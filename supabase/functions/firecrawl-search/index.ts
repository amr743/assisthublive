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

    const { query, options } = await req.json();

    // INPUT VALIDATION
    if (!query || typeof query !== 'string') {
      return validationErrorResponse(['Query is required and must be a string']);
    }

    if (!validators.text(query, 1, 500)) {
      return validationErrorResponse(['Query must be 1-500 characters']);
    }

    // Sanitize query
    const sanitizedQuery = sanitizeForAI(query);

    const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');
    if (!FIRECRAWL_API_KEY) {
      console.error('FIRECRAWL_API_KEY not configured');
      return new Response(
        JSON.stringify({ success: false, error: 'Firecrawl connector not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Searching with Firecrawl for user:', auth.user?.id, 'query:', sanitizedQuery);

    // Build search query with domain filters
    const domains = options?.domains || EDUCATIONAL_DOMAINS;
    const domainFilter = domains.map((d: string) => `site:${d}`).join(' OR ');
    const searchQuery = `${sanitizedQuery} (${domainFilter})`;

    // Call Firecrawl search API
    const searchResponse = await fetch('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: searchQuery,
        limit: Math.min(options?.limit || 5, 10), // Cap at 10 results
        scrapeOptions: {
          formats: ['markdown'],
        },
      }),
    });

    const searchData = await searchResponse.json();

    if (!searchResponse.ok) {
      console.error('Firecrawl search error:', searchData);
      return new Response(
        JSON.stringify({ success: false, error: searchData.error || 'Search failed' }),
        { status: searchResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Search successful, results:', searchData.data?.length || 0);

    // Format results
    const results = searchData.data?.map((item: any) => ({
      url: item.url,
      title: item.title || 'Untitled',
      description: item.description || '',
      markdown: item.markdown || '',
    })) || [];

    return new Response(
      JSON.stringify({
        success: true,
        results,
        query: sanitizedQuery,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Firecrawl search error:', error);
    const message = error instanceof Error ? error.message : 'Search failed';
    return new Response(
      JSON.stringify({ success: false, error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse, getUserRole } from "../_shared/auth.ts";
import { validators, validationErrorResponse } from "../_shared/validation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const OPENAI_EMBEDDINGS_API = "https://api.openai.com/v1/embeddings";

// Roles that can see management-only content
const MANAGEMENT_VISIBILITY_ROLES = [
  "admin", "business_line_manager", "operation_manager",
  "team_leader", "quality", "lnd_management"
];

// Roles that can see admin-only content
const ADMIN_VISIBILITY_ROLES = ["admin"];

async function generateQueryEmbedding(text: string): Promise<number[] | null> {
  const OPENAI_API_KEY = Deno.env.get("assisthub");
  if (!OPENAI_API_KEY) return null;

  try {
    const response = await fetch(OPENAI_EMBEDDINGS_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "text-embedding-3-small",
        input: text.substring(0, 2000),
        dimensions: 768,
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    return data.data?.[0]?.embedding || null;
  } catch {
    return null;
  }
}

function getVisibilityFilter(role: string): string {
  if (ADMIN_VISIBILITY_ROLES.includes(role)) return "admin";
  if (MANAGEMENT_VISIBILITY_ROLES.includes(role)) return "management";
  return "all";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Auth
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const body = await req.json();
    const { query, category_slug, limit = 10 } = body;

    // Validate
    if (!validators.text(query, 1, 500)) {
      return validationErrorResponse(["Query must be 1-500 characters"]);
    }

    const userId = auth.user!.id;
    const role = await getUserRole(auth.supabaseClient, userId);
    const visibility = getVisibilityFilter(role || "agent");

    console.log(`KB search: "${query}" by user ${userId} (role: ${role}, visibility: ${visibility})`);

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Run keyword search + vector search in parallel
    const keywordSearchPromise = performKeywordSearch(
      adminClient, query, visibility, category_slug, limit
    );
    const vectorSearchPromise = performVectorSearch(
      adminClient, query, visibility, category_slug, limit
    );

    const [keywordResults, vectorResults] = await Promise.all([
      keywordSearchPromise,
      vectorSearchPromise,
    ]);

    // Blend and deduplicate results
    const blendedResults = blendResults(keywordResults, vectorResults, limit);

    // Log search query for analytics
    await Promise.resolve(adminClient.from("kb_search_queries").insert({
      user_id: userId,
      query_text: query.substring(0, 500),
      results_count: blendedResults.length,
    })).then(() => {}).catch((err: unknown) => console.error("Failed to log search:", err));

    // Log usage event
    await Promise.resolve(adminClient.from("kb_usage_events").insert({
      user_id: userId,
      event_type: "search",
      query_text: query.substring(0, 500),
      results_count: blendedResults.length,
      had_results: blendedResults.length > 0,
    })).then(() => {}).catch((err: unknown) => console.error("Failed to log usage:", err));

    return new Response(
      JSON.stringify({
        results: blendedResults,
        total: blendedResults.length,
        query,
        search_type: vectorResults.length > 0 ? "hybrid" : "keyword",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("kb-smart-search error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

interface SearchResult {
  id: string;
  title: string;
  summary: string | null;
  content: string;
  article_number: string | null;
  category: string;
  tags: any;
  score: number;
  source: "keyword" | "vector";
}

async function performKeywordSearch(
  client: any,
  query: string,
  visibility: string,
  categorySlug: string | null,
  limit: number
): Promise<SearchResult[]> {
  try {
    let q = client
      .from("knowledge_articles")
      .select("id, title, summary, content, article_number, category, tags, topic_id")
      .eq("is_published", true)
      .limit(limit);

    // Visibility filter
    if (visibility === "all") {
      q = q.eq("visibility", "all");
    } else if (visibility === "management") {
      q = q.in("visibility", ["all", "management"]);
    }
    // Admin sees everything, no filter needed

    // Category filter via topic
    if (categorySlug) {
      // Get topic IDs for this category
      const { data: topics } = await client
        .from("kb_topics")
        .select("id, category_id")
        .eq("is_active", true);
      
      const { data: categories } = await client
        .from("kb_categories")
        .select("id")
        .eq("slug", categorySlug)
        .single();

      if (categories && topics) {
        const topicIds = topics
          .filter((t: any) => t.category_id === categories.id)
          .map((t: any) => t.id);
        if (topicIds.length > 0) {
          q = q.in("topic_id", topicIds);
        }
      }
    }

    // Use ilike for keyword matching (simple but effective)
    const searchTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
    
    if (searchTerms.length > 0) {
      // Search in title and content using OR conditions
      const orConditions = searchTerms.map(term => 
        `title.ilike.%${term}%,content.ilike.%${term}%,summary.ilike.%${term}%`
      ).join(",");
      q = q.or(orConditions);
    }

    const { data, error } = await q;

    if (error) {
      console.error("Keyword search error:", error);
      return [];
    }

    // Score by term match count
    return (data || []).map((article: any) => {
      const fullText = `${article.title} ${article.summary || ""} ${article.content}`.toLowerCase();
      const matchCount = searchTerms.filter(t => fullText.includes(t)).length;
      const titleBoost = searchTerms.some(t => article.title.toLowerCase().includes(t)) ? 0.2 : 0;
      
      return {
        id: article.id,
        title: article.title,
        summary: article.summary,
        content: article.content.substring(0, 500),
        article_number: article.article_number,
        category: article.category,
        tags: article.tags,
        score: (matchCount / Math.max(searchTerms.length, 1)) * 0.8 + titleBoost,
        source: "keyword" as const,
      };
    }).sort((a: SearchResult, b: SearchResult) => b.score - a.score);
  } catch (error) {
    console.error("Keyword search exception:", error);
    return [];
  }
}

async function performVectorSearch(
  client: any,
  query: string,
  visibility: string,
  categorySlug: string | null,
  limit: number
): Promise<SearchResult[]> {
  try {
    const embedding = await generateQueryEmbedding(query);
    if (!embedding) {
      console.log("No embedding generated, skipping vector search");
      return [];
    }

    const { data, error } = await client.rpc("kb_semantic_search", {
      query_embedding: JSON.stringify(embedding),
      match_threshold: 0.5,
      match_count: limit,
      filter_category_slug: categorySlug,
      filter_visibility: visibility,
    });

    if (error) {
      console.error("Vector search RPC error:", error);
      return [];
    }

    return (data || []).map((r: any) => ({
      id: r.id,
      title: r.title,
      summary: r.summary,
      content: (r.content || "").substring(0, 500),
      article_number: r.article_number,
      category: r.category,
      tags: null,
      score: r.similarity || 0,
      source: "vector" as const,
    }));
  } catch (error) {
    console.error("Vector search exception:", error);
    return [];
  }
}

function blendResults(
  keywordResults: SearchResult[],
  vectorResults: SearchResult[],
  limit: number
): SearchResult[] {
  const seen = new Set<string>();
  const blended: (SearchResult & { blended_score: number })[] = [];

  // Add vector results with boosted score
  for (const r of vectorResults) {
    if (!seen.has(r.id)) {
      seen.add(r.id);
      blended.push({ ...r, blended_score: r.score * 0.7 });
    }
  }

  // Add keyword results, boost if also in vector results
  for (const r of keywordResults) {
    if (seen.has(r.id)) {
      const existing = blended.find(b => b.id === r.id);
      if (existing) {
        existing.blended_score += r.score * 0.3; // Boost for appearing in both
      }
    } else {
      seen.add(r.id);
      blended.push({ ...r, blended_score: r.score * 0.5 });
    }
  }

  return blended
    .sort((a, b) => b.blended_score - a.blended_score)
    .slice(0, limit)
    .map(({ blended_score, ...rest }) => ({ ...rest, score: blended_score }));
}

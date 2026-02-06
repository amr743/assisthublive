import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse, getUserRole } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/embeddings";

/**
 * Generate a 768-dimension embedding using Lovable AI (Gemini)
 * Approach: Ask the model to return a JSON array of 768 floats as an embedding proxy.
 * Fallback: Use OpenAI text-embedding-3-small with dimensions=768.
 */
async function generateEmbedding(text: string): Promise<number[]> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const OPENAI_API_KEY = Deno.env.get("assisthub");

  // Try OpenAI embeddings first (more reliable for embeddings)
  if (OPENAI_API_KEY) {
    try {
      const response = await fetch(OPENAI_API, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: text.substring(0, 8000),
          dimensions: 768,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const embedding = data.data?.[0]?.embedding;
        if (embedding && Array.isArray(embedding) && embedding.length === 768) {
          return embedding;
        }
      } else {
        console.error("OpenAI embeddings error:", response.status, await response.text());
      }
    } catch (error) {
      console.error("OpenAI embeddings exception:", error);
    }
  }

  // Fallback: use Lovable AI to generate a pseudo-embedding
  if (LOVABLE_API_KEY) {
    try {
      const response = await fetch(LOVABLE_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-lite",
          messages: [
            {
              role: "system",
              content: `You are a text embedding generator. Given a text, output a JSON array of exactly 768 floating-point numbers between -1 and 1 that represent the semantic meaning of the text. The numbers should capture the key concepts, topics, and sentiment of the text. Output ONLY the JSON array, nothing else.`,
            },
            {
              role: "user",
              content: text.substring(0, 4000),
            },
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          const embedding = parsed.embedding || parsed;
          if (Array.isArray(embedding) && embedding.length === 768) {
            return embedding;
          }
        }
      }
    } catch (error) {
      console.error("Lovable AI embedding fallback error:", error);
    }
  }

  throw new Error("Failed to generate embedding - no AI service available");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Auth check
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    // Only admin/trainer can generate embeddings
    const role = await getUserRole(auth.supabaseClient, auth.user!.id);
    if (!role || !["admin", "trainer"].includes(role)) {
      return authErrorResponse("Insufficient permissions", 403);
    }

    const { article_id, batch } = await req.json();

    // Get admin client for DB operations
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    let articleIds: string[] = [];
    
    if (batch) {
      // Generate embeddings for all articles without embeddings
      const { data: articles, error } = await adminClient
        .from("knowledge_articles")
        .select("id")
        .is("embedding", null)
        .eq("is_published", true)
        .limit(50);

      if (error) throw error;
      articleIds = (articles || []).map((a: any) => a.id);
    } else if (article_id) {
      articleIds = [article_id];
    } else {
      return new Response(
        JSON.stringify({ error: "Provide article_id or batch=true" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Generating embeddings for ${articleIds.length} articles`);

    const results: Array<{ id: string; success: boolean; error?: string }> = [];

    for (const id of articleIds) {
      try {
        // Fetch article content
        const { data: article, error: fetchError } = await adminClient
          .from("knowledge_articles")
          .select("title, content, summary, category, tags")
          .eq("id", id)
          .single();

        if (fetchError || !article) {
          results.push({ id, success: false, error: "Article not found" });
          continue;
        }

        // Compose text for embedding
        const embeddingText = [
          `Title: ${article.title}`,
          article.summary ? `Summary: ${article.summary}` : "",
          `Category: ${article.category}`,
          article.tags ? `Tags: ${JSON.stringify(article.tags)}` : "",
          `Content: ${article.content}`,
        ]
          .filter(Boolean)
          .join("\n");

        // Generate embedding
        const embedding = await generateEmbedding(embeddingText);

        // Store embedding
        const { error: updateError } = await adminClient
          .from("knowledge_articles")
          .update({ embedding: JSON.stringify(embedding) })
          .eq("id", id);

        if (updateError) {
          results.push({ id, success: false, error: updateError.message });
        } else {
          results.push({ id, success: true });
        }
      } catch (err) {
        results.push({
          id,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    console.log(`Embedding generation complete: ${successCount}/${articleIds.length} successful`);

    return new Response(
      JSON.stringify({
        total: articleIds.length,
        successful: successCount,
        failed: articleIds.length - successCount,
        results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("kb-generate-embeddings error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

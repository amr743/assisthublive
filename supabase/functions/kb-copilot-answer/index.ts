import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validators, sanitizeForAI, validationErrorResponse } from "../_shared/validation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";
const OPENAI_EMBEDDINGS_API = "https://api.openai.com/v1/embeddings";

const COPILOT_SYSTEM_PROMPT = `You are the 51Talk Knowledge Base Copilot — an AI assistant that answers agent questions using ONLY the provided Knowledge Base articles.

RULES:
1. ALWAYS cite the KB article number(s) used in your answer using [KB-xxx] format
2. If multiple articles are relevant, synthesize information from all of them
3. If no KB articles are relevant, say "I don't have a specific KB article for this. Consider creating a ticket or escalating."
4. Provide actionable guidance: scripts, workflows, or escalation steps
5. Keep answers concise but thorough
6. When a workflow/SOP is referenced, list the steps clearly
7. When a script is available, provide it formatted for easy copy-paste
8. Suggest related articles that might also help

RESPONSE FORMAT (JSON):
{
  "answer": "Your comprehensive answer with [KB-xxx] citations inline",
  "cited_articles": [
    {"article_number": "KB-001", "title": "Article Title", "relevance": "Why this article is relevant"}
  ],
  "next_actions": [
    {"type": "script|workflow|escalation|reference", "label": "Action label", "detail": "Details or script text"}
  ],
  "related_articles": [
    {"article_number": "KB-002", "title": "Related Article"}
  ],
  "confidence": "high|medium|low"
}`;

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

async function callAI(messages: any[]): Promise<{ data: any; usedFallback: boolean }> {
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
          response_format: { type: "json_object" },
        }),
      });

      if (response.ok) {
        return { data: await response.json(), usedFallback: false };
      }

      if (response.status !== 429 && response.status !== 402) {
        const errorText = await response.text();
        throw new Error(`Lovable AI error: ${response.status} - ${errorText}`);
      }
      console.log("Lovable AI rate limited, falling back to OpenAI...");
    } catch (error) {
      if (!OPENAI_API_KEY) throw error;
      console.error("Lovable AI error:", error);
    }
  }

  if (!OPENAI_API_KEY) {
    throw new Error("AI service unavailable");
  }

  const response = await fetch(OPENAI_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI error: ${response.status}`);
  }

  return { data: await response.json(), usedFallback: true };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const { question, conversation_history, category_slug } = await req.json();

    if (!validators.text(question, 1, 2000)) {
      return validationErrorResponse(["Question must be 1-2000 characters"]);
    }

    if (conversation_history && !validators.array(conversation_history, 10)) {
      return validationErrorResponse(["Conversation history limited to 10 messages"]);
    }

    const userId = auth.user!.id;
    const sanitizedQuestion = sanitizeForAI(question);

    console.log(`KB Copilot query from user ${userId}: "${sanitizedQuestion.substring(0, 100)}..."`);

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Step 1: Find relevant articles via semantic + keyword search
    const relevantArticles = await findRelevantArticles(
      adminClient, sanitizedQuestion, category_slug
    );

    // Step 2: Fetch scripts and workflows for top articles
    const enrichedArticles = await enrichArticlesWithDetails(
      adminClient, relevantArticles.slice(0, 5)
    );

    // Step 3: Fetch related articles from graph
    const articleIds = enrichedArticles.map(a => a.id);
    const relatedFromGraph = await getRelatedFromGraph(adminClient, articleIds);

    // Step 4: Compose RAG prompt
    const contextBlock = enrichedArticles.map((a, i) => {
      let block = `--- Article ${i + 1}: ${a.article_number || "N/A"} ---\nTitle: ${a.title}\nCategory: ${a.category}\n`;
      if (a.summary) block += `Summary: ${a.summary}\n`;
      block += `Content: ${a.content}\n`;
      
      if (a.scripts && a.scripts.length > 0) {
        block += `\nScripts:\n`;
        a.scripts.forEach((s: any) => {
          block += `  [${s.channel}]: ${s.script_text}\n`;
        });
      }
      
      if (a.workflows && a.workflows.length > 0) {
        block += `\nWorkflow Steps:\n`;
        a.workflows.forEach((w: any) => {
          block += `  ${w.step_number}. ${w.title}: ${w.description}`;
          if (w.sla_minutes) block += ` (SLA: ${w.sla_minutes}min)`;
          if (w.escalation_rule) block += ` [Escalate: ${w.escalation_rule}]`;
          block += "\n";
        });
      }
      
      return block;
    }).join("\n\n");

    const relatedBlock = relatedFromGraph.length > 0
      ? `\n\nRelated Articles from Knowledge Graph:\n${relatedFromGraph.map(r => `- ${r.article_number}: ${r.title} (${r.edge_type})`).join("\n")}`
      : "";

    const messages = [
      { role: "system", content: COPILOT_SYSTEM_PROMPT },
      ...(conversation_history || []),
      {
        role: "user",
        content: `KNOWLEDGE BASE CONTEXT:\n${contextBlock || "No relevant articles found."}\n${relatedBlock}\n\nAGENT QUESTION:\n${sanitizedQuestion}`,
      },
    ];

    // Step 5: Generate answer
    const { data, usedFallback } = await callAI(messages);
    const content = data.choices?.[0]?.message?.content;

    let response;
    try {
      response = JSON.parse(content);
    } catch {
      response = {
        answer: content || "I couldn't generate a response.",
        cited_articles: [],
        next_actions: [],
        related_articles: [],
        confidence: "low",
      };
    }

    // Step 6: Log usage events
    const logPromises = [
      adminClient.from("kb_usage_events").insert({
        user_id: userId,
        event_type: "copilot_query",
        query_text: sanitizedQuestion.substring(0, 500),
        results_count: enrichedArticles.length,
        had_results: enrichedArticles.length > 0,
      }),
    ];

    // Log citations
    if (response.cited_articles && Array.isArray(response.cited_articles)) {
      for (const cite of response.cited_articles) {
        const matchingArticle = enrichedArticles.find(
          a => a.article_number === cite.article_number
        );
        if (matchingArticle) {
          logPromises.push(
            adminClient.from("kb_usage_events").insert({
              user_id: userId,
              event_type: "copilot_cite",
              article_id: matchingArticle.id,
            })
          );
        }
      }
    }

    await Promise.allSettled(logPromises);

    return new Response(
      JSON.stringify({
        ...response,
        context_articles_count: enrichedArticles.length,
        usedFallback,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("kb-copilot-answer error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function findRelevantArticles(
  client: any,
  query: string,
  categorySlug?: string
): Promise<any[]> {
  const results: any[] = [];
  const seen = new Set<string>();

  // Vector search
  const embedding = await generateQueryEmbedding(query);
  if (embedding) {
    const { data: vectorData } = await client.rpc("kb_semantic_search", {
      query_embedding: JSON.stringify(embedding),
      match_threshold: 0.4,
      match_count: 5,
      filter_category_slug: categorySlug || null,
      filter_visibility: "all",
    });

    if (vectorData) {
      for (const r of vectorData) {
        if (!seen.has(r.id)) {
          seen.add(r.id);
          results.push({ ...r, score: r.similarity });
        }
      }
    }
  }

  // Keyword fallback
  const searchTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  if (searchTerms.length > 0) {
    const orConditions = searchTerms.slice(0, 5).map(term =>
      `title.ilike.%${term}%,content.ilike.%${term}%`
    ).join(",");

    const { data: keywordData } = await client
      .from("knowledge_articles")
      .select("id, title, summary, content, article_number, category")
      .eq("is_published", true)
      .or(orConditions)
      .limit(5);

    if (keywordData) {
      for (const r of keywordData) {
        if (!seen.has(r.id)) {
          seen.add(r.id);
          results.push({ ...r, score: 0.5 });
        }
      }
    }
  }

  return results.sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);
}

async function enrichArticlesWithDetails(
  client: any,
  articles: any[]
): Promise<any[]> {
  if (articles.length === 0) return [];

  const ids = articles.map(a => a.id);

  const [scriptsResult, workflowsResult] = await Promise.all([
    client.from("kb_article_scripts").select("*").in("article_id", ids).order("display_order"),
    client.from("kb_article_workflows").select("*").in("article_id", ids).order("step_number"),
  ]);

  return articles.map(article => ({
    ...article,
    scripts: (scriptsResult.data || []).filter((s: any) => s.article_id === article.id),
    workflows: (workflowsResult.data || []).filter((w: any) => w.article_id === article.id),
  }));
}

async function getRelatedFromGraph(
  client: any,
  articleIds: string[]
): Promise<any[]> {
  if (articleIds.length === 0) return [];

  const { data } = await client
    .from("kb_article_graph")
    .select(`
      edge_type,
      target_article_id,
      target:knowledge_articles!kb_article_graph_target_article_id_fkey(
        id, title, article_number
      )
    `)
    .in("source_article_id", articleIds)
    .limit(10);

  if (!data) return [];

  return data
    .filter((r: any) => r.target && !articleIds.includes(r.target.id))
    .map((r: any) => ({
      id: r.target.id,
      title: r.target.title,
      article_number: r.target.article_number,
      edge_type: r.edge_type,
    }));
}

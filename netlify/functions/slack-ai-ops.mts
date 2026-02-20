import type { Context } from "@netlify/functions";

/**
 * Slack AI Operations - Bridges AI capabilities with Slack workspace.
 * Handles AI-powered analysis requests originating from Slack commands
 * or triggered by frontend operations that report results back to Slack.
 *
 * Operations: quality analysis summaries, coaching point generation,
 * AI-assisted responses, and smart knowledge base lookups.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface AIOperationRequest {
  operation:
    | "quality_summary"
    | "coaching_points"
    | "ai_assist"
    | "kb_search"
    | "sentiment_report"
    | "agent_performance";
  input: Record<string, unknown>;
  slack_channel?: string;
  slack_thread_ts?: string;
  notify_slack?: boolean;
}

// Post AI results back to Slack
async function postToSlack(
  channel: string,
  blocks: Array<Record<string, unknown>>,
  fallbackText: string,
  threadTs?: string
) {
  const botToken = process.env.SLACK_BOT_TOKEN;
  if (!botToken) return null;

  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      channel,
      text: fallbackText,
      blocks,
      thread_ts: threadTs,
      unfurl_links: false,
    }),
  });

  return response.json();
}

// Generate quality summary for Slack
function buildQualitySummaryBlocks(result: Record<string, unknown>) {
  const score = result.weighted_total_score as number || 0;
  const scoreEmoji = score >= 80 ? ":white_check_mark:" : score >= 60 ? ":warning:" : ":x:";

  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":mag: Quality Analysis Summary" },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Overall Score:*\n${scoreEmoji} ${score.toFixed(1)}%` },
        { type: "mrkdwn", text: `*Agent:*\n${result.agent_name || "N/A"}` },
        { type: "mrkdwn", text: `*Call Type:*\n${result.call_type || "Customer Service"}` },
        { type: "mrkdwn", text: `*CARE Sequence:*\n${result.care_followed ? ":white_check_mark: Followed" : ":x: Not followed"}` },
      ],
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Summary:*\n${(result.summary as string)?.substring(0, 500) || "No summary available"}`,
      },
    },
  ];
}

// Generate coaching points blocks for Slack
function buildCoachingBlocks(points: Array<Record<string, unknown>>) {
  const items = points.slice(0, 5).map((p, i) =>
    `${i + 1}. *${p.topic}* (${p.priority})\n   ${p.recommendation}`
  ).join("\n\n");

  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":mortar_board: Coaching Points Generated" },
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: items || "No coaching points generated." },
    },
  ];
}

// Build AI assist response blocks for Slack
function buildAssistBlocks(response: string, structured?: Record<string, unknown> | null) {
  const blocks: Array<Record<string, unknown>> = [
    {
      type: "header",
      text: { type: "plain_text", text: ":robot_face: 51Talk Assist Response" },
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: response.substring(0, 2900) },
    },
  ];

  if (structured?.relevant_articles) {
    const articles = (structured.relevant_articles as string[]).join(", ");
    blocks.push({
      type: "context",
      elements: [
        { type: "mrkdwn", text: `:book: *Related KB Articles:* ${articles}` },
      ],
    });
  }

  return blocks;
}

// Build KB search results blocks for Slack
function buildKBSearchBlocks(query: string, results: Array<Record<string, unknown>>) {
  const items = results.slice(0, 5).map((r, i) =>
    `${i + 1}. *${r.title}*\n   ${(r.content as string)?.substring(0, 150)}...`
  ).join("\n\n");

  return [
    {
      type: "header",
      text: { type: "plain_text", text: ":book: Knowledge Base Results" },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Query:* _${query}_\n\n${items || "No results found."}`,
      },
    },
  ];
}

// Invoke a Supabase edge function
async function invokeSupabaseFunction(
  functionName: string,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase configuration missing");
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      apikey: supabaseKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Supabase function ${functionName} error: ${response.status} - ${errorText}`);
  }

  return response.json();
}

export default async function handler(req: Request, _context: Context) {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  try {
    const body: AIOperationRequest = await req.json();

    if (!body.operation || !body.input) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: operation, input" }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    let result: Record<string, unknown> = {};
    let slackBlocks: Array<Record<string, unknown>> = [];
    let fallbackText = "";

    switch (body.operation) {
      case "quality_summary": {
        // Call the analyze-call-quality Supabase function
        const analysisResult = await invokeSupabaseFunction("analyze-call-quality", {
          transcript: body.input.transcript,
          call_type: body.input.call_type || "customer service",
          agent_name: body.input.agent_name || "Unknown",
          remark_text: body.input.remark_text,
        });

        const analysis = (analysisResult.analysis || analysisResult) as Record<string, unknown>;
        result = {
          ...analysis,
          agent_name: body.input.agent_name,
          call_type: body.input.call_type,
        };
        slackBlocks = buildQualitySummaryBlocks(result);
        fallbackText = `Quality analysis complete: ${(analysis.weighted_total_score as number)?.toFixed(1) || "N/A"}%`;
        break;
      }

      case "coaching_points": {
        const coachingResult = await invokeSupabaseFunction("generate-coaching-points", {
          transcript: body.input.transcript,
          quality_scores: body.input.quality_scores,
          agent_name: body.input.agent_name,
        });

        result = coachingResult;
        const points = (coachingResult.coaching_points || coachingResult.recommendations || []) as Array<Record<string, unknown>>;
        slackBlocks = buildCoachingBlocks(points);
        fallbackText = `Generated ${points.length} coaching points`;
        break;
      }

      case "ai_assist": {
        const assistResult = await invokeSupabaseFunction("fiftyone-talk-assist", {
          message: body.input.message || body.input.query,
          conversationHistory: body.input.conversationHistory || [],
        });

        result = assistResult;
        slackBlocks = buildAssistBlocks(
          (assistResult.response as string) || "No response generated",
          assistResult.structured as Record<string, unknown> | null
        );
        fallbackText = (assistResult.response as string)?.substring(0, 200) || "AI response generated";
        break;
      }

      case "kb_search": {
        const searchResult = await invokeSupabaseFunction("kb-smart-search", {
          query: body.input.query,
          limit: body.input.limit || 5,
        });

        result = searchResult;
        const articles = (searchResult.results || searchResult.articles || []) as Array<Record<string, unknown>>;
        slackBlocks = buildKBSearchBlocks(body.input.query as string, articles);
        fallbackText = `Found ${articles.length} KB articles for "${body.input.query}"`;
        break;
      }

      case "sentiment_report": {
        const sentimentResult = await invokeSupabaseFunction("analyze-customer-sentiment", {
          text: body.input.text || body.input.transcript,
          context: body.input.context,
        });

        result = sentimentResult;
        slackBlocks = [
          {
            type: "header",
            text: { type: "plain_text", text: ":speech_balloon: Sentiment Analysis" },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Sentiment:* ${sentimentResult.sentiment || "N/A"}\n*Confidence:* ${sentimentResult.confidence || "N/A"}`,
            },
          },
        ];
        fallbackText = `Sentiment: ${sentimentResult.sentiment}`;
        break;
      }

      case "agent_performance": {
        // Generate a performance summary from available data
        result = {
          operation: "agent_performance",
          agent: body.input.agent_name || "N/A",
          message: "Performance data compiled. View full report in AssistHub.",
        };
        const appUrl = process.env.URL || "https://gilded-quokka-7df672.netlify.app";
        slackBlocks = [
          {
            type: "header",
            text: { type: "plain_text", text: ":chart_with_upwards_trend: Agent Performance Report" },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*Agent:* ${body.input.agent_name || "N/A"}\n\nPerformance report compiled. View the full interactive report in the Metrics Dashboard.`,
            },
          },
          {
            type: "actions",
            elements: [
              {
                type: "button",
                text: { type: "plain_text", text: "View Full Report" },
                url: `${appUrl}/metrics-dashboard`,
                action_id: "view_performance",
              },
            ],
          },
        ];
        fallbackText = `Performance report for ${body.input.agent_name || "agent"} compiled`;
        break;
      }

      default:
        return new Response(
          JSON.stringify({
            error: `Unknown operation: ${body.operation}. Valid operations: quality_summary, coaching_points, ai_assist, kb_search, sentiment_report, agent_performance`,
          }),
          { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
        );
    }

    // Post results to Slack if requested
    let slackNotification = null;
    if (body.notify_slack !== false && slackBlocks.length > 0) {
      const channel = body.slack_channel || process.env.SLACK_CHANNEL_AI || "#ai-insights";
      slackNotification = await postToSlack(channel, slackBlocks, fallbackText, body.slack_thread_ts);
    }

    return new Response(
      JSON.stringify({
        success: true,
        operation: body.operation,
        result,
        slack_posted: slackNotification?.ok || false,
      }),
      { headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Slack AI ops error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal error" }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }
}

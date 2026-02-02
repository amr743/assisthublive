import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse, authorizeRole, COACHING_ROLES } from "../_shared/auth.ts";
import { validators, validationErrorResponse } from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const COACHING_GUIDELINES = `
You are a coaching specialist creating actionable coaching points for customer service agents. Based on the call analysis and scorecard results, generate specific, actionable coaching items.

**Coaching Principles:**
1. Focus on behaviors, not personality
2. Be specific with examples
3. Prioritize by impact
4. Make recommendations actionable
5. Balance positive reinforcement with areas for improvement

**Output Format (JSON):**
{
  "coaching_points": [
    {
      "title": "Brief coaching point title",
      "description": "Detailed explanation of the coaching point",
      "priority": "high" | "medium" | "low",
      "category": "compassion" | "accountability" | "resolution" | "empathy",
      "examples": ["specific example from the call"]
    }
  ],
  "estimated_minutes": 15,
  "action_items": [
    {
      "action": "Specific action the agent should take",
      "due_in_days": 7,
      "measurable_outcome": "How to measure success"
    }
  ],
  "positive_highlights": ["Things the agent did well to reinforce"],
  "summary": "Overall coaching session summary"
}
`;

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";

async function callAIWithFallback(messages: any[], responseFormat?: any) {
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
          model: "google/gemini-3-flash-preview",
          messages,
          response_format: responseFormat,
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
      response_format: responseFormat,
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
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    // AUTHORIZATION CHECK - Require coaching roles
    const { authorized, role } = await authorizeRole(auth.supabaseClient, auth.user!.id, COACHING_ROLES);
    if (!authorized) {
      return authErrorResponse('Insufficient permissions to generate coaching points', 403);
    }

    const { analysis, scorecard_results, agent_name } = await req.json();
    
    // INPUT VALIDATION
    if (!analysis && !scorecard_results) {
      return validationErrorResponse(['Analysis or scorecard results are required']);
    }

    if (agent_name && !validators.text(agent_name, 1, 100)) {
      return validationErrorResponse(['Agent name must be 1-100 characters']);
    }

    // Validate analysis object structure if provided
    if (analysis && !validators.object(analysis)) {
      return validationErrorResponse(['Analysis must be a valid object']);
    }

    // Validate scorecard_results if provided
    if (scorecard_results && !validators.object(scorecard_results)) {
      return validationErrorResponse(['Scorecard results must be a valid object']);
    }

    console.log('Generating coaching points by user:', auth.user?.id, 'role:', role);

    const context = `
Agent: ${agent_name || 'Agent'}

${analysis ? `Call Analysis Results:
${JSON.stringify(analysis, null, 2)}` : ''}

${scorecard_results ? `Scorecard Results:
${JSON.stringify(scorecard_results, null, 2)}` : ''}
`;

    const messages = [
      { role: "system", content: COACHING_GUIDELINES },
      { 
        role: "user", 
        content: `Generate coaching points for this agent based on the following data:\n\n${context}\n\nProvide your coaching recommendations in the specified JSON format.`
      }
    ];

    const { data, usedFallback } = await callAIWithFallback(messages, { type: "json_object" });
    
    if (usedFallback) {
      console.log("Response served via OpenAI fallback");
    }

    const coachingContent = data.choices?.[0]?.message?.content;
    
    let coaching;
    try {
      coaching = JSON.parse(coachingContent);
    } catch {
      console.error("Failed to parse AI response:", coachingContent);
      throw new Error("Failed to parse AI coaching response");
    }

    console.log("Coaching points generated successfully");
    
    return new Response(
      JSON.stringify({ coaching, usedFallback }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("generate-coaching-points error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
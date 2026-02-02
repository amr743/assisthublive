import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validators, sanitizeForAI, validationErrorResponse, VALID_CALL_TYPES } from "../_shared/validation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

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
          model: "google/gemini-3-flash-preview",
          messages,
          temperature: options.temperature ?? 0.3,
          max_tokens: options.max_tokens ?? 500,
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
      temperature: options.temperature ?? 0.3,
      max_tokens: options.max_tokens ?? 500,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI error: ${response.status} - ${errorText}`);
  }

  return { data: await response.json(), usedFallback: true };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const { transcription, callType } = await req.json();

    // INPUT VALIDATION
    if (!transcription || typeof transcription !== 'string') {
      return validationErrorResponse(['Transcription is required and must be a string']);
    }

    if (!validators.text(transcription, 10, 50000)) {
      return validationErrorResponse(['Transcription must be 10-50000 characters']);
    }

    if (callType && !validators.enum(callType, VALID_CALL_TYPES)) {
      return validationErrorResponse(['Invalid call type']);
    }

    // Sanitize transcription
    const sanitizedTranscription = sanitizeForAI(transcription);

    console.log("Generating remark for user:", auth.user?.id, "call type:", callType);
    console.log("Transcription length:", sanitizedTranscription.length);

    const systemPrompt = `You are an expert call center quality analyst. Your task is to generate professional CRM remarks from call transcriptions.

## Quality Guidelines:
1. **Structure**: Start with call purpose, then key discussion points, then action items
2. **Conciseness**: Keep remarks between 100-200 words
3. **Professional Tone**: Use third-person, past tense
4. **Action Items**: Clearly list any follow-up required
5. **Customer Sentiment**: Note if customer expressed satisfaction/dissatisfaction

## Call Type Context:
- Service Calls: Focus on issue resolution and customer satisfaction
- SOPs: Follow standard procedure documentation format
- First Call: Emphasize onboarding details and initial expectations set
- Follow-up: Reference previous interactions and progress made

## Output Format:
CALL SUMMARY:
[Brief 1-2 sentence overview]

KEY POINTS:
- [Point 1]
- [Point 2]
- [Point 3]

ACTION ITEMS:
- [Action 1 if any]
- [Action 2 if any]

CUSTOMER STATUS: [Satisfied/Neutral/Needs Attention]`;

    const messages = [
      { role: "system", content: systemPrompt },
      { 
        role: "user", 
        content: `Generate a CRM remark for the following ${callType || 'service'} call transcription:\n\n${sanitizedTranscription}` 
      },
    ];

    const { data, usedFallback } = await callAIWithFallback(messages, { temperature: 0.3, max_tokens: 500 });
    
    if (usedFallback) {
      console.log("Response served via OpenAI fallback");
    }

    const remark = data.choices?.[0]?.message?.content;

    if (!remark) {
      throw new Error("No remark generated from AI");
    }

    console.log("Remark generated successfully, length:", remark.length);

    return new Response(
      JSON.stringify({ remark, usedFallback }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Generate remark error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
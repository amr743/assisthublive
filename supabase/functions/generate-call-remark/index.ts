import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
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
          max_tokens: options.max_tokens ?? 800,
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
      max_tokens: options.max_tokens ?? 800,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI error: ${response.status} - ${errorText}`);
  }

  return { data: await response.json(), usedFallback: true };
}

async function fetchQualityGuidelines(): Promise<string> {
  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: attributes, error } = await supabaseAdmin
      .from("quality_attributes")
      .select("name, category, weight, description")
      .eq("is_active", true)
      .order("category")
      .order("display_order");

    if (error || !attributes || attributes.length === 0) {
      console.log("No quality attributes found, using default guidelines");
      return "";
    }

    const grouped: Record<string, { name: string; weight: number; description: string | null }[]> = {};
    for (const attr of attributes) {
      const cat = attr.category || "General";
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push({ name: attr.name, weight: attr.weight, description: attr.description });
    }

    let guidelinesText = "\n## QUALITY SCORECARD REFERENCE (from database):\n";
    for (const [category, items] of Object.entries(grouped)) {
      guidelinesText += `\n### ${category} (${items.reduce((s, i) => s + (i.weight || 0), 0)}% weight):\n`;
      for (const item of items) {
        guidelinesText += `- ${item.name}${item.description ? ': ' + item.description : ''}\n`;
      }
    }

    console.log(`Fetched ${attributes.length} quality attributes across ${Object.keys(grouped).length} categories`);
    return guidelinesText;
  } catch (err) {
    console.error("Failed to fetch quality guidelines:", err);
    return "";
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const { transcription, callType } = await req.json();

    if (!transcription || typeof transcription !== 'string') {
      return validationErrorResponse(['Transcription is required and must be a string']);
    }

    if (!validators.text(transcription, 10, 50000)) {
      return validationErrorResponse(['Transcription must be 10-50000 characters']);
    }

    if (callType && !validators.enum(callType, VALID_CALL_TYPES)) {
      return validationErrorResponse(['Invalid call type']);
    }

    const sanitizedTranscription = sanitizeForAI(transcription);

    console.log("Generating remark for user:", auth.user?.id, "call type:", callType);
    console.log("Transcription length:", sanitizedTranscription.length);

    // Fetch quality guidelines from database
    const qualityGuidelines = await fetchQualityGuidelines();

    const systemPrompt = `You are an expert multilingual call center quality analyst for 51Talk Adult LOB. Your task is to generate professional CRM remarks from call transcriptions in Egyptian Arabic (عامية مصرية), Saudi Arabic (لهجة سعودية), and English.

## LANGUAGE CAPABILITIES:
- Understand Egyptian Arabic colloquialisms and expressions
- Understand Saudi/Gulf Arabic dialect
- Understand English business language
- ALWAYS output the remark in ENGLISH regardless of input language

## MANDATORY 5-LINE SUMMARY FORMAT:
Every remark MUST follow this exact structure:

**CONCERN:** [One sentence describing the customer's main issue/reason for call]
**OPTIONS:** [What solutions/options the agent offered to the customer]
**RESOLUTION:** [How the call was resolved, what action was taken]
**OUTCOME:** [Customer's response - Satisfied/Neutral/Dissatisfied with brief reason]
**FOLLOW-UP:** [Next steps if any, or "No follow-up required"]
${qualityGuidelines}
## Quality Guidelines:
1. Extract the core issue even from informal Arabic speech
2. Identify all options/solutions mentioned by the agent
3. Determine if the call achieved First Call Resolution (FCR)
4. Note any commitments made by agent (callbacks, credits, escalations)
5. Flag if customer expressed frustration or appreciation

## Arabic Phrase Recognition:
- "مش راضي" / "مو راضي" = Not satisfied
- "تمام" / "ماشي" / "زين" = OK/Agreed
- "عايز اتكلم مع المدير" = Wants to speak with manager
- "شكراً" / "مشكور" = Thanks/Appreciation
- "المشكلة" / "مشكلتي" = The problem/My problem

## Call Type Context:
- Service Calls: Focus on issue resolution and customer satisfaction
- SOPs: Follow standard procedure documentation format
- First Call: Emphasize onboarding details and initial expectations set
- Follow-up: Reference previous interactions and progress made

## OUTPUT FORMAT:
Return EXACTLY two sections separated by "---QUALITY---":
1. The 5-line CRM remark (for pasting into CRM)
2. A brief quality assessment (2-3 sentences noting which quality areas from the scorecard were demonstrated or need improvement)

Example output:
**CONCERN:** Customer called about class rescheduling...
**OPTIONS:** Agent offered alternative time slots...
**RESOLUTION:** Class rescheduled to Saturday 4PM...
**OUTCOME:** Satisfied - customer agreed to new schedule
**FOLLOW-UP:** Confirm attendance after first rescheduled class
---QUALITY---
Agent demonstrated strong empathy and active listening. Process compliance was followed with correct CRM documentation. Customer engagement could improve by offering additional value-add services.`;

    const messages = [
      { role: "system", content: systemPrompt },
      { 
        role: "user", 
        content: `Generate a CRM remark for the following ${callType || 'service'} call transcription:\n\n${sanitizedTranscription}` 
      },
    ];

    const { data, usedFallback } = await callAIWithFallback(messages, { temperature: 0.3, max_tokens: 800 });
    
    if (usedFallback) {
      console.log("Response served via OpenAI fallback");
    }

    const fullResponse = data.choices?.[0]?.message?.content;

    if (!fullResponse) {
      throw new Error("No remark generated from AI");
    }

    // Split response into remark and quality notes
    let remark = fullResponse;
    let qualityNotes = "";

    if (fullResponse.includes("---QUALITY---")) {
      const parts = fullResponse.split("---QUALITY---");
      remark = parts[0].trim();
      qualityNotes = parts[1]?.trim() || "";
    }

    console.log("Remark generated successfully, length:", remark.length);

    return new Response(
      JSON.stringify({ remark, qualityNotes, usedFallback }),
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

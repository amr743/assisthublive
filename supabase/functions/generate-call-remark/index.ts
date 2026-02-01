import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { transcription, callType } = await req.json();

    if (!transcription) {
      return new Response(
        JSON.stringify({ error: "No transcription provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log("Generating remark for call type:", callType);
    console.log("Transcription length:", transcription.length);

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

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { 
            role: "user", 
            content: `Generate a CRM remark for the following ${callType || 'service'} call transcription:\n\n${transcription}` 
          },
        ],
        temperature: 0.3,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const remark = data.choices?.[0]?.message?.content;

    if (!remark) {
      throw new Error("No remark generated from AI");
    }

    console.log("Remark generated successfully, length:", remark.length);

    return new Response(
      JSON.stringify({ remark }),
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

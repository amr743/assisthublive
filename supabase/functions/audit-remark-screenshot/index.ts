import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const REMARK_GUIDELINES = `
You are a quality auditor reviewing customer service remarks/notes. Analyze the remark text (extracted from an image) against these quality guidelines:

**Remark Quality Guidelines:**
1. **Completeness** - All required information is documented (customer issue, actions taken, outcome)
2. **Accuracy** - Information is factually correct and specific
3. **Clarity** - Clear, professional language without jargon or abbreviations
4. **Action Items** - Follow-up actions are clearly documented
5. **Professional Tone** - Appropriate business language
6. **Grammar & Spelling** - No errors that could cause confusion

**Output Format (JSON):**
{
  "extracted_text": "The text extracted from the image",
  "overall_score": 85,
  "criteria_scores": {
    "completeness": { "score": 80, "issues": ["issue 1"] },
    "accuracy": { "score": 90, "issues": [] },
    "clarity": { "score": 85, "issues": ["issue 1"] },
    "action_items": { "score": 70, "issues": ["issue 1"] },
    "professional_tone": { "score": 95, "issues": [] },
    "grammar_spelling": { "score": 80, "issues": ["issue 1"] }
  },
  "summary": "Brief assessment of the remark quality",
  "recommendations": ["recommendation 1", "recommendation 2"]
}
`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { image_base64, image_url } = await req.json();
    
    if (!image_base64 && !image_url) {
      return new Response(
        JSON.stringify({ error: 'Image (base64 or URL) is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Prepare image content for the AI
    const imageContent = image_base64 
      ? { type: "image_url", image_url: { url: `data:image/png;base64,${image_base64}` } }
      : { type: "image_url", image_url: { url: image_url } };

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: REMARK_GUIDELINES },
          { 
            role: "user", 
            content: [
              { type: "text", text: "Extract the text from this CRM remark screenshot and analyze its quality according to the guidelines. Return your analysis in JSON format." },
              imageContent
            ]
          }
        ],
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required, please add funds." }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const analysisContent = data.choices?.[0]?.message?.content;
    
    let analysis;
    try {
      analysis = JSON.parse(analysisContent);
    } catch {
      console.error("Failed to parse AI response:", analysisContent);
      throw new Error("Failed to parse AI analysis response");
    }

    console.log("Remark audit completed successfully");
    
    return new Response(
      JSON.stringify({ analysis }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("audit-remark-screenshot error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

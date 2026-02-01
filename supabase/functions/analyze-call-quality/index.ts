import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const CARE_GUIDELINES = `
You are a call quality analyst for a customer service center. Analyze the provided call transcript against the CARE framework:

**CARE Framework:**
1. **COMPASSION** - Warmth, using customer's name, understanding, sincere apologies
2. **ACCOUNTABILITY** - Taking ownership, following procedures, providing accurate info, proper documentation
3. **RESOLUTION** - Identifying needs, offering solutions, confirming satisfaction, setting expectations
4. **EMPATHY** - Active listening, acknowledging feelings, empathetic language, patience

**Scoring:**
- Rate each CARE category from 0-100
- Identify specific strengths with quotes from the transcript
- Identify specific areas for improvement with actionable recommendations
- Provide an overall quality score (0-100)

**Output Format (JSON):**
{
  "summary": "Brief 2-3 sentence summary of the call",
  "overall_score": 85,
  "care_scores": {
    "compassion": { "score": 80, "notes": "explanation" },
    "accountability": { "score": 90, "notes": "explanation" },
    "resolution": { "score": 85, "notes": "explanation" },
    "empathy": { "score": 85, "notes": "explanation" }
  },
  "strengths": [
    { "category": "compassion", "observation": "specific strength", "quote": "relevant quote" }
  ],
  "improvements": [
    { "category": "accountability", "issue": "specific issue", "recommendation": "actionable advice" }
  ],
  "coaching_recommendations": ["recommendation 1", "recommendation 2"]
}
`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { transcript, call_type } = await req.json();
    
    if (!transcript) {
      return new Response(
        JSON.stringify({ error: 'Transcript is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: CARE_GUIDELINES },
          { 
            role: "user", 
            content: `Analyze this ${call_type || 'customer service'} call transcript:\n\n${transcript}\n\nProvide your analysis in the specified JSON format.`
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

    console.log("Call analysis completed successfully");
    
    return new Response(
      JSON.stringify({ analysis }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("analyze-call-quality error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SENTIMENT_SYSTEM_PROMPT = `You are an AI Customer Sentiment Analyst for 51Talk Adult LOB.

ANALYSIS OBJECTIVES:
1. Identify frustrated/aggravated customer moments in the conversation
2. Extract exact customer words showing dissatisfaction
3. Categorize root causes (Service, Technical, Teacher, Pricing, Platform, Scheduling, Communication)
4. Detect satisfaction signals and positive moments
5. Generate actionable recommendations

ANALYSIS GUIDELINES:
- Look for keywords indicating frustration: "frustrated", "annoyed", "disappointed", "tired of", "again", "still", etc.
- Identify repeated issues or escalating emotions
- Note specific complaints about teachers, scheduling, platform, or service
- Track customer sentiment changes throughout the conversation
- Identify any positive resolutions or satisfied moments

OUTPUT REQUIREMENTS:
- frustration_moments: Array of moments with timestamp markers, customer words, and severity (high/medium/low)
- root_causes: Array of categorized issues with descriptions and frequency
- recommendations: Array of actionable steps with priority and expected impact
- severity_level: Overall call severity (high/medium/low)
- positive_signals: Any positive feedback or resolved issues`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    const { callId, transcription, customerId } = await req.json();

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

    // Call AI for sentiment analysis
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SENTIMENT_SYSTEM_PROMPT },
          { 
            role: "user", 
            content: `Analyze the following call transcription for customer sentiment and root causes:\n\n${transcription}` 
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "analyze_sentiment",
              description: "Analyze customer sentiment from call transcription",
              parameters: {
                type: "object",
                properties: {
                  frustration_moments: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        timestamp: { type: "string" },
                        customer_words: { type: "string" },
                        severity: { type: "string", enum: ["high", "medium", "low"] }
                      },
                      required: ["customer_words", "severity"]
                    }
                  },
                  root_causes: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        category: { type: "string" },
                        description: { type: "string" },
                        frequency: { type: "string" }
                      },
                      required: ["category", "description"]
                    }
                  },
                  recommendations: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        action: { type: "string" },
                        priority: { type: "string", enum: ["high", "medium", "low"] },
                        expected_impact: { type: "string" }
                      },
                      required: ["action", "priority"]
                    }
                  },
                  severity_level: {
                    type: "string",
                    enum: ["high", "medium", "low"]
                  },
                  positive_signals: {
                    type: "array",
                    items: { type: "string" }
                  }
                },
                required: ["frustration_moments", "root_causes", "recommendations", "severity_level"]
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "analyze_sentiment" } }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    if (!toolCall?.function?.arguments) {
      throw new Error("No analysis result from AI");
    }

    const analysis = JSON.parse(toolCall.function.arguments);

    // Store in database
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from auth header if available
    let analyzedBy = null;
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: claimsData } = await supabase.auth.getClaims(token);
      analyzedBy = claimsData?.claims?.sub;
    }

    const { data: insertedData, error: insertError } = await supabase
      .from("customer_sentiment_analysis")
      .insert({
        call_id: callId,
        customer_id: customerId,
        frustration_moments: analysis.frustration_moments,
        root_causes: analysis.root_causes,
        recommendations: analysis.recommendations,
        severity_level: analysis.severity_level,
        analyzed_by: analyzedBy,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Failed to store analysis:", insertError);
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        analysis,
        id: insertedData?.id 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("analyze-customer-sentiment error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

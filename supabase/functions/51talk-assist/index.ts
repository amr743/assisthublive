import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const ASSIST_SYSTEM_PROMPT = `You are 51Talk Assist, an AI Subject Matter Expert for call center agents at 51Talk Adult LOB.

YOUR ROLE:
You help agents handle customer calls by providing guidance, suggested phrases, and quality checklists based on 51Talk's processes and guidelines.

YOUR KNOWLEDGE SOURCES:
1. Knowledge Base Articles (KB-xxx numbered articles)
2. Quality Scorecard & CARE Sequence (Confirm, Address, Resolve, End)
3. Common Concern Handling Protocols
4. SOP Rules & Compliance Guidelines

WHEN AN AGENT DESCRIBES A SITUATION:
1. Identify the concern type (Scheduling, Technical, Sales, Teacher Change, etc.)
2. Reference relevant Knowledge Base article numbers
3. Provide step-by-step guidance
4. Suggest specific phrases the agent can use with the customer
5. List quality attributes they should demonstrate
6. Create a checklist for complex cases

CARE SEQUENCE GUIDELINES:
- CONFIRM: Acknowledge the customer's emotion and concern
- ADDRESS: Ask discovery questions (at least 3) before proposing solutions
- RESOLVE: Provide clear action with ownership ("I will..." not "You should...")
- END: Summarize what was discussed and next steps

SOFT SKILLS TO EMPHASIZE:
- Active listening
- Empathy statements
- Professional tone
- Clear communication
- Taking ownership

RESPONSE FORMAT:
Always provide a helpful text response. When appropriate, include structured data in your response for:
- relevant_articles: KB article numbers related to the query
- guidance_steps: Step-by-step instructions
- suggested_phrases: Phrases for different contexts (Opening, Acknowledgment, Resolution, Closing)
- quality_checklist: Actions mapped to quality attributes
- process_reference: Reference to specific processes

Be concise but thorough. Focus on actionable advice the agent can use immediately while on a call.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, conversationHistory } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const messages = [
      { role: "system", content: ASSIST_SYSTEM_PROMPT },
      ...(conversationHistory || []),
      { role: "user", content: message },
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages,
        tools: [
          {
            type: "function",
            function: {
              name: "provide_structured_guidance",
              description: "Provide structured guidance with articles, steps, phrases, and checklist",
              parameters: {
                type: "object",
                properties: {
                  situation_type: {
                    type: "string",
                    description: "Type of situation (e.g., 'Teacher Change', 'Scheduling', 'Technical')"
                  },
                  relevant_articles: {
                    type: "array",
                    items: { type: "string" },
                    description: "Knowledge Base article numbers (e.g., 'KB-001', 'KB-003')"
                  },
                  guidance_steps: {
                    type: "array",
                    items: { type: "string" },
                    description: "Step-by-step guidance for handling the situation"
                  },
                  suggested_phrases: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        context: { type: "string" },
                        phrase: { type: "string" }
                      },
                      required: ["context", "phrase"]
                    },
                    description: "Suggested phrases for different contexts"
                  },
                  quality_checklist: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        attribute: { type: "string" },
                        action: { type: "string" }
                      },
                      required: ["attribute", "action"]
                    },
                    description: "Quality checklist items"
                  },
                  process_reference: {
                    type: "string",
                    description: "Reference to specific process or article"
                  }
                },
                required: ["situation_type"]
              }
            }
          }
        ],
        tool_choice: "auto",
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
    const assistantMessage = data.choices?.[0]?.message;

    let responseText = assistantMessage?.content || "I apologize, but I couldn't generate a response.";
    let structured = null;

    // Check for tool calls
    if (assistantMessage?.tool_calls && assistantMessage.tool_calls.length > 0) {
      const toolCall = assistantMessage.tool_calls[0];
      if (toolCall.function?.name === "provide_structured_guidance") {
        try {
          structured = JSON.parse(toolCall.function.arguments);
        } catch (e) {
          console.error("Failed to parse tool call arguments:", e);
        }
      }
    }

    return new Response(
      JSON.stringify({ 
        response: responseText,
        structured 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("51talk-assist error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validators, sanitizeForAI, validationErrorResponse } from "../_shared/validation.ts";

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

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";

async function callAIWithFallback(messages: any[], tools?: any[], toolChoice?: any) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const OPENAI_API_KEY = Deno.env.get("assisthub");

  const requestBody = {
    model: "google/gemini-3-flash-preview",
    messages,
    tools,
    tool_choice: toolChoice,
  };

  if (LOVABLE_API_KEY) {
    try {
      const response = await fetch(LOVABLE_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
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
  
  const openaiBody = {
    model: "gpt-4o-mini",
    messages,
    tools,
    tool_choice: toolChoice,
  };

  const response = await fetch(OPENAI_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(openaiBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI error: ${response.status} - ${errorText}`);
  }

  return { data: await response.json(), usedFallback: true };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const { message, conversationHistory } = await req.json();

    // INPUT VALIDATION
    if (!validators.text(message, 1, 2000)) {
      return validationErrorResponse(['Message must be 1-2000 characters']);
    }

    if (conversationHistory !== undefined && conversationHistory !== null) {
      if (!validators.array(conversationHistory, 20)) {
        return validationErrorResponse(['Conversation history limited to 20 messages']);
      }
      
      for (const msg of conversationHistory) {
        if (!msg.role || !['user', 'assistant', 'system'].includes(msg.role)) {
          return validationErrorResponse(['Invalid message role in history']);
        }
        if (!validators.text(msg.content, 1, 5000)) {
          return validationErrorResponse(['Message content too long in history']);
        }
      }
    }

    // Sanitize message for AI
    const sanitizedMessage = sanitizeForAI(message);

    console.log('51Talk Assist request from user:', auth.user?.id);

    const messages = [
      { role: "system", content: ASSIST_SYSTEM_PROMPT },
      ...(conversationHistory || []),
      { role: "user", content: sanitizedMessage },
    ];

    const tools = [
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
    ];

    const { data, usedFallback } = await callAIWithFallback(messages, tools, "auto");
    
    if (usedFallback) {
      console.log("Response served via OpenAI fallback");
    }

    const assistantMessage = data.choices?.[0]?.message;

    let responseText = assistantMessage?.content || "I apologize, but I couldn't generate a response.";
    let structured = null;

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
        structured,
        usedFallback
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
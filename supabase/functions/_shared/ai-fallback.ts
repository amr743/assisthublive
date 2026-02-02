// Shared AI fallback utility - tries Lovable AI first, falls back to OpenAI
export interface AIRequestOptions {
  messages: Array<{ role: string; content: string | any[] }>;
  model?: string;
  temperature?: number;
  max_tokens?: number;
  tools?: any[];
  tool_choice?: any;
  response_format?: any;
  stream?: boolean;
}

export interface AIResponse {
  choices?: Array<{
    message?: {
      content?: string;
      tool_calls?: any[];
    };
    delta?: {
      content?: string;
    };
  }>;
}

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";

// Map Lovable models to OpenAI equivalents
function mapToOpenAIModel(lovableModel?: string): string {
  const modelMap: Record<string, string> = {
    "google/gemini-3-flash-preview": "gpt-4o-mini",
    "google/gemini-2.5-flash": "gpt-4o-mini",
    "google/gemini-2.5-pro": "gpt-4o",
    "openai/gpt-5": "gpt-4o",
    "openai/gpt-5-mini": "gpt-4o-mini",
  };
  return modelMap[lovableModel || ""] || "gpt-4o-mini";
}

export async function callAIWithFallback(
  options: AIRequestOptions
): Promise<{ response: Response; usedFallback: boolean }> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const OPENAI_API_KEY = Deno.env.get("assisthub");

  // Try Lovable AI first
  if (LOVABLE_API_KEY) {
    try {
      const response = await fetch(LOVABLE_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: options.model || "google/gemini-3-flash-preview",
          messages: options.messages,
          temperature: options.temperature,
          max_tokens: options.max_tokens,
          tools: options.tools,
          tool_choice: options.tool_choice,
          response_format: options.response_format,
          stream: options.stream,
        }),
      });

      // If successful or non-rate-limit error, return
      if (response.ok || (response.status !== 429 && response.status !== 402)) {
        return { response, usedFallback: false };
      }

      console.log(`Lovable AI rate limited (${response.status}), trying OpenAI fallback...`);
    } catch (error) {
      console.error("Lovable AI error, trying fallback:", error);
    }
  }

  // Fallback to OpenAI
  if (!OPENAI_API_KEY) {
    throw new Error("AI service unavailable - rate limited and no fallback configured");
  }

  console.log("Using OpenAI fallback with assisthub key");
  
  const openaiModel = mapToOpenAIModel(options.model);
  const response = await fetch(OPENAI_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: openaiModel,
      messages: options.messages,
      temperature: options.temperature,
      max_tokens: options.max_tokens,
      tools: options.tools,
      tool_choice: options.tool_choice,
      response_format: options.response_format,
      stream: options.stream,
    }),
  });

  return { response, usedFallback: true };
}

export async function parseAIResponse(response: Response): Promise<AIResponse> {
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AI API error (${response.status}): ${errorText}`);
  }
  return response.json();
}

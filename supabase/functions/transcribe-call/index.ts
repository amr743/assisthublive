import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validators, validationErrorResponse } from "../_shared/validation.ts";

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
          temperature: options.temperature ?? 0.1,
          max_tokens: options.max_tokens ?? 1000,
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
      temperature: options.temperature ?? 0.1,
      max_tokens: options.max_tokens ?? 1000,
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

    const { audio } = await req.json();

    // INPUT VALIDATION
    if (!audio || typeof audio !== 'string') {
      return validationErrorResponse(['Audio data must be a base64 string']);
    }

    // Reject very small segments (likely empty/corrupt) - minimum ~5KB for useful audio
    const MIN_BASE64_SIZE = 5000;
    if (audio.length < MIN_BASE64_SIZE) {
      console.log(`Audio segment too small (${audio.length} chars), skipping transcription`);
      return new Response(
        JSON.stringify({ text: "", skipped: true, reason: "segment_too_small" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Limit to 10MB base64 (~7.5MB actual audio)
    const MAX_BASE64_SIZE = 10 * 1024 * 1024;
    if (audio.length > MAX_BASE64_SIZE) {
      return validationErrorResponse(['Audio file too large (max 10MB base64)']);
    }

    // Validate base64 format
    if (!validators.base64(audio, MAX_BASE64_SIZE)) {
      return validationErrorResponse(['Invalid base64 audio data']);
    }

    const audioSizeKB = (audio.length * 0.75 / 1024).toFixed(1);
    console.log(`Transcribing audio segment for user: ${auth.user?.id}, base64 length: ${audio.length}, ~${audioSizeKB}KB audio`);

    // Use Gemini for transcription with multi-language support
    const messages = [
      {
        role: "system",
        content: `You are an expert multilingual transcription assistant specializing in:
- Egyptian Arabic (عامية مصرية) - Common colloquial expressions, slang, and dialects from Egypt
- Saudi Arabic (لهجة سعودية) - Gulf Arabic dialect including formal and informal registers  
- English (Standard/Business) - Clear business English as used in customer service

INSTRUCTIONS:
1. Transcribe the audio segment accurately, preserving all spoken words exactly as heard
2. Auto-detect the primary language being spoken
3. If code-switching occurs (mixing languages), transcribe each language as spoken
4. Preserve Arabic text in Arabic script (not romanized)
5. For mixed language calls, mark language transitions with [AR] or [EN] tags
6. Output ONLY the transcription text, nothing else
7. If the audio is silent or contains only noise, respond with an empty string
8. This is a segment from a longer call -- transcribe only what you hear in this segment

LANGUAGE DETECTION CUES:
- Egyptian Arabic: "ايوه", "عايز", "كده", "يعني", "ماشي"
- Saudi Arabic: "ايش", "وش", "كيف حالك", "طيب", "زين"
- English: Standard English words and phrases`,
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Transcribe this audio segment, detecting whether it's in Egyptian Arabic, Saudi Arabic, or English:",
          },
          {
            type: "input_audio",
            input_audio: {
              data: audio,
              format: "wav",
            },
          },
        ],
      },
    ];

    const { data, usedFallback } = await callAIWithFallback(messages, { temperature: 0.1, max_tokens: 1000 });
    
    if (usedFallback) {
      console.log("Note: OpenAI fallback used - audio transcription may not work as expected");
    }

    const text = data.choices?.[0]?.message?.content || "";

    console.log(`Transcription result (${text.length} chars):`, text.substring(0, 100));

    return new Response(
      JSON.stringify({ text, usedFallback }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Transcribe call error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

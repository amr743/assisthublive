import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validationErrorResponse } from "../_shared/validation.ts";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";

class FormatValidationError extends Error {}

const AUDIO_FORMAT_MAP: Record<string, string> = {
  mp3: "mp3",
  mpeg: "mp3",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  wav: "wav",
  wave: "wav",
  "audio/wav": "wav",
  "audio/wave": "wav",
  "audio/x-wav": "wav",
  m4a: "m4a",
  mp4: "m4a",
  "audio/m4a": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mp4": "m4a",
  webm: "webm",
  "audio/webm": "webm",
};

function extractPathExtension(path?: string): string | null {
  if (!path) return null;
  const cleaned = path.split("?")[0].split("#")[0];
  const match = cleaned.match(/\.([a-zA-Z0-9]+)$/);
  return match?.[1]?.toLowerCase() ?? null;
}

function normalizeAudioFormat(input: { mimeType?: string; extension?: string; storagePath?: string }): string {
  const mimeType = input.mimeType?.split(";")[0].trim().toLowerCase();
  const requestExtension = input.extension?.replace(/^\./, "").trim().toLowerCase();
  const storageExtension = extractPathExtension(input.storagePath);

  const candidates = [mimeType, requestExtension, storageExtension].filter(Boolean) as string[];
  for (const candidate of candidates) {
    const mapped = AUDIO_FORMAT_MAP[candidate];
    if (mapped) return mapped;

    if (candidate.startsWith("audio/") || /^[a-z0-9]+$/.test(candidate)) {
      throw new FormatValidationError(
        `Unsupported audio format '${candidate}'. Supported formats: mp3, m4a, webm, wav. Pass mimeType or extension in the request body.`,
      );
    }
  }

  return "wav";
}

function getAdminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

async function downloadAudioFromStorage(storagePath: string, bucket: string): Promise<string> {
  const adminClient = getAdminClient();
  console.log(`Downloading audio from storage: ${bucket}/${storagePath}`);

  const { data, error } = await adminClient.storage
    .from(bucket)
    .download(storagePath);

  if (error || !data) {
    throw new Error(`Failed to download audio from storage: ${error?.message || 'No data returned'}`);
  }

  const arrayBuffer = await data.arrayBuffer();
  const audioBase64 = base64Encode(arrayBuffer);

  const sizeMB = (arrayBuffer.byteLength / (1024 * 1024)).toFixed(1);
  console.log(`Downloaded ${sizeMB}MB audio, base64 length: ${audioBase64.length}`);

  return audioBase64;
}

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

    const body = await req.json();
    const { audio, storagePath, bucket, mimeType, extension } = body;

    let audioFormat: string;
    try {
      audioFormat = normalizeAudioFormat({ mimeType, extension, storagePath });
    } catch (error) {
      if (error instanceof FormatValidationError) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw error;
    }

    // Resolve audio base64 from either direct upload or storage path
    let audioBase64: string;

    if (storagePath && bucket) {
      // Download from Supabase Storage (preferred for large files)
      audioBase64 = await downloadAudioFromStorage(storagePath, bucket);
    } else if (audio && typeof audio === 'string') {
      audioBase64 = audio;
    } else {
      return validationErrorResponse(['Provide either { storagePath, bucket } or { audio } (base64 string)']);
    }

    // Reject very small segments (likely empty/corrupt) - minimum ~5KB for useful audio
    const MIN_BASE64_SIZE = 5000;
    if (audioBase64.length < MIN_BASE64_SIZE) {
      console.log(`Audio segment too small (${audioBase64.length} chars), skipping transcription`);
      return new Response(
        JSON.stringify({ text: "", skipped: true, reason: "segment_too_small" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const audioSizeKB = (audioBase64.length * 0.75 / 1024).toFixed(1);
    console.log(`Transcribing audio for user: ${auth.user?.id}, base64 length: ${audioBase64.length}, ~${audioSizeKB}KB audio, format: ${audioFormat}`);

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
              data: audioBase64,
              format: audioFormat,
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
    const message = error instanceof Error ? error.message : "Unknown error";
    const statusCode = message.includes('Unsupported audio format') ? 400
      : message.includes('rate limit') || message.includes('429') ? 429
      : message.includes('402') || message.includes('payment') ? 402
      : 500;
    return new Response(
      JSON.stringify({ error: message }),
      { status: statusCode, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

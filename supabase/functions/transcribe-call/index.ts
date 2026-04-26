import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validators, validationErrorResponse } from "../_shared/validation.ts";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { decode as base64Decode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_WHISPER_API = "https://api.openai.com/v1/audio/transcriptions";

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

const TRANSCRIPTION_SYSTEM_PROMPT = `You are an expert multilingual transcription assistant specializing in:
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
- English: Standard English words and phrases`;

type TranscriptionResult = { text: string; usedFallback: boolean };

async function transcribeWithLovableAI(audioBase64: string): Promise<TranscriptionResult | null> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) return null;

  try {
    const response = await fetch(LOVABLE_GATEWAY, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: TRANSCRIPTION_SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Transcribe this audio segment, detecting whether it's in Egyptian Arabic, Saudi Arabic, or English:",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:audio/wav;base64,${audioBase64}`,
                },
              },
            ],
          },
        ],
        temperature: 0.1,
        max_tokens: 4000,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || "";
      return { text, usedFallback: false };
    }

    if (response.status === 429 || response.status === 402) {
      console.log(`Lovable AI rate limited (${response.status}), trying OpenAI Whisper fallback...`);
      return null;
    }

    const errorText = await response.text();
    console.error(`Lovable AI error: ${response.status} - ${errorText}`);
    return null;
  } catch (error) {
    console.error("Lovable AI error, trying fallback:", error);
    return null;
  }
}

async function transcribeWithWhisper(audioBase64: string): Promise<TranscriptionResult> {
  const OPENAI_API_KEY = Deno.env.get("assisthub");
  if (!OPENAI_API_KEY) {
    throw new Error("AI service unavailable - rate limited and no fallback configured");
  }

  console.log("Using OpenAI Whisper fallback for transcription");

  // Decode base64 to binary
  const audioBytes = base64Decode(audioBase64);

  // Build multipart form data with the audio file
  const formData = new FormData();
  const blob = new Blob([audioBytes as BlobPart], { type: "audio/wav" });
  formData.append("file", blob, "audio.wav");
  formData.append("model", "whisper-1");
  formData.append("language", "ar"); // hint Arabic but Whisper auto-detects

  const response = await fetch(OPENAI_WHISPER_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Whisper API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return { text: data.text || "", usedFallback: true };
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

    const body = await req.json();
    const { audio, storagePath, bucket } = body;

    let audioBase64: string;

    if (storagePath && bucket) {
      audioBase64 = await downloadAudioFromStorage(storagePath, bucket);
    } else if (audio && typeof audio === 'string') {
      audioBase64 = audio;
    } else {
      return validationErrorResponse(['Provide either { storagePath, bucket } or { audio } (base64 string)']);
    }

    const MIN_BASE64_SIZE = 5000;
    if (audioBase64.length < MIN_BASE64_SIZE) {
      console.log(`Audio segment too small (${audioBase64.length} chars), skipping transcription`);
      return new Response(
        JSON.stringify({ text: "", skipped: true, reason: "segment_too_small" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const audioSizeKB = (audioBase64.length * 0.75 / 1024).toFixed(1);
    console.log(`Transcribing audio for user: ${auth.user?.id}, ~${audioSizeKB}KB audio`);

    // Try Lovable AI (Gemini) first, fall back to OpenAI Whisper
    const primary = await transcribeWithLovableAI(audioBase64);
    const result: TranscriptionResult = primary ?? await transcribeWithWhisper(audioBase64);

    console.log(`Transcription result (${result.text.length} chars, fallback=${result.usedFallback}):`, result.text.substring(0, 100));

    return new Response(
      JSON.stringify({ text: result.text, usedFallback: result.usedFallback }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Transcribe call error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    const statusCode = message.includes('rate limit') || message.includes('429') ? 429
      : message.includes('402') || message.includes('payment') ? 402
      : 500;
    return new Response(
      JSON.stringify({ error: message }),
      { status: statusCode, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

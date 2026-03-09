

# Fix: Transcribe-Call Edge Function Audio Format

## Root Cause

The function sends audio using `input_audio` content type:
```json
{ "type": "input_audio", "input_audio": { "data": "...", "format": "wav" } }
```

This format is:
1. **Not supported by the Lovable AI gateway** (Gemini models) — Gemini expects audio via data URI in an `image_url`-style part
2. **Not supported by the OpenAI fallback** — `gpt-4o-mini` chat completions doesn't handle `input_audio`; transcription requires the dedicated Whisper endpoint (`/v1/audio/transcriptions`)

Both paths fail, resulting in the non-2xx error.

## Fix

### Primary path (Lovable AI / Gemini)
Send audio as a data URI in the standard multimodal format that Gemini accepts through OpenAI-compatible APIs:
```json
{
  "type": "image_url",
  "image_url": { "url": "data:audio/wav;base64,<base64data>" }
}
```

### Fallback path (OpenAI)
Use the dedicated Whisper transcription endpoint (`/v1/audio/transcriptions`) with the `whisper-1` model, sending the audio as a file upload via FormData — this is purpose-built for transcription and far more reliable than chat completions.

### File structure
Keep everything in the same `callAIWithFallback` pattern but branch the fallback to use Whisper instead of chat completions for audio.

## File Modified

- `supabase/functions/transcribe-call/index.ts` — fix multimodal format for Gemini, use Whisper API for OpenAI fallback


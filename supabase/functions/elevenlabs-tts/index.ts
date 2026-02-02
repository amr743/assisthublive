import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { validators, validationErrorResponse } from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Default voice: Sarah - Clear, professional female voice
const DEFAULT_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const { text, voiceId } = await req.json();

    // INPUT VALIDATION
    if (!text || typeof text !== 'string') {
      return validationErrorResponse(['Text must be a non-empty string']);
    }

    if (!validators.text(text, 1, 5000)) {
      return validationErrorResponse(['Text must be 1-5000 characters']);
    }

    if (voiceId && typeof voiceId !== 'string') {
      return validationErrorResponse(['Voice ID must be a string']);
    }

    const truncatedText = text.slice(0, 5000);

    const ELEVENLABS_API_KEY = Deno.env.get('ELEVENLABS_API_KEY');
    if (!ELEVENLABS_API_KEY) {
      console.error('ELEVENLABS_API_KEY not configured');
      return new Response(
        JSON.stringify({ success: false, error: 'ElevenLabs connector not configured', errorType: 'auth_error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const selectedVoiceId = voiceId || DEFAULT_VOICE_ID;
    console.log('Generating TTS for user:', auth.user?.id, 'voice:', selectedVoiceId, 'text length:', truncatedText.length);

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${selectedVoiceId}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: truncatedText,
          model_id: 'eleven_turbo_v2_5',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0.5,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs API error:', response.status, errorText);
      
      let errorType: string;
      let retryAfter: number | undefined;
      
      if (response.status === 429) {
        errorType = 'rate_limit';
        const retryHeader = response.headers.get('retry-after');
        retryAfter = retryHeader ? parseInt(retryHeader, 10) : 30;
      } else if (response.status === 401) {
        errorType = 'auth_error';
        retryAfter = 60;
      } else if (response.status === 402 || errorText.toLowerCase().includes('quota')) {
        errorType = 'quota_exceeded';
      } else {
        errorType = 'unknown';
      }
      
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `TTS generation failed: ${response.status}`,
          errorType,
          retryAfter,
        }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const audioBuffer = await response.arrayBuffer();
    console.log('TTS generated successfully, size:', audioBuffer.byteLength);

    return new Response(audioBuffer, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'audio/mpeg',
      },
    });

  } catch (error: unknown) {
    console.error('ElevenLabs TTS error:', error);
    const message = error instanceof Error ? error.message : 'TTS generation failed';
    return new Response(
      JSON.stringify({ success: false, error: message, errorType: 'unknown' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
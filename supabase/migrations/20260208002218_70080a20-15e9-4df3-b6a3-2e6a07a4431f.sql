-- Add TTS settings columns to user_settings
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS tts_enabled BOOLEAN DEFAULT TRUE;
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS auto_read_ai BOOLEAN DEFAULT FALSE;
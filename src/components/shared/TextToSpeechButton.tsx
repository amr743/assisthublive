import { useState, useRef, useCallback, useEffect } from 'react';
import { Volume2, VolumeX, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { VoiceSelector, useVoicePreference, DEFAULT_VOICE } from './VoiceSelector';
import { useUserSettings } from '@/hooks/useUserSettings';

interface TextToSpeechButtonProps {
  text: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
  showVoiceSelector?: boolean;
  voiceId?: string;
}

type ErrorType = 'rate_limit' | 'quota_exceeded' | 'auth_error' | 'unknown';

interface TTSErrorResponse {
  success: false;
  error: string;
  errorType?: ErrorType;
  retryAfter?: number;
}

const ERROR_MESSAGES: Record<ErrorType, string> = {
  rate_limit: 'Voice service is busy. Please wait a moment and try again.',
  quota_exceeded: 'Daily voice limit reached. Try again tomorrow.',
  auth_error: 'Voice service temporarily unavailable. Please try again in a few minutes.',
  unknown: 'Failed to generate speech. Please try again.',
};

export function TextToSpeechButton({ 
  text, 
  size = 'sm', 
  disabled = false,
  className = '',
  showVoiceSelector = false,
  voiceId: propVoiceId,
}: TextToSpeechButtonProps) {
  const { settings } = useUserSettings();
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const { voiceId: preferredVoiceId, setVoiceId } = useVoicePreference();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const animationRef = useRef<number | null>(null);
  const cooldownRef = useRef<NodeJS.Timeout | null>(null);

  const effectiveVoiceId = propVoiceId || preferredVoiceId;

  const cleanupAudio = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setIsPlaying(false);
    setProgress(0);
  }, []);

  const updateProgress = useCallback(() => {
    if (audioRef.current && audioRef.current.duration) {
      const currentProgress = (audioRef.current.currentTime / audioRef.current.duration) * 100;
      setProgress(currentProgress);
      if (audioRef.current && !audioRef.current.paused) {
        animationRef.current = requestAnimationFrame(updateProgress);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (cooldownRef.current) {
        clearInterval(cooldownRef.current);
      }
    };
  }, []);

  const startCooldown = (seconds: number) => {
    setCooldown(seconds);
    if (cooldownRef.current) {
      clearInterval(cooldownRef.current);
    }
    cooldownRef.current = setInterval(() => {
      setCooldown(prev => {
        if (prev <= 1) {
          if (cooldownRef.current) {
            clearInterval(cooldownRef.current);
            cooldownRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handlePlay = async () => {
    if (!text.trim()) {
      toast.error('No text to read');
      return;
    }

    // If already playing, stop
    if (isPlaying) {
      cleanupAudio();
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-tts`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ text, voiceId: effectiveVoiceId }),
        }
      );

      // Check if response is JSON (error) or audio blob
      const contentType = response.headers.get('content-type');
      
      if (!response.ok || contentType?.includes('application/json')) {
        const errorData: TTSErrorResponse = await response.json().catch(() => ({ 
          success: false, 
          error: 'Unknown error',
          errorType: 'unknown' as ErrorType
        }));
        
        const errorType = errorData.errorType || 'unknown';
        const errorMessage = ERROR_MESSAGES[errorType];
        
        // Start cooldown for rate limit errors
        if (errorType === 'rate_limit' || errorType === 'auth_error') {
          const retryAfter = errorData.retryAfter || 30;
          startCooldown(retryAfter);
        }
        
        toast.error(errorMessage);
        return;
      }

      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      blobUrlRef.current = audioUrl;

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        cleanupAudio();
      };

      audio.onplay = () => {
        animationRef.current = requestAnimationFrame(updateProgress);
      };

      audio.onerror = () => {
        toast.error('Failed to play audio');
        cleanupAudio();
      };

      await audio.play();
      setIsPlaying(true);
    } catch (error) {
      console.error('TTS error:', error);
      toast.error('Failed to generate speech. Please try again.');
      cleanupAudio();
    } finally {
      setIsLoading(false);
    }
  };

  const buttonSize = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const isDisabled = disabled || isLoading || !text.trim() || cooldown > 0;

  // Global TTS mute - render nothing if disabled
  if (!settings.tts_enabled) return null;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {showVoiceSelector && (
        <VoiceSelector
          value={effectiveVoiceId}
          onChange={setVoiceId}
          disabled={isLoading || isPlaying}
          compact
        />
      )}
      <Button
        variant="ghost"
        size="icon"
        onClick={handlePlay}
        disabled={isDisabled}
        className={buttonSize}
        title={cooldown > 0 ? `Cooldown: ${cooldown}s` : isPlaying ? 'Stop' : 'Read aloud'}
      >
        {isLoading ? (
          <Loader2 className={`${iconSize} animate-spin`} />
        ) : cooldown > 0 ? (
          <span className="text-xs font-mono">{cooldown}</span>
        ) : isPlaying ? (
          <VolumeX className={iconSize} />
        ) : (
          <Volume2 className={iconSize} />
        )}
      </Button>
      {isPlaying && (
        <Progress value={progress} className="w-16 h-1.5" />
      )}
    </div>
  );
}

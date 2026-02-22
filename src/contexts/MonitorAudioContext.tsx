import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface MonitorAudioState {
  audioUrl: string;
  audioStoragePath: string;
  fileName: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
}

interface MonitorAudioContextType extends MonitorAudioState {
  setAudioSource: (url: string, name: string, storagePath?: string) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  setPlaybackRate: (rate: number) => void;
  clearAudio: () => void;
  audioRef: React.RefObject<HTMLAudioElement | null>;
}

const MonitorAudioContext = createContext<MonitorAudioContextType | undefined>(undefined);

export const MonitorAudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const signedUrlIssuedAtRef = useRef<number | null>(null);
  const [state, setState] = useState<MonitorAudioState>({
    audioUrl: '',
    audioStoragePath: '',
    fileName: '',
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    playbackRate: 1,
  });

  const setAudioSource = useCallback((url: string, name: string, storagePath = '') => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
      el.src = url;
      el.load();
    }
    setState(prev => ({
      ...prev,
      audioUrl: url,
      audioStoragePath: storagePath,
      fileName: name,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
    }));

    signedUrlIssuedAtRef.current = url ? Date.now() : null;
  }, []);

  const refreshAudioUrl = useCallback(async (shouldResumePlayback = false): Promise<boolean> => {
    const storagePath = state.audioStoragePath;
    const el = audioRef.current;

    if (!storagePath || !el) {
      return false;
    }

    const resumeTime = el.currentTime;
    const resumeRate = el.playbackRate;

    try {
      const { data, error } = await supabase.functions.invoke('get-audio-playback-url', {
        body: { storagePath },
      });

      if (error || !data?.signedUrl) {
        throw error || new Error('Missing signed URL in response');
      }

      el.src = data.signedUrl;
      el.load();

      const restorePlaybackPosition = () => {
        el.currentTime = resumeTime;
        el.playbackRate = resumeRate;
        if (shouldResumePlayback) {
          el.play().catch((playError) => {
            console.error('Error resuming refreshed audio playback:', playError);
          });
        }
        el.removeEventListener('loadedmetadata', restorePlaybackPosition);
      };

      el.addEventListener('loadedmetadata', restorePlaybackPosition);

      setState(prev => ({
        ...prev,
        audioUrl: data.signedUrl,
      }));
      signedUrlIssuedAtRef.current = Date.now();

      return true;
    } catch (error) {
      console.error('Failed to refresh audio signed URL:', error);
      toast({
        title: 'Playback refresh failed',
        description: 'Could not refresh secure audio access. Please re-upload the file and try again.',
        variant: 'destructive',
      });
      return false;
    }
  }, [state.audioStoragePath]);

  const play = useCallback(() => {
    audioRef.current?.play().catch(async (error) => {
      console.error('Audio playback error:', error);
      const refreshed = await refreshAudioUrl(true);
      if (!refreshed) {
        toast({
          title: 'Playback failed',
          description: 'Unable to play audio. Please try uploading again.',
          variant: 'destructive',
        });
      }
    });
  }, [refreshAudioUrl]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const togglePlay = useCallback(() => {
    if (state.isPlaying) {
      pause();
    } else {
      play();
    }
  }, [state.isPlaying, play, pause]);

  const seek = useCallback((time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setState(prev => ({ ...prev, currentTime: time }));
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    if (audioRef.current) {
      audioRef.current.volume = vol;
    }
    setState(prev => ({ ...prev, volume: vol }));
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
    setState(prev => ({ ...prev, playbackRate: rate }));
  }, []);

  const clearAudio = useCallback(() => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.src = '';
    }
    setState({
      audioUrl: '',
      audioStoragePath: '',
      fileName: '',
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      playbackRate: 1,
    });
    signedUrlIssuedAtRef.current = null;
  }, []);

  // Attach event listeners to audio element
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onPlay = () => setState(prev => ({ ...prev, isPlaying: true }));
    const onPause = () => setState(prev => ({ ...prev, isPlaying: false }));
    const onEnded = () => setState(prev => ({ ...prev, isPlaying: false, currentTime: 0 }));
    const onTimeUpdate = () => setState(prev => ({ ...prev, currentTime: el.currentTime }));
    const onDurationChange = () => setState(prev => ({ ...prev, duration: el.duration || 0 }));
    const onLoadedMetadata = () => setState(prev => ({ ...prev, duration: el.duration || 0 }));
    const onError = async () => {
      await refreshAudioUrl(state.isPlaying);
    };

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('durationchange', onDurationChange);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('error', onError);

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('durationchange', onDurationChange);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('error', onError);
    };
  }, [refreshAudioUrl, state.isPlaying]);

  // Refresh signed URL before it expires during long sessions
  useEffect(() => {
    if (!state.audioStoragePath) return;

    const REFRESH_THRESHOLD_MS = 50 * 60 * 1000;
    const intervalId = window.setInterval(() => {
      const issuedAt = signedUrlIssuedAtRef.current;
      if (!issuedAt) return;

      if (Date.now() - issuedAt >= REFRESH_THRESHOLD_MS) {
        refreshAudioUrl(false);
      }
    }, 60 * 1000);

    return () => window.clearInterval(intervalId);
  }, [refreshAudioUrl, state.audioStoragePath]);

  return (
    <MonitorAudioContext.Provider
      value={{
        ...state,
        setAudioSource,
        play,
        pause,
        togglePlay,
        seek,
        setVolume,
        setPlaybackRate,
        clearAudio,
        audioRef,
      }}
    >
      {/* Persistent audio element - never unmounts */}
      <audio ref={audioRef} preload="auto" style={{ display: 'none' }} />
      {children}
    </MonitorAudioContext.Provider>
  );
};

export const useMonitorAudio = () => {
  const context = useContext(MonitorAudioContext);
  if (!context) throw new Error('useMonitorAudio must be used within MonitorAudioProvider');
  return context;
};

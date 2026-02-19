import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';

interface MonitorAudioState {
  audioUrl: string;
  fileName: string;
  status: 'idle' | 'processing' | 'ready' | 'error';
  sessionId: string;
  durationSeconds: number | null;
  errorMessage: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
}

interface MonitorAudioContextType extends MonitorAudioState {
  setProcessing: (name: string, sessionId: string) => void;
  setReady: (url: string, name: string, sessionId: string, durationSeconds: number | null) => void;
  setError: (message: string) => void;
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
  const [state, setState] = useState<MonitorAudioState>({
    audioUrl: '',
    fileName: '',
    status: 'idle',
    sessionId: '',
    durationSeconds: null,
    errorMessage: '',
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    playbackRate: 1,
  });

  const setProcessing = useCallback((name: string, sessionId: string) => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
      el.load();
    }
    setState(prev => ({
      ...prev,
      audioUrl: '',
      fileName: name,
      status: 'processing',
      sessionId,
      durationSeconds: null,
      errorMessage: '',
      isPlaying: false,
      currentTime: 0,
      duration: 0,
    }));
  }, []);

  const setReady = useCallback((url: string, name: string, sessionId: string, durationSeconds: number | null) => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
      el.load();
    }
    setState(prev => ({
      ...prev,
      audioUrl: url,
      fileName: name,
      status: 'ready',
      sessionId,
      durationSeconds,
      errorMessage: '',
      isPlaying: false,
      currentTime: 0,
      duration: 0,
    }));
  }, []);

  const setError = useCallback((message: string) => {
    setState(prev => ({
      ...prev,
      audioUrl: '',
      status: 'error',
      errorMessage: message,
      isPlaying: false,
    }));
  }, []);

  const play = useCallback(() => {
    audioRef.current?.play().catch(console.error);
  }, []);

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
      fileName: '',
      status: 'idle',
      sessionId: '',
      durationSeconds: null,
      errorMessage: '',
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      playbackRate: 1,
    });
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

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('durationchange', onDurationChange);
    el.addEventListener('loadedmetadata', onLoadedMetadata);

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('durationchange', onDurationChange);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
    };
  }, [state.audioUrl, state.status]);

  return (
    <MonitorAudioContext.Provider
      value={{
        ...state,
        setProcessing,
        setReady,
        setError,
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
      {children}
    </MonitorAudioContext.Provider>
  );
};

export const useMonitorAudio = () => {
  const context = useContext(MonitorAudioContext);
  if (!context) throw new Error('useMonitorAudio must be used within MonitorAudioProvider');
  return context;
};

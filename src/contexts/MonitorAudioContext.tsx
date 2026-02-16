import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';

interface MonitorAudioState {
  audioUrl: string;
  fileName: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
}

interface MonitorAudioContextType extends MonitorAudioState {
  setAudioSource: (url: string, name: string) => void;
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
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    playbackRate: 1,
  });

  const setAudioSource = useCallback((url: string, name: string) => {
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
      fileName: name,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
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
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      playbackRate: 1,
    });
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (!state.audioUrl) {
      el.pause();
      el.src = '';
      return;
    }

    if (el.src !== state.audioUrl) {
      el.pause();
      el.currentTime = 0;
      el.src = state.audioUrl;
      el.load();
    }
  }, [state.audioUrl]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = state.volume;
    el.playbackRate = state.playbackRate;
  }, [state.volume, state.playbackRate]);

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
  }, []);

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

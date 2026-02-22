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
    }

    setState((prev) => ({
      ...prev,
      audioUrl: url,
      fileName: name,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
    }));
  }, []);

  useEffect(() => {
    if (!audioRef.current || !state.audioUrl) return;
    audioRef.current.load();
  }, [state.audioUrl]);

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
      setState((prev) => ({ ...prev, currentTime: time }));
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    if (audioRef.current) {
      audioRef.current.volume = vol;
    }
    setState((prev) => ({ ...prev, volume: vol }));
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
    setState((prev) => ({ ...prev, playbackRate: rate }));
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
      <audio
        key={state.audioUrl}
        ref={audioRef}
        src={state.audioUrl}
        preload="auto"
        onPlay={() => setState((prev) => ({ ...prev, isPlaying: true }))}
        onPause={() => setState((prev) => ({ ...prev, isPlaying: false }))}
        onEnded={() => setState((prev) => ({ ...prev, isPlaying: false, currentTime: 0 }))}
        onTimeUpdate={() => {
          const currentTime = audioRef.current?.currentTime || 0;
          setState((prev) => ({ ...prev, currentTime }));
        }}
        onDurationChange={() => {
          const duration = audioRef.current?.duration || 0;
          setState((prev) => ({ ...prev, duration }));
        }}
        onLoadedMetadata={() => {
          const duration = audioRef.current?.duration || 0;
          setState((prev) => ({ ...prev, duration }));
        }}
        style={{ display: 'none' }}
      />
      {children}
    </MonitorAudioContext.Provider>
  );
};

export const useMonitorAudio = () => {
  const context = useContext(MonitorAudioContext);
  if (!context) throw new Error('useMonitorAudio must be used within MonitorAudioProvider');
  return context;
};

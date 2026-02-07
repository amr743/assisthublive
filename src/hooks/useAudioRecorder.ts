import { useState, useRef, useCallback } from 'react';

interface UseAudioRecorderOptions {
  onDataAvailable?: (blob: Blob) => void;
  onSegmentReady?: (blob: Blob) => void;
  segmentIntervalMs?: number;
}

interface UseAudioRecorderReturn {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  audioBlob: Blob | null;
  audioUrl: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  pauseRecording: () => void;
  resumeRecording: () => void;
  error: string | null;
}

export function useAudioRecorder(options?: UseAudioRecorderOptions): UseAudioRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const segmentChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const segmentTimerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mimeTypeRef = useRef<string>('audio/webm');

  const segmentInterval = options?.segmentIntervalMs ?? 10000;

  const startTimer = useCallback(() => {
    timerRef.current = setInterval(() => {
      setDuration((prev) => prev + 1);
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const flushSegment = useCallback(() => {
    if (segmentChunksRef.current.length > 0 && options?.onSegmentReady) {
      const segmentBlob = new Blob(segmentChunksRef.current, { type: mimeTypeRef.current });
      segmentChunksRef.current = [];
      if (segmentBlob.size > 1000) {
        options.onSegmentReady(segmentBlob);
      }
    }
  }, [options]);

  const startSegmentTimer = useCallback(() => {
    if (!options?.onSegmentReady) return;
    segmentTimerRef.current = setInterval(() => {
      flushSegment();
    }, segmentInterval);
  }, [options, segmentInterval, flushSegment]);

  const stopSegmentTimer = useCallback(() => {
    if (segmentTimerRef.current) {
      clearInterval(segmentTimerRef.current);
      segmentTimerRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      setAudioBlob(null);
      setAudioUrl(null);
      setDuration(0);
      chunksRef.current = [];
      segmentChunksRef.current = [];

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        } 
      });
      
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm') 
        ? 'audio/webm' 
        : 'audio/mp4';
      mimeTypeRef.current = mimeType;

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
          segmentChunksRef.current.push(event.data);
          options?.onDataAvailable?.(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        // Flush any remaining segment chunks
        flushSegment();

        const blob = new Blob(chunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      };

      // Start recording with 1s timeslice for chunk collection
      mediaRecorder.start(1000);
      setIsRecording(true);
      setIsPaused(false);
      startTimer();
      startSegmentTimer();
    } catch (err: any) {
      console.error('Recording error:', err);
      setError(err.message || 'Failed to start recording');
    }
  }, [options, startTimer, startSegmentTimer, flushSegment]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
      stopTimer();
      stopSegmentTimer();
    }
  }, [isRecording, stopTimer, stopSegmentTimer]);

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      stopTimer();
      stopSegmentTimer();
    }
  }, [isRecording, isPaused, stopTimer, stopSegmentTimer]);

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      startTimer();
      startSegmentTimer();
    }
  }, [isRecording, isPaused, startTimer, startSegmentTimer]);

  return {
    isRecording,
    isPaused,
    duration,
    audioBlob,
    audioUrl,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    error,
  };
}

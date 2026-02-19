import { useState, useCallback, useEffect, useRef } from 'react';
import { Upload, FileAudio, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { useMonitorAudio } from '@/contexts/MonitorAudioContext';

interface AudioUploaderProps {
  onAudioUploaded: (data: {
    sessionId: string;
    audioUrl: string;
    fileName: string;
    durationSeconds: number | null;
    status: 'idle' | 'processing' | 'ready' | 'error';
  }) => void;
  existingUrl?: string;
}

export function AudioUploader({ onAudioUploaded, existingUrl }: AudioUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; url: string; status: string; durationSeconds: number | null } | null>(
    existingUrl ? { name: 'Existing recording', url: existingUrl, status: 'ready', durationSeconds: null } : null
  );
  const { setProcessing, setReady, setError, clearAudio } = useMonitorAudio();
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  useEffect(() => {
    if (!existingUrl && !uploadedFile) {
      clearAudio();
    }
  }, [existingUrl, uploadedFile, clearAudio]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const pollStatus = (sessionId: string, fileName: string) => {
    stopPolling();
    pollRef.current = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/monitor/status?sessionId=${sessionId}`);
        if (!response.ok) {
          if (response.status === 404) {
            return;
          }
          throw new Error('Failed to check status');
        }
        const data = await response.json();
        if (data.status === 'processing') {
          setUploadedFile((prev) => prev ? { ...prev, status: 'processing' } : prev);
          onAudioUploaded({
            sessionId,
            audioUrl: '',
            fileName,
            durationSeconds: null,
            status: 'processing',
          });
          return;
        }
        if (data.status === 'ready') {
          stopPolling();
          const durationSeconds = typeof data.durationSeconds === 'number' ? data.durationSeconds : null;
          const audioUrl = data.audioUrl as string;
          setUploadedFile({ name: fileName, url: audioUrl, status: 'ready', durationSeconds });
          setReady(audioUrl, fileName, sessionId, durationSeconds);
          onAudioUploaded({
            sessionId,
            audioUrl,
            fileName,
            durationSeconds,
            status: 'ready',
          });
        }
        if (data.status === 'error') {
          stopPolling();
          const message = data.error || 'Audio processing failed.';
          setUploadedFile({ name: fileName, url: '', status: 'error', durationSeconds: null });
          setError(message);
          onAudioUploaded({
            sessionId,
            audioUrl: '',
            fileName,
            durationSeconds: null,
            status: 'error',
          });
          toast({
            title: 'Processing failed',
            description: message,
            variant: 'destructive',
          });
        }
      } catch (error) {
        stopPolling();
        console.error('Status poll error:', error);
        setError('Unable to verify audio status.');
        toast({
          title: 'Status check failed',
          description: 'Unable to verify audio status.',
          variant: 'destructive',
        });
      }
    }, 1500);
  };

  const uploadFile = async (file: File) => {
    const allowedTypes = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/webm', 'audio/x-m4a'];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload MP3, WAV, M4A, or WebM files only.',
        variant: 'destructive',
      });
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Maximum file size is 50MB.',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const response = await fetch('/api/monitor/upload', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: arrayBuffer,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const data = await response.json();
      const sessionId = data.sessionId as string;

      setUploadedFile({ name: file.name, url: '', status: 'processing', durationSeconds: null });
      setProcessing(file.name, sessionId);
      onAudioUploaded({
        sessionId,
        audioUrl: '',
        fileName: file.name,
        durationSeconds: null,
        status: 'processing',
      });

      toast({
        title: 'Audio uploaded',
        description: 'File uploaded successfully. Processing audio now...',
      });

      pollStatus(sessionId, file.name);
    } catch (error) {
      console.error('Upload error:', error);
      setError('Failed to upload audio file.');
      toast({
        title: 'Upload failed',
        description: 'Failed to upload audio file.',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  };

  const clearFile = () => {
    stopPolling();
    setUploadedFile(null);
    onAudioUploaded({
      sessionId: '',
      audioUrl: '',
      fileName: '',
      durationSeconds: null,
      status: 'idle',
    });
    clearAudio();
  };

  if (uploadedFile) {
    return (
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileAudio className="h-8 w-8 text-primary" />
              <div>
                <p className="font-medium text-sm">{uploadedFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {uploadedFile.status === 'processing' && 'Processing audio…'}
                  {uploadedFile.status === 'ready' && 'Use the player bar above to control playback'}
                  {uploadedFile.status === 'error' && 'Processing failed. Try again.'}
                </p>
                {uploadedFile.status === 'ready' && uploadedFile.durationSeconds !== null && (
                  <p className="text-xs text-muted-foreground">
                    Duration: {Math.floor(uploadedFile.durationSeconds / 60)}:
                    {Math.round(uploadedFile.durationSeconds % 60).toString().padStart(2, '0')}
                  </p>
                )}
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={clearFile}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
        isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isUploading ? (
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-10 w-10 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Uploading...</p>
        </div>
      ) : (
        <>
          <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
          <p className="text-sm font-medium mb-1">Drag & drop audio file here</p>
          <p className="text-xs text-muted-foreground mb-4">MP3, WAV, M4A, WebM (max 50MB)</p>
          <label>
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleFileSelect}
            />
            <Button variant="outline" size="sm" asChild>
              <span>Browse files</span>
            </Button>
          </label>
        </>
      )}
    </div>
  );
}

import { useState, useCallback } from 'react';
import { Upload, FileAudio, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { useMonitorAudio } from '@/contexts/MonitorAudioContext';
import { getMonitorAudioStatus, uploadMonitorAudio } from '@/lib/netlifyMonitorApi';

interface AudioUploaderProps {
  onAudioUploaded: (url: string, fileName: string, storagePath: string, monitorSessionId: string) => void;
  existingUrl?: string;
}

export function AudioUploader({ onAudioUploaded, existingUrl }: AudioUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; url: string } | null>(
    existingUrl ? { name: 'Existing recording', url: existingUrl } : null
  );
  const { setAudioSource, clearAudio } = useMonitorAudio();

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const waitForReadyAudio = async (sessionId: string, timeoutMs = 30_000) => {
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeoutMs) {
      const status = await getMonitorAudioStatus(sessionId);
      if (status.status === 'ready' && status.playableUrl) {
        return status;
      }
      if (status.status === 'failed') {
        throw new Error(status.error || 'Audio analysis failed');
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }

    throw new Error('Audio analysis timed out');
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
      const uploadResult = await uploadMonitorAudio(file);
      const analyzed = await waitForReadyAudio(uploadResult.sessionId);
      const playableUrl = analyzed.playableUrl as string;

      setUploadedFile({ name: file.name, url: playableUrl });
      onAudioUploaded(playableUrl, file.name, analyzed.storagePath, uploadResult.sessionId);
      setAudioSource(playableUrl, file.name);

      toast({
        title: 'Audio uploaded',
        description: 'Audio analyzed successfully. Playback is now ready.',
      });
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Upload failed',
        description: error instanceof Error ? error.message : 'Failed to upload audio file.',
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
    setUploadedFile(null);
    onAudioUploaded('', '', '', '');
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
                <p className="text-xs text-muted-foreground">Use the player bar above to control playback</p>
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
          <p className="text-sm text-muted-foreground">Uploading and analyzing audio...</p>
        </div>
      ) : (
        <>
          <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
          <p className="text-sm font-medium mb-1">Drag & drop audio file here</p>
          <p className="text-xs text-muted-foreground mb-4">MP3, WAV, M4A, WebM (max 50MB)</p>
          <label>
            <input type="file" accept="audio/*" className="hidden" onChange={handleFileSelect} />
            <Button variant="outline" size="sm" asChild>
              <span>Browse files</span>
            </Button>
          </label>
        </>
      )}
    </div>
  );
}

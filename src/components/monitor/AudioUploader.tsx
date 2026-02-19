import { useState, useCallback, useRef, useEffect } from 'react';
import { Upload, FileAudio, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useMonitorAudio } from '@/contexts/MonitorAudioContext';

interface AudioUploaderProps {
  onAudioUploaded: (url: string, fileName: string, storagePath: string) => void;
  existingUrl?: string;
}

export function AudioUploader({ onAudioUploaded, existingUrl }: AudioUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [serverAudioUrl, setServerAudioUrl] = useState<string>(existingUrl || '');
  const objectUrlRef = useRef<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; url: string } | null>(
    existingUrl ? { name: 'Existing recording', url: existingUrl } : null
  );
  const { setAudioSource, clearAudio } = useMonitorAudio();

  const currentAudioUrl = localAudioUrl || serverAudioUrl || uploadedFile?.url || '';

  useEffect(() => {
    if (!existingUrl) return;
    setServerAudioUrl(existingUrl);
  }, [existingUrl]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const getSignedUrl = async (fileName: string): Promise<string | null> => {
    const { data, error } = await supabase.storage
      .from('audit-uploads')
      .createSignedUrl(fileName, 14400);

    if (error) {
      console.error('Error creating signed URL:', error);
      return null;
    }

    return data.signedUrl;
  };

  const pollAudioReady = async (audioUrl: string): Promise<string> => {
    const maxAttempts = 8;
    const delayMs = 400;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const response = await fetch(audioUrl, { method: 'HEAD' });
        if (response.ok) {
          return audioUrl;
        }
      } catch {
        // Keep polling until max attempts.
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    return audioUrl;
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

    const nextObjectUrl = URL.createObjectURL(file);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    objectUrlRef.current = nextObjectUrl;
    setLocalAudioUrl(nextObjectUrl);
    setServerAudioUrl('');
    setUploadedFile({ name: file.name, url: nextObjectUrl });
    setAudioSource(nextObjectUrl, file.name);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const userId = user?.id || 'anonymous';
      const fileName = `${userId}/${Date.now()}-${file.name}`;

      const { error: uploadError } = await supabase.storage.from('audit-uploads').upload(fileName, file);
      if (uploadError) throw uploadError;

      const signedUrl = await getSignedUrl(fileName);
      if (!signedUrl) {
        throw new Error('Failed to generate secure URL');
      }

      const readyAudioUrl = await pollAudioReady(signedUrl);

      setServerAudioUrl(readyAudioUrl);
      onAudioUploaded(readyAudioUrl, file.name, fileName);
      setAudioSource(readyAudioUrl, file.name);
      setLocalAudioUrl(null);
      setUploadedFile({ name: file.name, url: readyAudioUrl });

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      toast({
        title: 'Audio uploaded',
        description: 'File uploaded successfully. Use the player bar to control playback.',
      });
    } catch (error) {
      console.error('Upload error:', error);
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
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    setLocalAudioUrl(null);
    setServerAudioUrl('');
    setUploadedFile(null);
    onAudioUploaded('', '', '');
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
                  {currentAudioUrl === localAudioUrl && localAudioUrl
                    ? 'Ready to play locally while upload is processing'
                    : 'Use the player bar above to control playback'}
                </p>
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

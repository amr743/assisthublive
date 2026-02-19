import { useState, useCallback, useEffect } from 'react';
import { Upload, FileAudio, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useMonitorAudio } from '@/contexts/MonitorAudioContext';

interface AudioUploaderProps {
  onAudioUploaded: (payload: {
    signedUrl: string;
    storagePath: string;
    originalName: string;
    contentType: string;
  }) => void;
  existingStoragePath?: string;
  existingOriginalName?: string;
}

export function AudioUploader({ onAudioUploaded, existingStoragePath, existingOriginalName }: AudioUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; url: string; storagePath: string } | null>(
    existingStoragePath
      ? { name: existingOriginalName || 'Existing recording', url: '', storagePath: existingStoragePath }
      : null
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

  const getSignedUrl = async (storagePath: string): Promise<string> => {
    const res = await fetch(`/api/audio-url?path=${encodeURIComponent(storagePath)}`);
    if (!res.ok) {
      throw new Error('Failed to generate secure URL');
    }
    const { url } = await res.json();
    if (!url) {
      throw new Error('Signed URL missing from response');
    }
    return url;
  };

  useEffect(() => {
    if (!existingStoragePath) return;
    if (uploadedFile?.storagePath === existingStoragePath && uploadedFile.url) return;

    const loadExisting = async () => {
      try {
        const signedUrl = await getSignedUrl(existingStoragePath);
        setUploadedFile({
          name: existingOriginalName || 'Existing recording',
          url: signedUrl,
          storagePath: existingStoragePath,
        });
        setAudioSource(signedUrl, existingOriginalName || 'Existing recording');
      } catch (error) {
        console.error('Error loading existing audio:', error);
      }
    };

    void loadExisting();
  }, [existingStoragePath, existingOriginalName, setAudioSource, uploadedFile]);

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
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id || 'anonymous';
      const fileName = `${userId}/${Date.now()}-${file.name}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('audit-uploads')
        .upload(fileName, file, { contentType: file.type });

      if (uploadError) throw uploadError;

      const storagePath = uploadData?.path || fileName;
      const signedUrl = await getSignedUrl(storagePath);
      
      if (!signedUrl) {
        throw new Error('Failed to generate secure URL');
      }

      setUploadedFile({ name: file.name, url: signedUrl, storagePath });
      onAudioUploaded({
        signedUrl,
        storagePath,
        originalName: file.name,
        contentType: file.type,
      });
      
      // Set audio in persistent context so it plays across tab switches
      setAudioSource(signedUrl, file.name);
      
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
    setUploadedFile(null);
    onAudioUploaded({ signedUrl: '', storagePath: '', originalName: '', contentType: '' });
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

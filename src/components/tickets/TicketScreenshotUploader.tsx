import { useState, useCallback, useEffect } from 'react';
import { Upload, X, Image, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface TicketScreenshotUploaderProps {
  onUpload: (url: string, storagePath?: string, bucket?: string) => void;
  existingUrl?: string;
  existingStoragePath?: string;
  existingBucket?: string;
  onRemove?: () => void;
}

export function TicketScreenshotUploader({
  onUpload,
  existingUrl,
  existingStoragePath,
  existingBucket = 'ticket-screenshots',
  onRemove,
}: TicketScreenshotUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(existingUrl || null);

  const getSignedUrl = async (fileName: string, bucket = 'ticket-screenshots'): Promise<string | null> => {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(fileName, 3600);

    if (error) {
      console.error('Error creating signed URL:', error);
      return null;
    }

    return data.signedUrl;
  };

  useEffect(() => {
    if (existingUrl) {
      setPreviewUrl(existingUrl);
      return;
    }
    if (existingStoragePath) {
      getSignedUrl(existingStoragePath, existingBucket).then((url) => {
        if (url) setPreviewUrl(url);
      });
    }
  }, [existingUrl, existingStoragePath, existingBucket]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      uploadFile(file);
    } else {
      toast.error('Please drop an image file');
    }
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        uploadFile(file);
      } else {
        toast.error('Please select an image file');
      }
    }
  }, []);

  const uploadFile = async (file: File) => {
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be less than 5MB');
      return;
    }

    setIsUploading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Generate unique filename
      const timestamp = Date.now();
      const ext = file.name.split('.').pop() || 'png';
      const fileName = `${user.id}/${timestamp}.${ext}`;

      // Upload to Supabase storage
      const { data, error } = await supabase.storage
        .from('ticket-screenshots')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (error) throw error;

      const signedUrl = await getSignedUrl(data.path, 'ticket-screenshots');
      if (!signedUrl) throw new Error('Failed to generate secure URL');

      setPreviewUrl(signedUrl);
      onUpload(signedUrl, data.path, 'ticket-screenshots');
      toast.success('Screenshot uploaded');
    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error(error.message || 'Failed to upload screenshot');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = () => {
    setPreviewUrl(null);
    onRemove?.();
  };

  if (previewUrl) {
    return (
      <div className="relative">
        <Card className="p-2 overflow-hidden">
          <img 
            src={previewUrl} 
            alt="Screenshot preview" 
            className="w-full h-32 object-cover rounded"
          />
          <Button
            variant="destructive"
            size="icon"
            className="absolute top-1 right-1 h-6 w-6"
            onClick={handleRemove}
          >
            <X className="h-3 w-3" />
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`
        border-2 border-dashed rounded-lg p-4 text-center transition-colors cursor-pointer
        ${isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'}
      `}
    >
      <input
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        id="screenshot-upload"
        disabled={isUploading}
      />
      <label htmlFor="screenshot-upload" className="cursor-pointer">
        <div className="flex flex-col items-center gap-2">
          {isUploading ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Uploading...</span>
            </>
          ) : (
            <>
              <div className="p-2 rounded-full bg-muted">
                <Image className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <span className="text-sm font-medium text-foreground">
                  Drop screenshot here
                </span>
                <p className="text-xs text-muted-foreground mt-1">
                  or click to browse (max 5MB)
                </p>
              </div>
            </>
          )}
        </div>
      </label>
    </div>
  );
}

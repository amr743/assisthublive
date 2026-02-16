import { useState, useCallback, useEffect } from 'react';
import { Upload, Image, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface ScreenshotUploaderProps {
  onImageUploaded: (url: string, base64: string, storagePath?: string, bucket?: string) => void;
  existingUrl?: string;
  existingStoragePath?: string;
  existingBucket?: string;
}

export function ScreenshotUploader({
  onImageUploaded,
  existingUrl,
  existingStoragePath,
  existingBucket = 'audit-uploads',
}: ScreenshotUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<{ url: string } | null>(
    existingUrl ? { url: existingUrl } : null
  );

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
      .from(existingBucket)
      .createSignedUrl(fileName, 3600); // 1 hour expiry

    if (error) {
      console.error('Error creating signed URL:', error);
      return null;
    }

    return data.signedUrl;
  };

  useEffect(() => {
    if (existingUrl) {
      setUploadedImage({ url: existingUrl });
      return;
    }
    if (existingStoragePath) {
      getSignedUrl(existingStoragePath).then((signedUrl) => {
        if (signedUrl) setUploadedImage({ url: signedUrl });
      });
    }
  }, [existingUrl, existingStoragePath, existingBucket]);

  const uploadFile = async (file: File) => {
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload PNG, JPG, or WebP images only.',
        variant: 'destructive',
      });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Maximum file size is 10MB.',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);
    try {
      // Convert to base64 for AI analysis
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]); // Remove data URL prefix
        };
        reader.readAsDataURL(file);
      });

      // Upload to storage
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id || 'anonymous';
      const fileName = `${userId}/screenshots/${Date.now()}-${file.name}`;

      const { error: uploadError } = await supabase.storage
        .from('audit-uploads')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Use signed URL instead of public URL for secure access
      const signedUrl = await getSignedUrl(fileName);
      
      if (!signedUrl) {
        throw new Error('Failed to generate secure URL');
      }

      setUploadedImage({ url: signedUrl });
      onImageUploaded(signedUrl, base64, fileName, 'audit-uploads');
      
      toast({
        title: 'Screenshot uploaded',
        description: 'Image ready for analysis.',
      });
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Upload failed',
        description: 'Failed to upload image.',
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

  const clearImage = () => {
    setUploadedImage(null);
    onImageUploaded('', '');
  };

  if (uploadedImage) {
    return (
      <Card className="border-primary/20">
        <CardContent className="p-4">
          <div className="flex justify-end mb-2">
            <Button variant="ghost" size="icon" onClick={clearImage}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <img
            src={uploadedImage.url}
            alt="CRM Remark Screenshot"
            className="w-full rounded-lg border"
          />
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
          <Image className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
          <p className="text-sm font-medium mb-1">Drag & drop CRM screenshot here</p>
          <p className="text-xs text-muted-foreground mb-4">PNG, JPG, WebP (max 10MB)</p>
          <label>
            <input
              type="file"
              accept="image/*"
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

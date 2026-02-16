import { useState } from 'react';
import { Wand2, Loader2, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScreenshotUploader } from './ScreenshotUploader';
import { RemarkAnalysisResult } from './RemarkAnalysisResult';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { parseEdgeFunctionError } from '@/hooks/useApiDiagnostics';
interface RemarkAuditTabProps {
  auditData: {
    screenshotUrl: string;
    screenshotBase64: string;
    screenshotStoragePath: string;
    screenshotBucket: string;
    remarkAnalysis: any;
    manualRemarkText: string;
  };
  onUpdate: (data: Partial<RemarkAuditTabProps['auditData']>) => void;
}

export function RemarkAuditTab({ auditData, onUpdate }: RemarkAuditTabProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);

  const handleAnalyze = async () => {
    if (!auditData.screenshotBase64 && !auditData.manualRemarkText) {
      toast({
        title: 'No content to analyze',
        description: 'Please upload a screenshot or enter remark text manually.',
        variant: 'destructive',
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('audit-remark-screenshot', {
        body: auditData.screenshotBase64 
          ? { image_base64: auditData.screenshotBase64 }
          : { manual_text: auditData.manualRemarkText },
      });

      if (error) throw error;

      onUpdate({ remarkAnalysis: data.analysis });
      toast({
        title: 'Analysis complete',
        description: 'Remark has been audited successfully.',
      });
    } catch (error: any) {
      console.error('Remark analysis error:', error);
      toast({
        title: 'Analysis failed',
        description: parseEdgeFunctionError(error),
        variant: 'destructive',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        {/* Left: Upload & Input */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">CRM Remark Screenshot</CardTitle>
            </CardHeader>
            <CardContent>
              <ScreenshotUploader
                existingUrl={auditData.screenshotUrl}
                existingStoragePath={auditData.screenshotStoragePath}
                existingBucket={auditData.screenshotBucket}
                onImageUploaded={(url, base64, storagePath, bucket) =>
                  onUpdate({
                    screenshotUrl: url,
                    screenshotBase64: base64,
                    screenshotStoragePath: storagePath || '',
                    screenshotBucket: bucket || 'audit-uploads',
                  })
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Manual Text Input</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowManualInput(!showManualInput)}
                >
                  <Edit2 className="h-4 w-4 mr-1" />
                  {showManualInput ? 'Hide' : 'Show'}
                </Button>
              </div>
            </CardHeader>
            {showManualInput && (
              <CardContent>
                <div className="space-y-2">
                  <Label>Enter remark text manually (optional)</Label>
                  <Textarea
                    placeholder="Paste or type the CRM remark text here..."
                    value={auditData.manualRemarkText}
                    onChange={(e) => onUpdate({ manualRemarkText: e.target.value })}
                    className="min-h-[150px]"
                  />
                </div>
              </CardContent>
            )}
          </Card>

          <Button
            className="w-full"
            onClick={handleAnalyze}
            disabled={(!auditData.screenshotBase64 && !auditData.manualRemarkText) || isAnalyzing}
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analyzing Remark...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4 mr-2" />
                Analyze Remark
              </>
            )}
          </Button>
        </div>

        {/* Right: Analysis Results */}
        <div>
          <RemarkAnalysisResult analysis={auditData.remarkAnalysis} isLoading={isAnalyzing} />
        </div>
      </div>
    </div>
  );
}

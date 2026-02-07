import { useState } from 'react';
import { Sparkles, Copy, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface AIRemarkGeneratorProps {
  transcription: string;
  callType: string;
  onRemarkGenerated?: (remark: string) => void;
}

export function AIRemarkGenerator({ transcription, callType, onRemarkGenerated }: AIRemarkGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedRemark, setGeneratedRemark] = useState('');
  const [qualityNotes, setQualityNotes] = useState('');
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!transcription) {
      toast({
        title: "No Transcription",
        description: "Please record a call first to generate a remark",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-call-remark', {
        body: { 
          transcription,
          callType,
        },
      });

      if (error) throw error;

      setGeneratedRemark(data.remark);
      setQualityNotes(data.qualityNotes || '');
      onRemarkGenerated?.(data.remark);
      toast({
        title: "Remark Generated",
        description: "AI has generated a remark based on the call",
      });
    } catch (error) {
      console.error('Generate remark error:', error);
      toast({
        title: "Error",
        description: "Failed to generate remark. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedRemark) return;
    
    try {
      // Copy only the 5-line remark, not quality notes
      await navigator.clipboard.writeText(generatedRemark);
      setCopied(true);
      toast({
        title: "Copied",
        description: "Remark copied to clipboard (CRM-ready format)",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" />
          AI Remark Generator
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button
          onClick={handleGenerate}
          disabled={isGenerating || !transcription}
          className="w-full gap-2"
          variant={generatedRemark ? "outline" : "default"}
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {generatedRemark ? 'Regenerate Remark' : 'Generate Remark'}
            </>
          )}
        </Button>

        {generatedRemark && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-muted-foreground">Generated Remark:</p>
              <div className="flex items-center gap-1">
                <TextToSpeechButton text={generatedRemark} size="sm" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className="gap-1"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-green-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy to CRM
                    </>
                  )}
                </Button>
              </div>
            </div>
            <Textarea
              value={generatedRemark}
              onChange={(e) => setGeneratedRemark(e.target.value)}
              className="min-h-[150px] font-mono text-sm"
              placeholder="Generated remark will appear here..."
            />
            
            {qualityNotes && (
              <div className="rounded-md bg-muted/50 p-3 space-y-1">
                <p className="text-xs font-semibold text-muted-foreground">Quality Assessment:</p>
                <p className="text-xs text-muted-foreground whitespace-pre-wrap">{qualityNotes}</p>
              </div>
            )}
            
            <p className="text-xs text-muted-foreground">
              You can edit the remark before copying to your CRM
            </p>
          </div>
        )}

        {!transcription && (
          <p className="text-sm text-muted-foreground text-center py-4">
            Record a call to enable AI remark generation
          </p>
        )}
      </CardContent>
    </Card>
  );
}

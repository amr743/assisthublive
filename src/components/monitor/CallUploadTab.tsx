import { useState } from 'react';
import { Mic, Wand2, Loader2, ToggleLeft, ToggleRight, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { AudioUploader } from './AudioUploader';
import { AgentSelector } from './AgentSelector';
import { StudentSelector } from './StudentSelector';
import { TranscriptDisplay } from './TranscriptDisplay';
import { AIAnalysisReport } from './AIAnalysisReport';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useBackgroundTask } from '@/hooks/useBackgroundOperations';
import { parseEdgeFunctionError, type ApiCallLog } from '@/hooks/useApiDiagnostics';

interface CallUploadTabProps {
  auditData: {
    audioUrl: string;
    agentId: string;
    agentName: string;
    studentId: string;
    studentName: string;
    customerId: string | null;
    transcript: string;
    analysis: any;
  };
  onUpdate: (data: Partial<CallUploadTabProps['auditData']>) => void;
  onFullAuditComplete?: (result: any) => void;
  onApiCall?: (log: ApiCallLog) => void;
}

export function CallUploadTab({ auditData, onUpdate, onFullAuditComplete, onApiCall }: CallUploadTabProps) {
  const [isAIMode, setIsAIMode] = useState(true);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [pipelineStep, setPipelineStep] = useState('');
  const [isRunningPipeline, setIsRunningPipeline] = useState(false);
  const { runTask } = useBackgroundTask();

  const logApiCall = (functionName: string, status: 'success' | 'error', duration: number, error?: string) => {
    onApiCall?.({
      id: crypto.randomUUID(),
      functionName,
      status,
      duration,
      error,
      timestamp: new Date(),
    });
  };

  const handleTranscribe = async () => {
    if (!auditData.audioUrl) {
      toast({
        title: 'No audio',
        description: 'Please upload an audio file first.',
        variant: 'destructive',
      });
      return;
    }

    setIsTranscribing(true);
    const start = performance.now();
    try {
      // Fetch the audio and convert to base64 (edge function expects base64, not URL)
      const audioResponse = await fetch(auditData.audioUrl);
      const audioBlob = await audioResponse.blob();
      const reader = new FileReader();
      const audioBase64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1] || result);
        };
        reader.onerror = () => reject(new Error('Failed to read audio file'));
        reader.readAsDataURL(audioBlob);
      });

      const { data, error } = await supabase.functions.invoke('transcribe-call', {
        body: { audio: audioBase64 },
      });

      const duration = Math.round(performance.now() - start);

      if (error) {
        logApiCall('transcribe-call', 'error', duration, error.message);
        throw error;
      }

      logApiCall('transcribe-call', 'success', duration);
      onUpdate({ transcript: data.transcript || data.text || '' });
      toast({
        title: 'Transcription complete',
        description: 'Audio has been transcribed successfully.',
      });
    } catch (error: any) {
      const duration = Math.round(performance.now() - start);
      logApiCall('transcribe-call', 'error', duration, error?.message);
      console.error('Transcription error:', error);
      toast({
        title: 'Transcription failed',
        description: parseEdgeFunctionError(error),
        variant: 'destructive',
      });
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!auditData.transcript) {
      toast({
        title: 'No transcript',
        description: 'Please transcribe the audio first.',
        variant: 'destructive',
      });
      return;
    }

    setIsAnalyzing(true);
    const start = performance.now();
    try {
      const { data, error } = await supabase.functions.invoke('analyze-call-quality', {
        body: { transcript: auditData.transcript },
      });

      const duration = Math.round(performance.now() - start);

      if (error) {
        logApiCall('analyze-call-quality', 'error', duration, error.message);
        throw error;
      }

      logApiCall('analyze-call-quality', 'success', duration);
      onUpdate({ analysis: data.analysis });
      toast({
        title: 'Analysis complete',
        description: 'Call quality analysis generated.',
      });
    } catch (error: any) {
      const duration = Math.round(performance.now() - start);
      logApiCall('analyze-call-quality', 'error', duration, error?.message);
      console.error('Analysis error:', error);
      toast({
        title: 'Analysis failed',
        description: parseEdgeFunctionError(error),
        variant: 'destructive',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFullAudit = async () => {
    if (!auditData.audioUrl) {
      toast({ title: 'No audio', description: 'Please upload an audio file first.', variant: 'destructive' });
      return;
    }
    if (!auditData.agentId) {
      toast({ title: 'No agent', description: 'Please select an agent first.', variant: 'destructive' });
      return;
    }

    setIsRunningPipeline(true);

    const { success, data, error } = await runTask(
      `Full AI Audit - ${auditData.agentName}`,
      'analysis',
      async (updateProgress) => {
        const pipelineStart = performance.now();
        setPipelineStep('Preparing audio...');
        updateProgress(5);

        // Fetch audio as base64
        const audioResponse = await fetch(auditData.audioUrl);
        const audioBlob = await audioResponse.blob();
        const reader = new FileReader();
        const audioBase64 = await new Promise<string>((resolve) => {
          reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1] || result);
          };
          reader.readAsDataURL(audioBlob);
        });

        setPipelineStep('Transcribing & Analyzing...');
        updateProgress(20);

        const { data: result, error: fnError } = await supabase.functions.invoke('full-call-audit', {
          body: {
            audioBase64,
            agentId: auditData.agentId,
            customerId: auditData.customerId,
            studentId: auditData.studentId,
            studentName: auditData.studentName,
            agentName: auditData.agentName,
          },
        });

        const duration = Math.round(performance.now() - pipelineStart);

        if (fnError) {
          logApiCall('full-call-audit', 'error', duration, fnError.message);
          throw fnError;
        }
        if (result?.error) {
          logApiCall('full-call-audit', 'error', duration, result.error);
          throw new Error(result.error);
        }

        logApiCall('full-call-audit', 'success', duration);
        updateProgress(100);
        setPipelineStep('');
        return result;
      }
    );

    setIsRunningPipeline(false);
    setPipelineStep('');

    if (success && data) {
      const result = data as any;
      onUpdate({
        transcript: result.transcript,
        analysis: result.analysis,
      });
      onFullAuditComplete?.(result);
      toast({
        title: 'Full AI Audit Complete',
        description: `Score: ${result.overallScore}%. All tabs auto-populated. Review before submitting.`,
      });
    } else {
      toast({ title: 'Audit failed', description: parseEdgeFunctionError(error), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Full AI Audit Button */}
      {isAIMode && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <Button
              className="w-full"
              size="lg"
              onClick={handleFullAudit}
              disabled={!auditData.audioUrl || !auditData.agentId || isRunningPipeline}
            >
              {isRunningPipeline ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {pipelineStep || 'Processing...'}
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 mr-2" />
                  Run Full AI Audit
                </>
              )}
            </Button>
            {isRunningPipeline && (
              <p className="text-xs text-muted-foreground text-center mt-2">
                Runs in background — you can navigate away
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {isAIMode ? (
                <ToggleRight className="h-5 w-5 text-primary" />
              ) : (
                <ToggleLeft className="h-5 w-5 text-muted-foreground" />
              )}
              <Label htmlFor="ai-mode" className="font-medium">
                {isAIMode ? 'AI Mode' : 'Manual Mode'}
              </Label>
            </div>
            <Switch
              id="ai-mode"
              checked={isAIMode}
              onCheckedChange={setIsAIMode}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {isAIMode
              ? 'Automatic transcription and AI-powered analysis'
              : 'Manual transcript input, no AI analysis'}
          </p>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Left Column: Upload & Selection */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Mic className="h-4 w-4" />
                Audio Upload
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AudioUploader
                existingUrl={auditData.audioUrl}
                onAudioUploaded={(url) => onUpdate({ audioUrl: url })}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Audit Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <AgentSelector
                value={auditData.agentId}
                onChange={(id, name) => onUpdate({ agentId: id, agentName: name })}
              />
              <StudentSelector
                value={auditData.studentId}
                studentName={auditData.studentName}
                customerId={auditData.customerId}
                onChange={(id, name, custId) =>
                  onUpdate({ studentId: id, studentName: name, customerId: custId })
                }
              />
            </CardContent>
          </Card>

          {/* Action Buttons */}
          {isAIMode && (
            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={handleTranscribe}
                disabled={!auditData.audioUrl || isTranscribing}
              >
                {isTranscribing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Transcribing...
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4 mr-2" />
                    Transcribe
                  </>
                )}
              </Button>
              <Button
                className="flex-1"
                variant="secondary"
                onClick={handleAnalyze}
                disabled={!auditData.transcript || isAnalyzing}
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4 mr-2" />
                    Analyze
                  </>
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Right Column: Transcript & Analysis */}
        <div className="space-y-6">
          <TranscriptDisplay
            transcript={auditData.transcript}
            onTranscriptChange={(text) => onUpdate({ transcript: text })}
            isEditable={!isAIMode || !!auditData.transcript}
          />
          
          {isAIMode && (
            <AIAnalysisReport analysis={auditData.analysis} isLoading={isAnalyzing} />
          )}
        </div>
      </div>
    </div>
  );
}

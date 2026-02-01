import { useState } from 'react';
import { Mic, Wand2, Loader2, ToggleLeft, ToggleRight } from 'lucide-react';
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
}

export function CallUploadTab({ auditData, onUpdate }: CallUploadTabProps) {
  const [isAIMode, setIsAIMode] = useState(true);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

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
    try {
      const { data, error } = await supabase.functions.invoke('transcribe-call', {
        body: { audio_url: auditData.audioUrl },
      });

      if (error) throw error;

      onUpdate({ transcript: data.transcript || data.text || '' });
      toast({
        title: 'Transcription complete',
        description: 'Audio has been transcribed successfully.',
      });
    } catch (error) {
      console.error('Transcription error:', error);
      toast({
        title: 'Transcription failed',
        description: 'Failed to transcribe audio. Please try again.',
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
    try {
      const { data, error } = await supabase.functions.invoke('analyze-call-quality', {
        body: { transcript: auditData.transcript },
      });

      if (error) throw error;

      onUpdate({ analysis: data.analysis });
      toast({
        title: 'Analysis complete',
        description: 'Call quality analysis generated.',
      });
    } catch (error) {
      console.error('Analysis error:', error);
      toast({
        title: 'Analysis failed',
        description: 'Failed to analyze transcript. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Toggle */}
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

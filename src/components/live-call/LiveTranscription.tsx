import { useEffect, useRef } from 'react';
import { MessageSquare, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';

interface LiveTranscriptionProps {
  isRecording: boolean;
  transcription: string;
  isLoading: boolean;
}

export function LiveTranscription({ isRecording, transcription, isLoading }: LiveTranscriptionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcription]);

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="h-4 w-4 text-primary" />
          Live Transcription
          {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          <div className="ml-auto">
            {transcription && (
              <TextToSpeechButton text={transcription} size="sm" />
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[300px] pr-4" ref={scrollRef}>
          {!isRecording && !transcription ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-8">
              <MessageSquare className="h-12 w-12 text-muted-foreground/30 mb-4" />
              <p className="text-muted-foreground">
                Start recording to see live transcription
              </p>
            </div>
          ) : transcription ? (
            <div className="space-y-2">
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {transcription}
              </p>
              {isRecording && (
                <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-1" />
              )}
            </div>
          ) : isRecording ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Listening...</span>
            </div>
          ) : null}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

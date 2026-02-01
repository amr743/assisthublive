import { Mic, MicOff, Pause, Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface AudioRecorderProps {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  onStart: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
  error: string | null;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function AudioRecorder({
  isRecording,
  isPaused,
  duration,
  onStart,
  onStop,
  onPause,
  onResume,
  error,
}: AudioRecorderProps) {
  return (
    <Card className={cn(
      "transition-all",
      isRecording && !isPaused && "border-red-500 bg-red-500/5"
    )}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Recording indicator */}
            <div className={cn(
              "h-10 w-10 rounded-full flex items-center justify-center transition-all",
              isRecording && !isPaused 
                ? "bg-red-500 animate-pulse" 
                : "bg-muted"
            )}>
              {isRecording ? (
                <Mic className={cn(
                  "h-5 w-5",
                  isPaused ? "text-muted-foreground" : "text-white"
                )} />
              ) : (
                <MicOff className="h-5 w-5 text-muted-foreground" />
              )}
            </div>

            {/* Status and duration */}
            <div>
              <p className="font-medium text-sm">
                {isRecording 
                  ? isPaused 
                    ? 'Paused' 
                    : 'Recording...'
                  : 'Ready to Record'
                }
              </p>
              <p className="text-2xl font-mono font-bold text-foreground">
                {formatDuration(duration)}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            {!isRecording ? (
              <Button 
                onClick={onStart}
                className="gap-2 bg-red-500 hover:bg-red-600"
              >
                <Mic className="h-4 w-4" />
                Start Recording
              </Button>
            ) : (
              <>
                {isPaused ? (
                  <Button 
                    variant="outline" 
                    size="icon"
                    onClick={onResume}
                  >
                    <Play className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button 
                    variant="outline" 
                    size="icon"
                    onClick={onPause}
                  >
                    <Pause className="h-4 w-4" />
                  </Button>
                )}
                <Button 
                  variant="destructive"
                  onClick={onStop}
                  className="gap-2"
                >
                  <Square className="h-4 w-4" />
                  End Call
                </Button>
              </>
            )}
          </div>
        </div>

        {error && (
          <p className="text-sm text-destructive mt-2">{error}</p>
        )}
      </CardContent>
    </Card>
  );
}

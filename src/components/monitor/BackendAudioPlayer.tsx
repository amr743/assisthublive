import { Volume2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMonitorAudio } from '@/contexts/MonitorAudioContext';

export function BackendAudioPlayer() {
  const { audioUrl, fileName, audioRef } = useMonitorAudio();
  const hasAudio = Boolean(audioUrl);

  return (
    <Card className="border-muted/60 bg-muted/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Volume2 className="h-4 w-4" />
          Backend Audio Player
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <audio
          ref={audioRef}
          className="w-full"
          controls
          preload="metadata"
          src={hasAudio ? audioUrl : undefined}
        />
        <p className="text-xs text-muted-foreground">
          {hasAudio ? `Now playing: ${fileName || 'Audio file'}` : 'Upload audio to enable playback controls.'}
        </p>
      </CardContent>
    </Card>
  );
}

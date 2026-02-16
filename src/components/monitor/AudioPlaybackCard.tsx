import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMonitorAudio } from '@/contexts/MonitorAudioContext';

export function AudioPlaybackCard() {
  const { audioUrl, fileName } = useMonitorAudio();

  if (!audioUrl) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Audio Player</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-muted-foreground truncate">{fileName || 'Uploaded recording'}</p>
        <audio key={audioUrl} controls preload="metadata" className="w-full">
          <source src={audioUrl} />
          Your browser does not support the audio element.
        </audio>
      </CardContent>
    </Card>
  );
}

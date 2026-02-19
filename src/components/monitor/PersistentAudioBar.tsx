import { Play, Pause, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMonitorAudio } from '@/contexts/MonitorAudioContext';

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function PersistentAudioBar() {
  const {
    audioSrc,
    fileName,
    isPlaying,
    currentTime,
    duration,
    volume,
    playbackRate,
    togglePlay,
    seek,
    setVolume,
    setPlaybackRate,
  } = useMonitorAudio();

  if (!audioSrc) return null;

  return (
    <div className="sticky top-0 z-30 bg-card border border-border rounded-lg p-3 mb-4 shadow-sm">
      <div className="flex items-center gap-3">
        {/* Play/Pause */}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0"
          onClick={togglePlay}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </Button>

        {/* File name */}
        <span className="text-xs font-medium text-muted-foreground truncate max-w-[120px] shrink-0">
          {fileName || 'Audio'}
        </span>

        {/* Time / Progress */}
        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
          {formatTime(currentTime)}
        </span>

        <div className="flex-1 min-w-0">
          <Slider
            value={[currentTime]}
            max={duration || 1}
            step={0.5}
            onValueChange={([v]) => seek(v)}
            className="cursor-pointer"
          />
        </div>

        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
          {formatTime(duration)}
        </span>

        {/* Speed */}
        <Select
          value={String(playbackRate)}
          onValueChange={(v) => setPlaybackRate(parseFloat(v))}
        >
          <SelectTrigger className="w-[68px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0.5">0.5×</SelectItem>
            <SelectItem value="0.75">0.75×</SelectItem>
            <SelectItem value="1">1×</SelectItem>
            <SelectItem value="1.25">1.25×</SelectItem>
            <SelectItem value="1.5">1.5×</SelectItem>
            <SelectItem value="2">2×</SelectItem>
          </SelectContent>
        </Select>

        {/* Volume */}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => setVolume(volume > 0 ? 0 : 1)}
        >
          {volume > 0 ? (
            <Volume2 className="h-3.5 w-3.5" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" />
          )}
        </Button>

        <div className="w-16 shrink-0">
          <Slider
            value={[volume]}
            max={1}
            step={0.05}
            onValueChange={([v]) => setVolume(v)}
          />
        </div>
      </div>
    </div>
  );
}

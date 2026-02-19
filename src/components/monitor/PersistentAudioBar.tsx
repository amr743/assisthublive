import { Play, Pause, Volume2, VolumeX, Loader2 } from 'lucide-react';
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
    audioUrl,
    fileName,
    status,
    durationSeconds,
    isPlaying,
    currentTime,
    duration,
    volume,
    playbackRate,
    errorMessage,
    togglePlay,
    seek,
    setVolume,
    setPlaybackRate,
    audioRef,
  } = useMonitorAudio();

  if (status === 'idle') return null;

  const isDisabled = status !== 'ready';
  const displayDuration = durationSeconds ?? duration;

  return (
    <div className="sticky top-0 z-30 bg-card border border-border rounded-lg p-3 mb-4 shadow-sm space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {status === 'processing' && (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Processing audio...</span>
            </>
          )}
          {status === 'error' && (
            <span className="text-destructive">{errorMessage || 'Audio processing failed'}</span>
          )}
          {status === 'ready' && <span>Ready for playback</span>}
        </div>
        <span className="text-xs text-muted-foreground truncate max-w-[200px]">{fileName || 'Audio'}</span>
      </div>

      <audio
        key={audioUrl || 'no-audio'}
        ref={audioRef}
        controls
        preload="metadata"
        src={audioUrl || undefined}
        className={`w-full ${isDisabled ? 'opacity-40 pointer-events-none' : ''}`}
      />

      <div className={`flex items-center gap-3 ${isDisabled ? 'opacity-40 pointer-events-none' : ''}`}>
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
        {/* Time / Progress */}
        <span className="text-xs text-muted-foreground tabular-nums shrink-0">{formatTime(currentTime)}</span>

        <div className="flex-1 min-w-0">
          <Slider
            value={[currentTime]}
            max={displayDuration || 1}
            step={0.5}
            onValueChange={([v]) => seek(v)}
            className="cursor-pointer"
          />
        </div>

        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
          {formatTime(displayDuration || 0)}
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

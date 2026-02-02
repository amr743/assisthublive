import { useState, useEffect } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const VOICES = [
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah', description: 'Female, Professional' },
  { id: 'nPczCjzI2devNBz1zQrb', name: 'Brian', description: 'Male, Professional' },
] as const;

const STORAGE_KEY = 'tts-voice-preference';
const DEFAULT_VOICE = VOICES[0].id;

export function useVoicePreference() {
  const [voiceId, setVoiceId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(STORAGE_KEY) || DEFAULT_VOICE;
    }
    return DEFAULT_VOICE;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, voiceId);
  }, [voiceId]);

  return { voiceId, setVoiceId };
}

interface VoiceSelectorProps {
  value: string;
  onChange: (voiceId: string) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function VoiceSelector({ value, onChange, disabled = false, compact = false }: VoiceSelectorProps) {
  const selectedVoice = VOICES.find(v => v.id === value) || VOICES[0];

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={compact ? 'w-[100px] h-8 text-xs' : 'w-[140px]'}>
        <SelectValue>
          {compact ? selectedVoice.name : `${selectedVoice.name} (${selectedVoice.description.split(',')[0]})`}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {VOICES.map((voice) => (
          <SelectItem key={voice.id} value={voice.id}>
            <div className="flex flex-col">
              <span className="font-medium">{voice.name}</span>
              <span className="text-xs text-muted-foreground">{voice.description}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export { VOICES, DEFAULT_VOICE };

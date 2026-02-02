import { cn } from '@/lib/utils';

type Availability = 'Available' | 'Busy' | 'DoNotDisturb' | 'Away' | 'Offline' | 'Unknown';

interface PresenceIndicatorProps {
  availability: Availability;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

const presenceConfig: Record<Availability, { color: string; label: string }> = {
  Available: { color: 'bg-green-500', label: 'Available' },
  Busy: { color: 'bg-red-500', label: 'Busy' },
  DoNotDisturb: { color: 'bg-red-700', label: 'Do Not Disturb' },
  Away: { color: 'bg-yellow-500', label: 'Away' },
  Offline: { color: 'bg-gray-400', label: 'Offline' },
  Unknown: { color: 'bg-gray-400', label: 'Unknown' },
};

const sizeClasses = {
  sm: 'h-2.5 w-2.5',
  md: 'h-3 w-3',
  lg: 'h-4 w-4',
};

export function PresenceIndicator({ availability, size = 'md', showLabel = false }: PresenceIndicatorProps) {
  const config = presenceConfig[availability] || presenceConfig.Unknown;
  
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          'rounded-full ring-2 ring-background',
          config.color,
          sizeClasses[size]
        )}
        aria-label={config.label}
      />
      {showLabel && (
        <span className="text-sm text-muted-foreground">{config.label}</span>
      )}
    </div>
  );
}

export function PresenceBadge({ availability }: { availability: Availability }) {
  const config = presenceConfig[availability] || presenceConfig.Unknown;
  
  return (
    <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-muted">
      <span className={cn('h-2 w-2 rounded-full', config.color)} />
      <span className="text-xs font-medium">{config.label}</span>
    </div>
  );
}

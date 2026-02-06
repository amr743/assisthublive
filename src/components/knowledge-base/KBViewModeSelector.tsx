import { Zap, GitBranch, GraduationCap, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ViewMode = 'quick-answer' | 'workflow' | 'learning' | 'analytics';

interface KBViewModeSelectorProps {
  activeMode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
  showAnalytics: boolean;
}

const MODES: { id: ViewMode; label: string; icon: React.ElementType; analyticsOnly?: boolean }[] = [
  { id: 'quick-answer', label: 'Quick Answer', icon: Zap },
  { id: 'workflow', label: 'Workflow', icon: GitBranch },
  { id: 'learning', label: 'Learning', icon: GraduationCap },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, analyticsOnly: true },
];

export function KBViewModeSelector({ activeMode, onModeChange, showAnalytics }: KBViewModeSelectorProps) {
  const visibleModes = MODES.filter(m => !m.analyticsOnly || showAnalytics);

  return (
    <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1">
      {visibleModes.map(mode => {
        const Icon = mode.icon;
        const isActive = activeMode === mode.id;
        return (
          <button
            key={mode.id}
            onClick={() => onModeChange(mode.id)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all',
              isActive
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}

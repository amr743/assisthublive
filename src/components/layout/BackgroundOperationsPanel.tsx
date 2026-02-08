import { useState } from 'react';
import { Activity, Check, X, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useBackgroundOperations, BackgroundOperation } from '@/hooks/useBackgroundOperations';

function OperationItem({ op }: { op: BackgroundOperation }) {
  const statusIcon = {
    running: <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />,
    completed: <Check className="h-3.5 w-3.5 text-green-500" />,
    failed: <X className="h-3.5 w-3.5 text-destructive" />,
    cancelled: <X className="h-3.5 w-3.5 text-muted-foreground" />,
  }[op.status];

  return (
    <div className="px-3 py-2 border-b border-border/50 last:border-0">
      <div className="flex items-center gap-2">
        {statusIcon}
        <span className="text-xs font-medium flex-1 truncate">{op.title}</span>
        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
          {op.type}
        </Badge>
      </div>
      {op.status === 'running' && (
        <Progress value={op.progress} className="h-1 mt-1.5" />
      )}
      {op.status === 'failed' && op.error && (
        <p className="text-[10px] text-destructive mt-1 truncate">{op.error}</p>
      )}
    </div>
  );
}

export function BackgroundOperationsPanel() {
  const { operations, hasRunningOperations, runningCount } = useBackgroundOperations();
  const [expanded, setExpanded] = useState(false);

  // Only show if there are operations
  const visibleOps = operations.filter(op => {
    if (op.status === 'running') return true;
    if (op.completedAt) {
      return new Date().getTime() - new Date(op.completedAt).getTime() < 60000;
    }
    return false;
  });

  if (visibleOps.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-72 bg-card border border-border rounded-lg shadow-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-3 py-2 bg-muted/50 hover:bg-muted transition-colors"
      >
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <span className="text-xs font-medium">
            {hasRunningOperations ? `${runningCount} running` : 'Operations'}
          </span>
          {hasRunningOperations && (
            <span className="flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
          )}
        </div>
        {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
      </button>

      {/* Operations list */}
      {expanded && (
        <div className="max-h-48 overflow-y-auto">
          {visibleOps.map(op => (
            <OperationItem key={op.id} op={op} />
          ))}
        </div>
      )}
    </div>
  );
}

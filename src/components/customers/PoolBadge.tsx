import { Badge } from '@/components/ui/badge';
import { computePoolCategory } from '@/lib/poolUtils';

const poolStyles: Record<string, string> = {
  M0: 'bg-green-500/10 text-green-600 border-green-500/30',
  M1: 'bg-blue-500/10 text-blue-600 border-blue-500/30',
  UPGRADE: 'bg-amber-500/10 text-amber-600 border-amber-500/30',
  PERIOD: 'bg-muted text-muted-foreground border-border',
};

export function PoolBadge({ registrationDate }: { registrationDate: string | null | undefined }) {
  const pool = computePoolCategory(registrationDate);
  if (pool === 'UNKNOWN') return <span className="text-muted-foreground">—</span>;
  return (
    <Badge variant="outline" className={`text-[10px] px-1.5 ${poolStyles[pool] || ''}`}>
      {pool}
    </Badge>
  );
}

import { Progress } from '@/components/ui/progress';
import { Heart, ShieldCheck, CheckCircle, Smile } from 'lucide-react';

interface CAREScoreCardProps {
  compassion: number;
  accountability: number;
  resolution: number;
  empathy: number;
  overall: number;
}

export function CAREScoreCard({ compassion, accountability, resolution, empathy, overall }: CAREScoreCardProps) {
  const metrics = [
    { label: 'Compassion', value: compassion, icon: Heart, color: 'text-chart-5' },
    { label: 'Accountability', value: accountability, icon: ShieldCheck, color: 'text-chart-1' },
    { label: 'Resolution', value: resolution, icon: CheckCircle, color: 'text-chart-3' },
    { label: 'Empathy', value: empathy, icon: Smile, color: 'text-chart-2' },
  ];

  return (
    <div className="stat-card">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-semibold text-foreground">CARE Framework Score</h3>
        <div className="flex items-center gap-2">
          <span className="text-3xl font-bold text-primary">{overall}</span>
          <span className="text-sm text-muted-foreground">/100</span>
        </div>
      </div>
      <div className="space-y-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <metric.icon className={`h-4 w-4 ${metric.color}`} />
                <span className="text-sm font-medium text-foreground">{metric.label}</span>
              </div>
              <span className="text-sm font-semibold text-foreground">{metric.value}%</span>
            </div>
            <Progress value={metric.value} className="h-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

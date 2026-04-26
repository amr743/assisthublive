import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Lock, Unlock, Target, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { KPIBreakdown, KPI_WEIGHTS, KPI_TARGETS, KPITargetConfig, DEFAULT_KPI_CONFIG } from '@/lib/kpiCalculations';

interface WeightedKPIScoreCardProps {
  breakdown: KPIBreakdown;
  agentName?: string;
  compact?: boolean;
  config?: KPITargetConfig;
}

const getScoreColor = (pct: number) => {
  if (pct >= 90) return 'text-emerald-500';
  if (pct >= 70) return 'text-amber-500';
  return 'text-destructive';
};

const getProgressColor = (pct: number) => {
  if (pct >= 90) return 'bg-emerald-500';
  if (pct >= 70) return 'bg-amber-500';
  return 'bg-destructive';
};

export function WeightedKPIScoreCard({ breakdown, agentName, compact = false, config }: WeightedKPIScoreCardProps) {
  const c = config || DEFAULT_KPI_CONFIG;
  const kpiItems = [
    {
      label: 'Interviews Conducted',
      weight: `${(c.iurWeight * 100).toFixed(0)}%`,
      target: `${c.iurTarget}%`,
      actual: `${breakdown.iurActual.toFixed(1)}%`,
      achievement: breakdown.iurAchievement,
      weighted: breakdown.iurWeighted,
    },
    {
      label: 'Quality Score',
      weight: `${(c.sopWeight * 100).toFixed(0)}%`,
      target: `${c.sopTarget}%`,
      actual: `${breakdown.sopActual.toFixed(1)}%`,
      achievement: breakdown.sopAchievement,
      weighted: breakdown.sopWeighted,
    },
    {
      label: 'Offers Made',
      weight: `${(c.classWeight * 100).toFixed(0)}%`,
      target: `${c.classTarget}%`,
      actual: `${breakdown.classActual.toFixed(1)}%`,
      achievement: breakdown.classAchievement,
      weighted: breakdown.classWeighted,
    },
    {
      label: 'Hires Closed',
      weight: `${(c.referralWeight * 100).toFixed(0)}%`,
      target: `${c.referralTarget}%`,
      actual: `${breakdown.referralActual.toFixed(1)}%`,
      achievement: breakdown.referralAchievement,
      weighted: breakdown.referralWeighted,
    },
  ];

  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <div className={cn("text-lg font-bold", getScoreColor(breakdown.finalScore))}>
          {breakdown.finalScore.toFixed(1)}%
        </div>
        {!breakdown.qualityGatewayPassed && (
          <Badge variant="outline" className="text-destructive border-destructive/30 text-xs">
            <Lock className="h-3 w-3 mr-1" />
            Q: {breakdown.qualityScore.toFixed(0)}%
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4" />
              Weighted KPI Score
              {agentName && <span className="text-muted-foreground font-normal">— {agentName}</span>}
            </CardTitle>
            <CardDescription>Performance score based on weighted KPI categories</CardDescription>
          </div>
          <div className="text-right">
            <div className={cn("text-3xl font-bold", getScoreColor(breakdown.finalScore))}>
              {breakdown.finalScore.toFixed(1)}%
            </div>
            {breakdown.rawScore !== breakdown.finalScore && (
              <div className="text-xs text-muted-foreground">
                Raw: {breakdown.rawScore.toFixed(1)}%
              </div>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* KPI Breakdown */}
        <div className="space-y-3">
          {kpiItems.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs font-mono px-1.5">
                    {item.weight}
                  </Badge>
                  <span className="font-medium">{item.label}</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-muted-foreground">Target: {item.target}</span>
                  <span className="font-medium">{item.actual}</span>
                  <span className={cn("font-bold", getScoreColor(item.achievement))}>
                    {item.achievement.toFixed(0)}%
                  </span>
                  <span className="text-muted-foreground">→ {item.weighted.toFixed(1)}</span>
                </div>
              </div>
              <Progress 
                value={item.achievement} 
                className="h-1.5"
              />
            </div>
          ))}
        </div>

        {/* Quality Gateway */}
        <div className={cn(
          "flex items-center justify-between p-3 rounded-lg border",
          breakdown.qualityGatewayPassed 
            ? "bg-emerald-500/5 border-emerald-500/20" 
            : "bg-destructive/5 border-destructive/20"
        )}>
          <div className="flex items-center gap-2">
            {breakdown.qualityGatewayPassed ? (
              <Unlock className="h-4 w-4 text-emerald-500" />
            ) : (
              <Lock className="h-4 w-4 text-destructive" />
            )}
            <span className="text-sm font-medium">
              Quality Gateway {breakdown.qualityGatewayPassed ? 'Passed' : 'Not Met'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Benchmark: {c.qualityGateway}%
            </span>
            <span className={cn("text-sm font-bold", 
              breakdown.qualityGatewayPassed ? "text-emerald-500" : "text-destructive"
            )}>
              {breakdown.qualityScore.toFixed(0)}%
            </span>
          </div>
        </div>

        {!breakdown.qualityGatewayPassed && (
          <p className="text-xs text-muted-foreground">
            Quality score is below {c.qualityGateway}%. Final KPI is reduced by {((1 - breakdown.qualityScore / c.qualityGateway) * 100).toFixed(0)}%.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

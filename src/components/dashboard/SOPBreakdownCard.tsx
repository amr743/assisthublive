import { Target, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface SOPMetric {
  name: string;
  total: number;
  onTimePct: number;
}

interface SOPBreakdownCardProps {
  sops: SOPMetric[];
  sopTotalScore: number;
  avgOnTimePct: number;
  totalSOPs: number;
}

// SOP Total Score Calculation Formula
// SOP Total = (First Call Score * 50%) + (2-Warning SOP Score * 50%)
// Where 2-Warning SOP = Average of (Absence SOP + Class Interruption SOP)
// Scoring multipliers:
// - If B < 85%: Score = B * 0.6
// - If 85% <= B < 100%: Score = B
// - If B = 100%: Score = B * 1.1
export function calculateSOPTotalScore(firstCallPct: number, absencePct: number, classInterruptionPct: number): number {
  const getMultipliedScore = (pct: number): number => {
    if (pct < 85) return pct * 0.6;
    if (pct === 100) return pct * 1.1;
    return pct;
  };

  const firstCallScore = getMultipliedScore(firstCallPct);
  const absenceScore = getMultipliedScore(absencePct);
  const classInterruptionScore = getMultipliedScore(classInterruptionPct);
  
  // 2-Warning SOP is average of absence and class interruption
  const twoWarningScore = (absenceScore + classInterruptionScore) / 2;
  
  // Final SOP Total = 50% first call + 50% 2-warning
  const sopTotal = (firstCallScore * 0.5) + (twoWarningScore * 0.5);
  
  return Math.round(sopTotal * 100) / 100;
}

export function SOPBreakdownCard({ sops, sopTotalScore, avgOnTimePct, totalSOPs }: SOPBreakdownCardProps) {
  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-emerald-500';
    if (score >= 85) return 'text-primary';
    if (score >= 75) return 'text-amber-500';
    return 'text-destructive';
  };

  const getProgressColor = (score: number) => {
    if (score >= 90) return 'bg-emerald-500';
    if (score >= 85) return 'bg-primary';
    if (score >= 75) return 'bg-amber-500';
    return 'bg-destructive';
  };

  const getTrend = (score: number) => {
    if (score >= 85) return <TrendingUp className="h-3 w-3 text-emerald-500" />;
    if (score < 75) return <TrendingDown className="h-3 w-3 text-destructive" />;
    return null;
  };

  // Calculate the actual SOP total score using the formula
  const firstCall = sops.find(s => s.name.toLowerCase().includes('first'))?.onTimePct || 0;
  const absence = sops.find(s => s.name.toLowerCase().includes('absence'))?.onTimePct || 0;
  const classInterruption = sops.find(s => s.name.toLowerCase().includes('interruption') || s.name.toLowerCase().includes('ci'))?.onTimePct || 0;
  
  const calculatedTotalScore = calculateSOPTotalScore(firstCall, absence, classInterruption);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              SOP Performance Breakdown
            </CardTitle>
            <CardDescription>First Call, Absence Warning, and Class Interruption SOPs</CardDescription>
          </div>
          <div className="text-right">
            <div className={cn("text-2xl font-bold", getScoreColor(calculatedTotalScore))}>
              {calculatedTotalScore}%
            </div>
            <span className="text-xs text-muted-foreground">SOP Total Score</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-3">
          {sops.map((sop) => (
            <div key={sop.name} className="p-4 rounded-lg border bg-card hover:shadow-sm transition-shadow">
              <div className="flex justify-between items-start mb-2">
                <span className="text-sm font-medium">{sop.name}</span>
                <div className="flex items-center gap-1">
                  <span className={cn("text-lg font-bold", getScoreColor(sop.onTimePct))}>
                    {sop.onTimePct}%
                  </span>
                  {getTrend(sop.onTimePct)}
                </div>
              </div>
              <div className="relative">
                <Progress value={sop.onTimePct} className="h-2" />
                <div 
                  className={cn("absolute inset-y-0 left-0 h-2 rounded-full transition-all", getProgressColor(sop.onTimePct))}
                  style={{ width: `${sop.onTimePct}%` }}
                />
              </div>
              <div className="flex justify-between items-center mt-2">
                <p className="text-xs text-muted-foreground">{sop.total} total SOPs</p>
                {sop.onTimePct < 85 && (
                  <span className="flex items-center gap-1 text-xs text-amber-500">
                    <AlertTriangle className="h-3 w-3" />
                    Below target
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* SOP Formula Explanation */}
        <div className="mt-4 p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
          <strong>SOP Total Calculation:</strong> (First Call × 50%) + (2-Warning SOP × 50%)
          <br />
          <span className="opacity-80">
            Where 2-Warning SOP = Average of (Absence + Class Interruption). 
            Scores below 85% are multiplied by 0.6, 100% scores get 1.1x bonus.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

import { CheckCircle2, XCircle, ArrowRight, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface CARESequenceAnalysis {
  sequence_followed: boolean;
  sequence_detected: string[];
  sequence_breaks: string[];
  solution_before_care: boolean;
  score_impact: number;
}

interface CARESequenceDisplayProps {
  analysis: CARESequenceAnalysis;
}

const CARE_STEPS = [
  { key: 'confirm', label: 'Confirm', description: 'Confirm customer emotion/concern' },
  { key: 'acknowledge', label: 'Acknowledge', description: 'Acknowledge impact on customer' },
  { key: 'reassure', label: 'Reassure', description: 'Reassure customer of support' },
  { key: 'explain', label: 'Explain', description: 'Explain the solution' },
];

export function CARESequenceDisplay({ analysis }: CARESequenceDisplayProps) {
  const detectedSteps = analysis.sequence_detected || [];
  
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            CARE Sequence Analysis
          </CardTitle>
          <Badge 
            variant={analysis.sequence_followed ? 'default' : 'destructive'}
            className={cn(
              analysis.sequence_followed 
                ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                : 'bg-red-500/10 text-red-600 border-red-500/20'
            )}
          >
            {analysis.score_impact > 0 ? '+' : ''}{analysis.score_impact} pts
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* CARE Sequence Timeline */}
        <div className="flex items-center justify-between gap-2">
          {CARE_STEPS.map((step, index) => {
            const isDetected = detectedSteps.includes(step.key);
            const stepIndex = detectedSteps.indexOf(step.key);
            const isInOrder = stepIndex === index || (stepIndex === -1 && !isDetected);
            
            return (
              <div key={step.key} className="flex items-center flex-1">
                <div className="flex flex-col items-center flex-1">
                  <div 
                    className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all',
                      isDetected && isInOrder
                        ? 'bg-green-500/10 border-green-500 text-green-600'
                        : isDetected && !isInOrder
                        ? 'bg-yellow-500/10 border-yellow-500 text-yellow-600'
                        : 'bg-muted border-muted-foreground/30 text-muted-foreground'
                    )}
                  >
                    {isDetected ? (
                      isInOrder ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <AlertTriangle className="w-5 h-5" />
                      )
                    ) : (
                      <XCircle className="w-5 h-5" />
                    )}
                  </div>
                  <span className={cn(
                    'text-xs font-medium mt-1.5 text-center',
                    isDetected ? 'text-foreground' : 'text-muted-foreground'
                  )}>
                    {step.label}
                  </span>
                </div>
                {index < CARE_STEPS.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-muted-foreground/50 mx-1" />
                )}
              </div>
            );
          })}
        </div>

        {/* Warning: Solution Before CARE */}
        {analysis.solution_before_care && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-600">Solution Given Before CARE</p>
              <p className="text-xs text-red-600/80 mt-0.5">
                Agent offered a solution before completing the CARE sequence. This resulted in a -4 point deduction.
              </p>
            </div>
          </div>
        )}

        {/* Sequence Breaks */}
        {analysis.sequence_breaks && analysis.sequence_breaks.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">Sequence Issues:</p>
            {analysis.sequence_breaks.map((breakItem, index) => (
              <div key={index} className="flex items-start gap-2 text-xs text-muted-foreground">
                <span className="text-yellow-600">•</span>
                <span>{breakItem}</span>
              </div>
            ))}
          </div>
        )}

        {/* Success Message */}
        {analysis.sequence_followed && !analysis.solution_before_care && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
            <CheckCircle2 className="w-4 h-4 text-green-600" />
            <p className="text-sm text-green-600">CARE sequence followed correctly (+4 points)</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

import { AlertTriangle, CheckCircle2, Flag } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface CoachingAutoFlagsData {
  low_empathy_signals: boolean;
  below_3_discovery_questions: boolean;
  care_sequence_violation: boolean;
  missing_ownership: boolean;
  sla_breach_detected: boolean;
  flags_summary: string[];
}

interface CoachingAutoFlagsProps {
  flags: CoachingAutoFlagsData;
}

const FLAG_DEFINITIONS = [
  { 
    key: 'care_sequence_violation', 
    label: 'CARE Sequence Violation',
    description: 'Agent offered solution before completing CARE sequence',
    priority: 'high'
  },
  { 
    key: 'below_3_discovery_questions', 
    label: 'Insufficient Discovery',
    description: 'Less than 3 discovery questions asked before proposing solution',
    priority: 'high'
  },
  { 
    key: 'missing_ownership', 
    label: 'Missing Ownership',
    description: 'Agent did not state owner or timeline for resolution',
    priority: 'medium'
  },
  { 
    key: 'low_empathy_signals', 
    label: 'Low Empathy Signals',
    description: 'Less than 2 empathy signals detected in the call',
    priority: 'medium'
  },
  { 
    key: 'sla_breach_detected', 
    label: 'SLA Breach',
    description: 'One or more SLA requirements were not met',
    priority: 'high'
  },
];

export function CoachingAutoFlags({ flags }: CoachingAutoFlagsProps) {
  const activeFlags = FLAG_DEFINITIONS.filter(
    def => flags[def.key as keyof CoachingAutoFlagsData] === true
  );
  
  const hasHighPriority = activeFlags.some(f => f.priority === 'high');
  const hasMediumPriority = activeFlags.some(f => f.priority === 'medium');

  if (activeFlags.length === 0) {
    return (
      <Card className="bg-green-500/5 border-green-500/20">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-green-600" />
            <div>
              <p className="font-medium text-green-700">No Coaching Flags</p>
              <p className="text-sm text-green-600/80">Agent met all key quality criteria</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(
      hasHighPriority 
        ? 'bg-red-500/5 border-red-500/20' 
        : 'bg-yellow-500/5 border-yellow-500/20'
    )}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className={cn(
            'text-base flex items-center gap-2',
            hasHighPriority ? 'text-red-700' : 'text-yellow-700'
          )}>
            <AlertTriangle className="h-4 w-4" />
            Coaching Flags Detected
          </CardTitle>
          <Badge 
            variant="outline" 
            className={cn(
              'text-xs',
              hasHighPriority 
                ? 'text-red-600 border-red-500/30' 
                : 'text-yellow-600 border-yellow-500/30'
            )}
          >
            {activeFlags.length} flag{activeFlags.length > 1 ? 's' : ''}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {activeFlags.map((flag) => (
          <div 
            key={flag.key}
            className={cn(
              'flex items-start gap-3 p-3 rounded-lg border',
              flag.priority === 'high' 
                ? 'bg-red-500/10 border-red-500/30' 
                : 'bg-yellow-500/10 border-yellow-500/30'
            )}
          >
            <Flag className={cn(
              'w-4 h-4 mt-0.5',
              flag.priority === 'high' ? 'text-red-600' : 'text-yellow-600'
            )} />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className={cn(
                  'text-sm font-medium',
                  flag.priority === 'high' ? 'text-red-700' : 'text-yellow-700'
                )}>
                  {flag.label}
                </p>
                <Badge 
                  variant="outline" 
                  className={cn(
                    'text-xs uppercase',
                    flag.priority === 'high' 
                      ? 'text-red-600 border-red-500/30' 
                      : 'text-yellow-600 border-yellow-500/30'
                  )}
                >
                  {flag.priority}
                </Badge>
              </div>
              <p className={cn(
                'text-xs mt-0.5',
                flag.priority === 'high' ? 'text-red-600/80' : 'text-yellow-600/80'
              )}>
                {flag.description}
              </p>
            </div>
          </div>
        ))}

        {/* Custom Flag Summaries */}
        {flags.flags_summary && flags.flags_summary.length > 0 && (
          <div className="pt-2 border-t border-border/50">
            <p className="text-xs font-medium text-muted-foreground mb-2">Additional Notes:</p>
            {flags.flags_summary.map((summary, index) => (
              <p key={index} className="text-xs text-muted-foreground">• {summary}</p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

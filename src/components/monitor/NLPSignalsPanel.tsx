import { MessageSquare, Heart, Shield, HelpCircle, CheckSquare, HandHeart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface NLPSignals {
  empathy?: string[];
  ownership?: string[];
  discovery?: string[];
  reassurance?: string[];
  verified_info?: string[];
  willingness?: string[];
}

interface NLPSignalsPanelProps {
  signals: NLPSignals;
}

const SIGNAL_CATEGORIES = [
  { 
    key: 'empathy', 
    label: 'Empathy', 
    icon: Heart, 
    color: 'text-pink-600',
    bgColor: 'bg-pink-500/10',
    borderColor: 'border-pink-500/20'
  },
  { 
    key: 'ownership', 
    label: 'Ownership', 
    icon: Shield, 
    color: 'text-blue-600',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/20'
  },
  { 
    key: 'discovery', 
    label: 'Discovery', 
    icon: HelpCircle, 
    color: 'text-purple-600',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/20'
  },
  { 
    key: 'reassurance', 
    label: 'Reassurance', 
    icon: HandHeart, 
    color: 'text-green-600',
    bgColor: 'bg-green-500/10',
    borderColor: 'border-green-500/20'
  },
  { 
    key: 'verified_info', 
    label: 'Verified Info', 
    icon: CheckSquare, 
    color: 'text-orange-600',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/20'
  },
  { 
    key: 'willingness', 
    label: 'Willingness', 
    icon: MessageSquare, 
    color: 'text-cyan-600',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/20'
  },
];

export function NLPSignalsPanel({ signals }: NLPSignalsPanelProps) {
  const totalSignals = Object.values(signals).reduce((sum, arr) => sum + (arr?.length || 0), 0);
  
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            NLP Signals Detected
          </CardTitle>
          <Badge variant="outline" className="text-xs">
            {totalSignals} signals
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3">
          {SIGNAL_CATEGORIES.map(({ key, label, icon: Icon, color, bgColor, borderColor }) => {
            const categorySignals = signals[key as keyof NLPSignals] || [];
            const hasSignals = categorySignals.length > 0;
            
            return (
              <div 
                key={key}
                className={cn(
                  'p-3 rounded-lg border transition-all',
                  hasSignals ? `${bgColor} ${borderColor}` : 'bg-muted/30 border-muted'
                )}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Icon className={cn('w-4 h-4', hasSignals ? color : 'text-muted-foreground')} />
                  <span className={cn(
                    'text-sm font-medium',
                    hasSignals ? 'text-foreground' : 'text-muted-foreground'
                  )}>
                    {label}
                  </span>
                  <Badge 
                    variant="outline" 
                    className={cn(
                      'text-xs ml-auto',
                      hasSignals ? `${color} ${borderColor}` : 'text-muted-foreground'
                    )}
                  >
                    {categorySignals.length}
                  </Badge>
                </div>
                
                {hasSignals ? (
                  <div className="flex flex-wrap gap-1.5">
                    {categorySignals.map((signal, index) => (
                      <span 
                        key={index}
                        className="text-xs px-2 py-1 rounded-full bg-background/80 border border-border/50 truncate max-w-[200px]"
                        title={signal}
                      >
                        "{signal}"
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No signals detected</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="pt-2 border-t">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Total Signals Detected</span>
            <span className="font-medium">{totalSignals}</span>
          </div>
          {signals.empathy && signals.empathy.length < 2 && (
            <p className="text-xs text-yellow-600 mt-2">
              ⚠️ Low empathy signals detected (target: ≥2 per call)
            </p>
          )}
          {signals.discovery && signals.discovery.length < 3 && (
            <p className="text-xs text-yellow-600 mt-1">
              ⚠️ Below 3 discovery questions detected
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

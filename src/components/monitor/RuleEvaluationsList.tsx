import { CheckCircle2, XCircle, ChevronDown, ChevronRight, BookOpen } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface RuleEvaluation {
  rule_code: string;
  rule_name: string;
  rule_type: 'soft_skill' | 'common_concern' | 'sla';
  passed: boolean;
  points_awarded: number;
  points_deducted: number;
  evidence: string;
}

interface RuleEvaluationsListProps {
  evaluations: RuleEvaluation[];
}

const RULE_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  soft_skill: { label: 'Soft Skill', color: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  common_concern: { label: 'Common Concern', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  sla: { label: 'SLA', color: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
};

export function RuleEvaluationsList({ evaluations }: RuleEvaluationsListProps) {
  const [expandedRules, setExpandedRules] = useState<Set<string>>(new Set());

  const toggleRule = (ruleCode: string) => {
    const newExpanded = new Set(expandedRules);
    if (newExpanded.has(ruleCode)) {
      newExpanded.delete(ruleCode);
    } else {
      newExpanded.add(ruleCode);
    }
    setExpandedRules(newExpanded);
  };

  const passedCount = evaluations.filter(e => e.passed).length;
  const totalPoints = evaluations.reduce((sum, e) => sum + e.points_awarded - e.points_deducted, 0);

  // Group by rule type
  const groupedEvaluations = evaluations.reduce((groups, evaluation) => {
    const type = evaluation.rule_type;
    if (!groups[type]) groups[type] = [];
    groups[type].push(evaluation);
    return groups;
  }, {} as Record<string, RuleEvaluation[]>);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Rule Evaluations
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {passedCount}/{evaluations.length} passed
            </Badge>
            <Badge 
              className={cn(
                'text-xs',
                totalPoints >= 0 
                  ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                  : 'bg-red-500/10 text-red-600 border-red-500/20'
              )}
            >
              {totalPoints >= 0 ? '+' : ''}{totalPoints} pts
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {Object.entries(groupedEvaluations).map(([ruleType, rules]) => (
          <div key={ruleType} className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge 
                variant="outline" 
                className={cn('text-xs', RULE_TYPE_LABELS[ruleType]?.color)}
              >
                {RULE_TYPE_LABELS[ruleType]?.label || ruleType}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {rules.filter(r => r.passed).length}/{rules.length} passed
              </span>
            </div>
            
            {rules.map((evaluation) => (
              <Collapsible 
                key={evaluation.rule_code}
                open={expandedRules.has(evaluation.rule_code)}
                onOpenChange={() => toggleRule(evaluation.rule_code)}
              >
                <CollapsibleTrigger className="w-full">
                  <div 
                    className={cn(
                      'flex items-center justify-between p-3 rounded-lg border transition-colors hover:bg-muted/50',
                      evaluation.passed 
                        ? 'bg-green-500/5 border-green-500/20' 
                        : 'bg-red-500/5 border-red-500/20'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      {evaluation.passed ? (
                        <CheckCircle2 className="w-5 h-5 text-green-600" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600" />
                      )}
                      <div className="text-left">
                        <p className="text-sm font-medium">{evaluation.rule_name}</p>
                        <p className="text-xs text-muted-foreground">{evaluation.rule_code}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {evaluation.points_awarded > 0 && (
                        <Badge className="bg-green-500/10 text-green-600 border-green-500/20 text-xs">
                          +{evaluation.points_awarded}
                        </Badge>
                      )}
                      {evaluation.points_deducted > 0 && (
                        <Badge className="bg-red-500/10 text-red-600 border-red-500/20 text-xs">
                          -{evaluation.points_deducted}
                        </Badge>
                      )}
                      {expandedRules.has(evaluation.rule_code) ? (
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="mt-2 p-3 rounded-lg bg-muted/30 border border-muted">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Evidence:</p>
                    <p className="text-sm italic">"{evaluation.evidence || 'No evidence recorded'}"</p>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        ))}

        {evaluations.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No rule evaluations available
          </p>
        )}
      </CardContent>
    </Card>
  );
}

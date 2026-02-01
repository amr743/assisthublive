import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface SoftSkillRule {
  passed: boolean;
  evidence?: string;
  score: number;
  question_count?: number;
  questions_asked?: string[];
  alignment_confirmed?: boolean;
  type_used?: string;
  appropriate?: boolean;
  found?: boolean;
  owner_stated?: boolean;
  timeline_stated?: boolean;
  offer?: boolean;
  demonstrate?: boolean;
  confirm?: boolean;
  order_correct?: boolean;
  steps_detected?: string[];
  skipped_steps?: string[];
  attempted?: boolean;
  flow_followed?: boolean;
  opt_out_respected?: boolean;
  objection_raised?: boolean;
  handled_correctly?: boolean;
}

interface SoftSkillsRulesData {
  care_discipline?: SoftSkillRule;
  empathy_vs_sympathy?: SoftSkillRule;
  discovery_rule_of_3?: SoftSkillRule;
  ownership_signals?: SoftSkillRule;
  willingness_checklist?: SoftSkillRule;
  call_flow_order?: SoftSkillRule;
  referral_transition?: SoftSkillRule;
  fixed_schedule_handling?: SoftSkillRule;
}

interface SoftSkillsRulesDisplayProps {
  rules: SoftSkillsRulesData;
}

const RULE_INFO = {
  care_discipline: {
    name: 'CARE Sequence',
    code: 'SS-CARE',
    description: 'Confirm → Acknowledge → Reassure → Explain sequence'
  },
  empathy_vs_sympathy: {
    name: 'Empathy vs Sympathy',
    code: 'SS-ESA',
    description: 'Use empathy, avoid sympathy/pity, apology when accountable'
  },
  discovery_rule_of_3: {
    name: 'Discovery Rule of 3',
    code: 'SS-DISC',
    description: 'Ask ≥3 discovery questions before proposing solution'
  },
  ownership_signals: {
    name: 'Ownership Signals',
    code: 'SS-OWN',
    description: 'State owner, timeline, and log in remark'
  },
  willingness_checklist: {
    name: 'Willingness to Help',
    code: 'SS-WTH',
    description: 'Offer → Demonstrate → Confirm checklist'
  },
  call_flow_order: {
    name: 'Call Flow Order',
    code: 'SS-FLOW',
    description: 'Greeting → Discovery → Solve → App → Referral → Wrap'
  },
  referral_transition: {
    name: 'Referral Transition',
    code: 'SS-RTS',
    description: 'Pain Point → Benefit Frame → CTA with opt-out'
  },
  fixed_schedule_handling: {
    name: 'Fixed Schedule Handling',
    code: 'SS-FIX',
    description: 'Value framing with habit, momentum, outcomes'
  },
};

export function SoftSkillsRulesDisplay({ rules }: SoftSkillsRulesDisplayProps) {
  const totalScore = Object.values(rules).reduce((sum, rule) => sum + (rule?.score || 0), 0);
  const passedCount = Object.values(rules).filter(rule => rule?.passed).length;
  const totalRules = Object.keys(rules).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Soft Skills Rules (v2.2)</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {passedCount}/{totalRules} passed
            </Badge>
            <Badge 
              className={cn(
                'text-xs',
                totalScore >= 0 
                  ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                  : 'bg-red-500/10 text-red-600 border-red-500/20'
              )}
            >
              {totalScore >= 0 ? '+' : ''}{totalScore} pts
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <TooltipProvider>
          {Object.entries(rules).map(([key, rule]) => {
            if (!rule) return null;
            const info = RULE_INFO[key as keyof typeof RULE_INFO];
            if (!info) return null;

            return (
              <div 
                key={key}
                className={cn(
                  'flex items-center justify-between p-3 rounded-lg border',
                  rule.passed 
                    ? 'bg-green-500/5 border-green-500/20' 
                    : 'bg-red-500/5 border-red-500/20'
                )}
              >
                <div className="flex items-center gap-3">
                  {rule.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{info.name}</p>
                      <Badge variant="outline" className="text-xs">
                        {info.code}
                      </Badge>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="w-3.5 h-3.5 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-[200px]">{info.description}</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                    {rule.evidence && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[300px]">
                        "{rule.evidence}"
                      </p>
                    )}
                    {/* Special details for specific rules */}
                    {key === 'discovery_rule_of_3' && rule.question_count !== undefined && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {rule.question_count} questions asked
                        {rule.alignment_confirmed && ' • Alignment confirmed'}
                      </p>
                    )}
                    {key === 'willingness_checklist' && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Offer: {rule.offer ? '✓' : '✗'} • 
                        Demo: {rule.demonstrate ? '✓' : '✗'} • 
                        Confirm: {rule.confirm ? '✓' : '✗'}
                      </p>
                    )}
                    {key === 'call_flow_order' && rule.skipped_steps && rule.skipped_steps.length > 0 && (
                      <p className="text-xs text-red-600 mt-0.5">
                        Skipped: {rule.skipped_steps.join(', ')}
                      </p>
                    )}
                  </div>
                </div>
                <Badge 
                  className={cn(
                    'text-xs',
                    rule.score >= 0 
                      ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                      : 'bg-red-500/10 text-red-600 border-red-500/20'
                  )}
                >
                  {rule.score >= 0 ? '+' : ''}{rule.score}
                </Badge>
              </div>
            );
          })}
        </TooltipProvider>
      </CardContent>
    </Card>
  );
}

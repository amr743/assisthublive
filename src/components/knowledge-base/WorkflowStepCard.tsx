import { Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

interface WorkflowStep {
  id: string;
  step_number: number;
  title: string;
  description: string;
  sla_minutes: number | null;
  escalation_rule: string | null;
  required_fields: any;
}

interface WorkflowStepCardProps {
  step: WorkflowStep;
  isLast: boolean;
}

export function WorkflowStepCard({ step, isLast }: WorkflowStepCardProps) {
  const requiredFields = Array.isArray(step.required_fields) ? step.required_fields : [];

  return (
    <div className="flex gap-3">
      {/* Step number connector */}
      <div className="flex flex-col items-center">
        <div className="h-8 w-8 rounded-full bg-primary/10 border-2 border-primary flex items-center justify-center text-xs font-bold text-primary">
          {step.step_number}
        </div>
        {!isLast && <div className="w-0.5 flex-1 bg-border mt-1" />}
      </div>

      {/* Step content */}
      <Card className="flex-1 mb-3 shadow-sm">
        <CardContent className="p-4">
          <h4 className="font-medium text-sm text-foreground">{step.title}</h4>
          <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{step.description}</p>
          
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {step.sla_minutes && (
              <Badge variant="outline" className="text-[10px] gap-1">
                <Clock className="h-2.5 w-2.5" />
                SLA: {step.sla_minutes}min
              </Badge>
            )}
            {step.escalation_rule && (
              <Badge variant="destructive" className="text-[10px] gap-1">
                <AlertTriangle className="h-2.5 w-2.5" />
                {step.escalation_rule}
              </Badge>
            )}
          </div>

          {requiredFields.length > 0 && (
            <div className="mt-3 pt-2 border-t border-border">
              <p className="text-[10px] text-muted-foreground font-medium mb-1">Required Fields:</p>
              <div className="flex flex-wrap gap-1">
                {requiredFields.map((field: string, i: number) => (
                  <Badge key={i} variant="secondary" className="text-[10px]">
                    <CheckCircle2 className="h-2 w-2 mr-0.5" />
                    {field}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

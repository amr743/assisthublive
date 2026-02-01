import { Clock, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface SLAFlag {
  rule_code: string;
  status: 'compliant' | 'breach' | 'not_applicable';
  breach_type: 'hard' | 'soft' | null;
  time_delta: number | null;
  penalty: number;
}

interface SLAComplianceData {
  flags: SLAFlag[];
  total_penalty: number;
  process_compliance_capped: boolean;
}

interface SLAComplianceCardProps {
  compliance: SLAComplianceData;
}

const SLA_RULE_NAMES: Record<string, string> = {
  'WA_FU_30MIN': 'WhatsApp Follow-up (30 min)',
  'REMARK_15MIN': 'Remark Entry (15 min)',
  'SOP_CALL_10MIN': 'SOP Consecutive Calls (10 min)',
  'FINAL_CALL_24HR': 'Final Call Attempt (24 hrs)',
  'ESCALATION_30MIN': 'CC Escalation (30 min)',
  'CS_EMAIL_24HR': 'CS Email Escalation (24 hrs)',
  'IT_ESCALATION_24HR': 'IT Escalation (24 hrs)',
  'FIRST_CONTACT_SAME_DAY': 'First Contact (Same Day)',
  'WA_RECAP_30MIN': 'WA Recap (30 min)',
  'TROUBLESHOOT_30MIN': 'Troubleshooting Cycle (30 min)',
  'RETENTION_SAME_CALL': 'Retention Attempt (Same Call)',
  'MONTHLY_BUCKET_DAY2': 'Monthly Bucket Call (Day 2)',
};

export function SLAComplianceCard({ compliance }: SLAComplianceCardProps) {
  const breaches = compliance.flags.filter(f => f.status === 'breach');
  const hardBreaches = breaches.filter(f => f.breach_type === 'hard');
  const softBreaches = breaches.filter(f => f.breach_type === 'soft');
  const compliantCount = compliance.flags.filter(f => f.status === 'compliant').length;
  
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4" />
            SLA Compliance
          </CardTitle>
          <div className="flex items-center gap-2">
            {compliance.total_penalty > 0 && (
              <Badge variant="destructive" className="bg-red-500/10 text-red-600 border-red-500/20">
                -{compliance.total_penalty} pts
              </Badge>
            )}
            {compliance.total_penalty === 0 && (
              <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                All Clear
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center p-2 rounded-lg bg-green-500/10">
            <p className="text-lg font-bold text-green-600">{compliantCount}</p>
            <p className="text-xs text-green-600/80">Compliant</p>
          </div>
          <div className="text-center p-2 rounded-lg bg-yellow-500/10">
            <p className="text-lg font-bold text-yellow-600">{softBreaches.length}</p>
            <p className="text-xs text-yellow-600/80">Soft Breach</p>
          </div>
          <div className="text-center p-2 rounded-lg bg-red-500/10">
            <p className="text-lg font-bold text-red-600">{hardBreaches.length}</p>
            <p className="text-xs text-red-600/80">Hard Breach</p>
          </div>
        </div>

        {/* Cap Warning */}
        {compliance.process_compliance_capped && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-600">Process Compliance Capped</p>
              <p className="text-xs text-red-600/80 mt-0.5">
                Due to 2+ hard SLA breaches, Process Compliance is capped at 15/30 points.
              </p>
            </div>
          </div>
        )}

        {/* SLA Flags List */}
        {compliance.flags.length > 0 && (
          <div className="space-y-2">
            {compliance.flags.map((flag, index) => (
              <div 
                key={index}
                className={cn(
                  'flex items-center justify-between p-2 rounded-lg border',
                  flag.status === 'compliant' && 'bg-green-500/5 border-green-500/20',
                  flag.status === 'breach' && flag.breach_type === 'hard' && 'bg-red-500/5 border-red-500/20',
                  flag.status === 'breach' && flag.breach_type === 'soft' && 'bg-yellow-500/5 border-yellow-500/20',
                  flag.status === 'not_applicable' && 'bg-muted/50 border-muted'
                )}
              >
                <div className="flex items-center gap-2">
                  {flag.status === 'compliant' && (
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  )}
                  {flag.status === 'breach' && flag.breach_type === 'hard' && (
                    <XCircle className="w-4 h-4 text-red-600" />
                  )}
                  {flag.status === 'breach' && flag.breach_type === 'soft' && (
                    <AlertTriangle className="w-4 h-4 text-yellow-600" />
                  )}
                  {flag.status === 'not_applicable' && (
                    <div className="w-4 h-4 rounded-full bg-muted-foreground/30" />
                  )}
                  <span className={cn(
                    'text-sm',
                    flag.status === 'not_applicable' && 'text-muted-foreground'
                  )}>
                    {SLA_RULE_NAMES[flag.rule_code] || flag.rule_code}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {flag.time_delta !== null && flag.status === 'breach' && (
                    <span className="text-xs text-muted-foreground">
                      +{flag.time_delta} min late
                    </span>
                  )}
                  {flag.penalty > 0 && (
                    <Badge variant="outline" className="text-xs text-red-600 border-red-500/30">
                      -{flag.penalty}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {compliance.flags.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            No SLA data available for this call
          </p>
        )}
      </CardContent>
    </Card>
  );
}

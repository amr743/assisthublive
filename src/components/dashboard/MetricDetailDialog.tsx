import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { calculateSOPTotalScore } from './SOPBreakdownCard';
import { useAuth } from '@/contexts/AuthContext';
import * as XLSX from 'xlsx';

export interface DPRRecord {
  agent_crm_name: string;
  total_leads: number;
  class_1_plus_pct: number;
  class_8_plus_pct: number;
  class_12_plus_pct: number;
  referral_leads_target: number;
  referral_leads_achieved: number;
  referral_paid_target: number;
  referral_paid_achieved: number;
  sop_first_call_total: number;
  sop_first_call_pct: number;
  sop_absence_total: number;
  sop_absence_pct: number;
  sop_class_interruption_total: number;
  sop_class_interruption_pct: number;
  sop_total_score: number;
  iur_achievement_pct?: number;
  quality_score?: number;
  // Extended fields
  class_0_pct?: number;
  class_2_plus_pct?: number;
  class_3_plus_pct?: number;
  class_4_plus_pct?: number;
  class_5_plus_pct?: number;
  class_6_plus_pct?: number;
  class_7_plus_pct?: number;
  class_9_plus_pct?: number;
  class_10_plus_pct?: number;
  class_11_plus_pct?: number;
  // Extended SOP
  sop_iur_feedback_total?: number;
  sop_iur_feedback_pct?: number;
  sop_iur_invitation_total?: number;
  sop_iur_invitation_pct?: number;
  sop_monthly_1_7_total?: number;
  sop_monthly_1_7_pct?: number;
  sop_monthly_8_11_total?: number;
  sop_monthly_8_11_pct?: number;
  sop_monthly_12_plus_total?: number;
  sop_monthly_12_plus_pct?: number;
  sop_total_count?: number;
  sop_avg_ontime_pct?: number;
  sop_rank_in_team?: number;
  // Referral gaps
  referral_leads_gap?: number;
  referral_paid_gap?: number;
  // New referral fields
  referral_submissions?: number;
  referral_show_up?: number;
  referral_paid_count?: number;
  // IUR details
  iur_total_students?: number;
  iur_booked_students?: number;
  iur_booked_rate?: number;
  iur_attended_students?: number;
  iur_attended_rate?: number;
  iur_coverage_rate?: number;
  iur_total_classes?: number;
  iur_booked_classes?: number;
  iur_class_booked_rate?: number;
  iur_attended_classes?: number;
  iur_class_attended_rate?: number;
  iur_absent_classes?: number;
  iur_class_coverage_rate?: number;
}

export type MetricType = 'sop' | 'class_consumption' | 'referrals' | 'iur';

interface MetricDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: MetricType;
  data: DPRRecord[];
}

const getScoreColor = (score: number, target: number = 80) => {
  if (score >= target) return 'text-emerald-500';
  if (score >= target * 0.85) return 'text-amber-500';
  return 'text-destructive';
};

function pct(v?: number): string {
  return v !== undefined && v !== null ? `${Number(v).toFixed(1)}%` : '-';
}

function num(v?: number): string {
  return v !== undefined && v !== null ? String(Math.round(Number(v))) : '-';
}

// ========== Exported Inline Table Components ==========

export function ClassConsumptionTable({ data }: { data: DPRRecord[] }) {
  return (
    <div className="space-y-3">
      <ScrollArea className="w-full">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-background z-10">Agent</TableHead>
              <TableHead className="text-center">Total Leads</TableHead>
              <TableHead className="text-center">0</TableHead>
              <TableHead className="text-center">≥1%</TableHead>
              <TableHead className="text-center">≥2%</TableHead>
              <TableHead className="text-center">≥3%</TableHead>
              <TableHead className="text-center">≥4%</TableHead>
              <TableHead className="text-center">≥5%</TableHead>
              <TableHead className="text-center">≥6%</TableHead>
              <TableHead className="text-center">≥7%</TableHead>
              <TableHead className="text-center">≥8%</TableHead>
              <TableHead className="text-center">≥9%</TableHead>
              <TableHead className="text-center">≥10%</TableHead>
              <TableHead className="text-center">≥11%</TableHead>
              <TableHead className="text-center">≥12%</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((d, i) => (
              <TableRow key={i}>
                <TableCell className="sticky left-0 bg-background z-10 font-medium text-amber-500">{d.agent_crm_name}</TableCell>
                <TableCell className="text-center font-medium">{d.total_leads}</TableCell>
                <TableCell className="text-center">{pct(d.class_0_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_1_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_2_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_3_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_4_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_5_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_6_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_7_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_8_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_9_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_10_plus_pct)}</TableCell>
                <TableCell className="text-center">{pct(d.class_11_plus_pct)}</TableCell>
                <TableCell className={cn("text-center font-bold", getScoreColor(Number(d.class_12_plus_pct), 73))}>
                  {pct(d.class_12_plus_pct)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}

export function SOPTable({ data }: { data: DPRRecord[] }) {
  return (
    <div className="space-y-3">
      <ScrollArea className="w-full">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-background z-10">Agent</TableHead>
              <TableHead className="text-center">First Call</TableHead>
              <TableHead className="text-center">FC %</TableHead>
              <TableHead className="text-center">IUR Feedback</TableHead>
              <TableHead className="text-center">IUR FB %</TableHead>
              <TableHead className="text-center">IUR Invitation</TableHead>
              <TableHead className="text-center">IUR Inv %</TableHead>
              <TableHead className="text-center">MS 1-7</TableHead>
              <TableHead className="text-center">MS 1-7 %</TableHead>
              <TableHead className="text-center">MS 8-11</TableHead>
              <TableHead className="text-center">MS 8-11 %</TableHead>
              <TableHead className="text-center">MS 12+</TableHead>
              <TableHead className="text-center">MS 12+ %</TableHead>
              <TableHead className="text-center">Absence</TableHead>
              <TableHead className="text-center">Abs %</TableHead>
              <TableHead className="text-center">CI</TableHead>
              <TableHead className="text-center">CI %</TableHead>
              <TableHead className="text-center">Total SOPs</TableHead>
              <TableHead className="text-center">Avg On-Time %</TableHead>
              <TableHead className="text-center">Rank</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((d, i) => (
              <TableRow key={i}>
                <TableCell className="sticky left-0 bg-background z-10 font-medium text-amber-500">{d.agent_crm_name}</TableCell>
                <TableCell className="text-center">{num(d.sop_first_call_total)}</TableCell>
                <TableCell className={cn("text-center font-medium", getScoreColor(d.sop_first_call_pct, 85))}>{pct(d.sop_first_call_pct)}</TableCell>
                <TableCell className="text-center">{num(d.sop_iur_feedback_total)}</TableCell>
                <TableCell className={cn("text-center", getScoreColor(d.sop_iur_feedback_pct || 0, 85))}>{pct(d.sop_iur_feedback_pct)}</TableCell>
                <TableCell className="text-center">{num(d.sop_iur_invitation_total)}</TableCell>
                <TableCell className={cn("text-center", getScoreColor(d.sop_iur_invitation_pct || 0, 85))}>{pct(d.sop_iur_invitation_pct)}</TableCell>
                <TableCell className="text-center">{num(d.sop_monthly_1_7_total)}</TableCell>
                <TableCell className={cn("text-center", getScoreColor(d.sop_monthly_1_7_pct || 0, 85))}>{pct(d.sop_monthly_1_7_pct)}</TableCell>
                <TableCell className="text-center">{num(d.sop_monthly_8_11_total)}</TableCell>
                <TableCell className={cn("text-center", getScoreColor(d.sop_monthly_8_11_pct || 0, 85))}>{pct(d.sop_monthly_8_11_pct)}</TableCell>
                <TableCell className="text-center">{num(d.sop_monthly_12_plus_total)}</TableCell>
                <TableCell className={cn("text-center", getScoreColor(d.sop_monthly_12_plus_pct || 0, 85))}>{pct(d.sop_monthly_12_plus_pct)}</TableCell>
                <TableCell className="text-center">{num(d.sop_absence_total)}</TableCell>
                <TableCell className={cn("text-center font-medium", getScoreColor(d.sop_absence_pct, 85))}>{pct(d.sop_absence_pct)}</TableCell>
                <TableCell className="text-center">{num(d.sop_class_interruption_total)}</TableCell>
                <TableCell className={cn("text-center font-medium", getScoreColor(d.sop_class_interruption_pct, 85))}>{pct(d.sop_class_interruption_pct)}</TableCell>
                <TableCell className="text-center font-bold">{num(d.sop_total_count)}</TableCell>
                <TableCell className={cn("text-center font-bold", getScoreColor(d.sop_avg_ontime_pct || 0, 85))}>{pct(d.sop_avg_ontime_pct)}</TableCell>
                <TableCell className="text-center font-bold">{d.sop_rank_in_team || '-'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}

export function ReferralsTable({ data }: { data: DPRRecord[] }) {
  const { role } = useAuth();
  // Detect if new referral format is available
  const hasNewFormat = data.some(d => (d.referral_submissions ?? 0) > 0);
  const canExport = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality', 'lnd_management'].includes(role);

  const handleExportReferral = () => {
    const rows = data.map(d => {
      const submissions = d.referral_submissions || 0;
      const showUp = d.referral_show_up || 0;
      const paid = d.referral_paid_count || 0;
      const showUpRate = submissions > 0 ? ((showUp / submissions) * 100) : 0;
      const convRate = submissions > 0 ? ((paid / submissions) * 100) : 0;
      return {
        'Agent': d.agent_crm_name,
        'Submissions': submissions,
        'Show Up': showUp,
        'Paid': paid,
        'Show Up Rate (%)': Number(showUpRate.toFixed(1)),
        'Conversion Rate (%)': Number(convRate.toFixed(1)),
      };
    });

    // Add totals row
    const totals = rows.reduce((acc, r) => ({
      submissions: acc.submissions + (r['Submissions'] || 0),
      showUp: acc.showUp + (r['Show Up'] || 0),
      paid: acc.paid + (r['Paid'] || 0),
    }), { submissions: 0, showUp: 0, paid: 0 });

    rows.push({
      'Agent': 'TOTAL',
      'Submissions': totals.submissions,
      'Show Up': totals.showUp,
      'Paid': totals.paid,
      'Show Up Rate (%)': totals.submissions > 0 ? Number(((totals.showUp / totals.submissions) * 100).toFixed(1)) : 0,
      'Conversion Rate (%)': totals.submissions > 0 ? Number(((totals.paid / totals.submissions) * 100).toFixed(1)) : 0,
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Referral Report');
    const dateStr = new Date().toISOString().split('T')[0];
    XLSX.writeFile(wb, `Referral_Report_${dateStr}.xlsx`);
  };

  if (hasNewFormat) {
    return (
      <div className="space-y-3">
        {canExport && (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={handleExportReferral}>
              <Download className="h-4 w-4 mr-2" />
              Export Referral Report
            </Button>
          </div>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Agent</TableHead>
              <TableHead className="text-center">Submissions</TableHead>
              <TableHead className="text-center">Show Up</TableHead>
              <TableHead className="text-center">Paid</TableHead>
              <TableHead className="text-center">Show Up Rate</TableHead>
              <TableHead className="text-center">Conversion Rate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((d, i) => {
              const submissions = d.referral_submissions || 0;
              const showUp = d.referral_show_up || 0;
              const paid = d.referral_paid_count || 0;
              const showUpRate = submissions > 0 ? (showUp / submissions) * 100 : 0;
              const convRate = submissions > 0 ? (paid / submissions) * 100 : 0;
              return (
                <TableRow key={i}>
                  <TableCell className="font-medium text-amber-500">{d.agent_crm_name}</TableCell>
                  <TableCell className="text-center font-medium">{submissions}</TableCell>
                  <TableCell className="text-center font-medium">{showUp}</TableCell>
                  <TableCell className="text-center font-medium">{paid}</TableCell>
                  <TableCell className={cn("text-center font-medium", getScoreColor(showUpRate, 50))}>
                    {showUpRate.toFixed(1)}%
                  </TableCell>
                  <TableCell className={cn("text-center font-bold", getScoreColor(convRate, 30))}>
                    {convRate.toFixed(1)}%
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    );
  }

  // Legacy format fallback
  return (
    <div className="space-y-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Agent</TableHead>
            <TableHead className="text-center">Leads Target</TableHead>
            <TableHead className="text-center">Paid Target</TableHead>
            <TableHead className="text-center">Leads Ach.</TableHead>
            <TableHead className="text-center">Paid Ach.</TableHead>
            <TableHead className="text-center">Leads Gap</TableHead>
            <TableHead className="text-center">Paid Gap</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((d, i) => {
            const leadsGap = d.referral_leads_gap ?? (d.referral_leads_achieved - d.referral_leads_target);
            const paidGap = d.referral_paid_gap ?? (d.referral_paid_achieved - d.referral_paid_target);
            return (
              <TableRow key={i}>
                <TableCell className="font-medium text-amber-500">{d.agent_crm_name}</TableCell>
                <TableCell className="text-center">{d.referral_leads_target}</TableCell>
                <TableCell className="text-center">{d.referral_paid_target}</TableCell>
                <TableCell className="text-center font-medium">{d.referral_leads_achieved}</TableCell>
                <TableCell className="text-center font-medium">{d.referral_paid_achieved}</TableCell>
                <TableCell className={cn("text-center font-medium", leadsGap >= 0 ? 'text-emerald-500' : 'text-destructive')}>
                  {leadsGap >= 0 ? `+${leadsGap}` : leadsGap}
                </TableCell>
                <TableCell className={cn("text-center font-medium", paidGap >= 0 ? 'text-emerald-500' : 'text-destructive')}>
                  {paidGap >= 0 ? `+${paidGap}` : paidGap}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export function IURTable({ data }: { data: DPRRecord[] }) {
  return (
    <div className="space-y-3">
      <ScrollArea className="w-full">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-background z-10">Agent</TableHead>
              <TableHead className="text-center">Total Students</TableHead>
              <TableHead className="text-center">Booked Students</TableHead>
              <TableHead className="text-center">Booked Rate</TableHead>
              <TableHead className="text-center">Attended Students</TableHead>
              <TableHead className="text-center">Attended Rate</TableHead>
              <TableHead className="text-center">Coverage Rate</TableHead>
              <TableHead className="text-center">Total Classes</TableHead>
              <TableHead className="text-center">Booked Classes</TableHead>
              <TableHead className="text-center">Class Booked Rate</TableHead>
              <TableHead className="text-center">Attended Classes</TableHead>
              <TableHead className="text-center">Class Attended Rate</TableHead>
              <TableHead className="text-center">Absent Classes</TableHead>
              <TableHead className="text-center font-bold">Class Coverage Rate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((d, i) => (
              <TableRow key={i}>
                <TableCell className="sticky left-0 bg-background z-10 font-medium text-amber-500">{d.agent_crm_name}</TableCell>
                <TableCell className="text-center">{num(d.iur_total_students)}</TableCell>
                <TableCell className="text-center">{num(d.iur_booked_students)}</TableCell>
                <TableCell className="text-center">{pct(d.iur_booked_rate)}</TableCell>
                <TableCell className="text-center">{num(d.iur_attended_students)}</TableCell>
                <TableCell className="text-center">{pct(d.iur_attended_rate)}</TableCell>
                <TableCell className="text-center">{pct(d.iur_coverage_rate)}</TableCell>
                <TableCell className="text-center">{num(d.iur_total_classes)}</TableCell>
                <TableCell className="text-center">{num(d.iur_booked_classes)}</TableCell>
                <TableCell className="text-center">{pct(d.iur_class_booked_rate)}</TableCell>
                <TableCell className="text-center">{num(d.iur_attended_classes)}</TableCell>
                <TableCell className="text-center">{pct(d.iur_class_attended_rate)}</TableCell>
                <TableCell className="text-center">{num(d.iur_absent_classes)}</TableCell>
                <TableCell className={cn("text-center font-bold", getScoreColor(d.iur_class_coverage_rate || d.iur_achievement_pct || 0, 40))}>
                  {pct(d.iur_class_coverage_rate || d.iur_achievement_pct)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}

// ========== Dialog Wrapper ==========

const TITLES: Record<MetricType, string> = {
  sop: 'SOP Performance Breakdown',
  class_consumption: 'Class Consumption Breakdown',
  referrals: 'Referral Performance Breakdown',
  iur: 'IUR Achievement Breakdown',
};

const DESCRIPTIONS: Record<MetricType, string> = {
  sop: 'Full SOP categories per agent matching the uploaded report format',
  class_consumption: 'Total leads and all class consumption brackets per agent',
  referrals: 'Referral leads & paid targets, achievements, and gaps',
  iur: 'IUR students, classes, booking rates, and class coverage rate',
};

export function MetricDetailDialog({ open, onOpenChange, type, data }: MetricDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{TITLES[type]}</DialogTitle>
          <DialogDescription>{DESCRIPTIONS[type]}</DialogDescription>
        </DialogHeader>
        {type === 'sop' && <SOPTable data={data} />}
        {type === 'class_consumption' && <ClassConsumptionTable data={data} />}
        {type === 'referrals' && <ReferralsTable data={data} />}
        {type === 'iur' && <IURTable data={data} />}
      </DialogContent>
    </Dialog>
  );
}

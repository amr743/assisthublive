import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { calculateSOPTotalScore } from './SOPBreakdownCard';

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
}

type MetricType = 'sop' | 'class_consumption' | 'referrals';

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

function avg(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function sum(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0);
}

function SOPTable({ data }: { data: DPRRecord[] }) {
  const rows = data.map(d => {
    const fcOnTime = Math.round(d.sop_first_call_total * (d.sop_first_call_pct / 100));
    const absOnTime = Math.round(d.sop_absence_total * (d.sop_absence_pct / 100));
    const ciOnTime = Math.round(d.sop_class_interruption_total * (d.sop_class_interruption_pct / 100));
    const sopTotal = calculateSOPTotalScore(d.sop_first_call_pct, d.sop_absence_pct, d.sop_class_interruption_pct);
    return { ...d, fcOnTime, absOnTime, ciOnTime, sopTotal };
  });

  const avgFC = avg(rows.map(r => r.sop_first_call_pct));
  const avgAbs = avg(rows.map(r => r.sop_absence_pct));
  const avgCI = avg(rows.map(r => r.sop_class_interruption_pct));
  const avgSOP = avg(rows.map(r => r.sopTotal));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3 text-sm">
        <Badge variant="outline">Avg First Call: <span className={cn("ml-1 font-bold", getScoreColor(avgFC, 85))}>{avgFC.toFixed(1)}%</span></Badge>
        <Badge variant="outline">Avg Absence: <span className={cn("ml-1 font-bold", getScoreColor(avgAbs, 85))}>{avgAbs.toFixed(1)}%</span></Badge>
        <Badge variant="outline">Avg CI: <span className={cn("ml-1 font-bold", getScoreColor(avgCI, 85))}>{avgCI.toFixed(1)}%</span></Badge>
        <Badge variant="outline">Avg SOP Total: <span className={cn("ml-1 font-bold", getScoreColor(avgSOP, 85))}>{avgSOP.toFixed(1)}%</span></Badge>
      </div>
      <ScrollArea className="w-full">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-background z-10">Agent</TableHead>
              <TableHead className="text-center">FC Total</TableHead>
              <TableHead className="text-center">FC On-Time</TableHead>
              <TableHead className="text-center">FC %</TableHead>
              <TableHead className="text-center">Abs Total</TableHead>
              <TableHead className="text-center">Abs On-Time</TableHead>
              <TableHead className="text-center">Abs %</TableHead>
              <TableHead className="text-center">CI Total</TableHead>
              <TableHead className="text-center">CI On-Time</TableHead>
              <TableHead className="text-center">CI %</TableHead>
              <TableHead className="text-center">SOP Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell className="sticky left-0 bg-background z-10 font-medium text-amber-500">{r.agent_crm_name}</TableCell>
                <TableCell className="text-center">{r.sop_first_call_total}</TableCell>
                <TableCell className="text-center">{r.fcOnTime}</TableCell>
                <TableCell className={cn("text-center font-medium", getScoreColor(r.sop_first_call_pct, 85))}>{r.sop_first_call_pct.toFixed(1)}%</TableCell>
                <TableCell className="text-center">{r.sop_absence_total}</TableCell>
                <TableCell className="text-center">{r.absOnTime}</TableCell>
                <TableCell className={cn("text-center font-medium", getScoreColor(r.sop_absence_pct, 85))}>{r.sop_absence_pct.toFixed(1)}%</TableCell>
                <TableCell className="text-center">{r.sop_class_interruption_total}</TableCell>
                <TableCell className="text-center">{r.ciOnTime}</TableCell>
                <TableCell className={cn("text-center font-medium", getScoreColor(r.sop_class_interruption_pct, 85))}>{r.sop_class_interruption_pct.toFixed(1)}%</TableCell>
                <TableCell className={cn("text-center font-bold", getScoreColor(r.sopTotal, 85))}>{r.sopTotal.toFixed(1)}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
      <div className="p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
        <strong>Formula:</strong> SOP Total = (First Call Score × 50%) + (2-Warning SOP × 50%).
        2-Warning SOP = Avg(Absence + CI). Below 85% → ×0.6 | 100% → ×1.1
      </div>
    </div>
  );
}

function ClassConsumptionTable({ data }: { data: DPRRecord[] }) {
  const avgLeads = avg(data.map(d => d.total_leads));
  const avg1 = avg(data.map(d => d.class_1_plus_pct));
  const avg8 = avg(data.map(d => d.class_8_plus_pct));
  const avg12 = avg(data.map(d => d.class_12_plus_pct));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3 text-sm">
        <Badge variant="outline">Avg Leads: <span className="ml-1 font-bold">{avgLeads.toFixed(0)}</span></Badge>
        <Badge variant="outline">Avg ≥1%: <span className="ml-1 font-bold">{avg1.toFixed(1)}%</span></Badge>
        <Badge variant="outline">Avg ≥8%: <span className="ml-1 font-bold">{avg8.toFixed(1)}%</span></Badge>
        <Badge variant="outline">Avg ≥12%: <span className={cn("ml-1 font-bold", getScoreColor(avg12, 50))}>{avg12.toFixed(1)}%</span></Badge>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Agent</TableHead>
            <TableHead className="text-center">Total Leads</TableHead>
            <TableHead className="text-center">≥1 Class %</TableHead>
            <TableHead className="text-center">≥8 Classes %</TableHead>
            <TableHead className="text-center">≥12 Classes %</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((d, i) => (
            <TableRow key={i}>
              <TableCell className="font-medium text-amber-500">{d.agent_crm_name}</TableCell>
              <TableCell className="text-center">{d.total_leads}</TableCell>
              <TableCell className="text-center">{Number(d.class_1_plus_pct).toFixed(1)}%</TableCell>
              <TableCell className="text-center">{Number(d.class_8_plus_pct).toFixed(1)}%</TableCell>
              <TableCell className={cn("text-center font-medium", getScoreColor(Number(d.class_12_plus_pct), 50))}>{Number(d.class_12_plus_pct).toFixed(1)}%</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ReferralsTable({ data }: { data: DPRRecord[] }) {
  const totalLeadsTarget = sum(data.map(d => d.referral_leads_target));
  const totalLeadsAchieved = sum(data.map(d => d.referral_leads_achieved));
  const totalPaidTarget = sum(data.map(d => d.referral_paid_target));
  const totalPaidAchieved = sum(data.map(d => d.referral_paid_achieved));
  const totalLeads = sum(data.map(d => d.total_leads));
  const overallConv = totalLeads > 0 ? (totalPaidAchieved / totalLeads) * 100 : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3 text-sm">
        <Badge variant="outline">Leads Achieved: <span className="ml-1 font-bold">{totalLeadsAchieved}/{totalLeadsTarget}</span></Badge>
        <Badge variant="outline">Paid Achieved: <span className="ml-1 font-bold">{totalPaidAchieved}/{totalPaidTarget}</span></Badge>
        <Badge variant="outline">Conversion Rate: <span className="ml-1 font-bold">{overallConv.toFixed(1)}%</span></Badge>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Agent</TableHead>
            <TableHead className="text-center">Leads Target</TableHead>
            <TableHead className="text-center">Leads Achieved</TableHead>
            <TableHead className="text-center">Paid Target</TableHead>
            <TableHead className="text-center">Paid Achieved</TableHead>
            <TableHead className="text-center">Conv. Rate</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((d, i) => {
            const conv = d.total_leads > 0 ? (d.referral_paid_achieved / d.total_leads) * 100 : 0;
            return (
              <TableRow key={i}>
                <TableCell className="font-medium text-amber-500">{d.agent_crm_name}</TableCell>
                <TableCell className="text-center">{d.referral_leads_target}</TableCell>
                <TableCell className="text-center">{d.referral_leads_achieved}</TableCell>
                <TableCell className="text-center">{d.referral_paid_target}</TableCell>
                <TableCell className="text-center">{d.referral_paid_achieved}</TableCell>
                <TableCell className={cn("text-center font-medium", conv >= 50 ? 'text-emerald-500' : 'text-muted-foreground')}>{conv.toFixed(1)}%</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <div className="p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
        <strong>Conversion Rate:</strong> Referral Paid Achieved ÷ Total Leads × 100
      </div>
    </div>
  );
}

const TITLES: Record<MetricType, string> = {
  sop: 'SOP Performance Breakdown',
  class_consumption: 'Class Consumption Breakdown',
  referrals: 'Referral Performance Breakdown',
};

const DESCRIPTIONS: Record<MetricType, string> = {
  sop: 'First Call, Absence, and Class Interruption SOP details per agent',
  class_consumption: 'Total leads and class consumption brackets per agent',
  referrals: 'Referral leads & paid targets, achievements, and conversion rates',
};

export function MetricDetailDialog({ open, onOpenChange, type, data }: MetricDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{TITLES[type]}</DialogTitle>
          <DialogDescription>{DESCRIPTIONS[type]}</DialogDescription>
        </DialogHeader>
        {type === 'sop' && <SOPTable data={data} />}
        {type === 'class_consumption' && <ClassConsumptionTable data={data} />}
        {type === 'referrals' && <ReferralsTable data={data} />}
      </DialogContent>
    </Dialog>
  );
}

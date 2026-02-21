import { useState } from 'react';
import { FileSpreadsheet, Presentation, Download, Loader2, ChevronDown, FileText, Target, Users, ClipboardCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface ExportReportsPanelProps {
  className?: string;
}

type ReportType = 'class_consumption' | 'referrals' | 'conformance' | 'utilization' | 'productivity';
type AnalysisType = 'swot' | 'tows' | 'pdca' | 'dmaic' | 'root_cause';

const APPROVED_EXPORT_ROLES = ['team_leader', 'operation_manager', 'business_line_manager', 'admin'];
const PRODUCTIVE_STATUSES = new Set(['available', 'coaching', 'management_activity']);
const AUX_STATUSES = new Set(['break_15', 'lunch_60', 'unavailable']);

export function ExportReportsPanel({ className }: ExportReportsPanelProps) {
  const { role } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  const [isPPTDialogOpen, setIsPPTDialogOpen] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisType>('swot');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('month');
  const [fromDate, setFromDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 6);
    return date.toISOString().split('T')[0];
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0]);

  const canExport = APPROVED_EXPORT_ROLES.includes(role);
  if (!canExport) return null;

  const handleExcelExport = async (reportType: ReportType) => {
    setIsExporting(true);
    try {
      let data: Record<string, string | number>[] = [];
      let filename = '';
      let headers: string[] = [];

      switch (reportType) {
        case 'conformance': {
          filename = 'Conformance_Report';
          headers = ['User', 'Tasks Total', 'Tasks Completed', 'Tasks On Time', 'Tasks Rescheduled', 'Conformance %'];

          const { data: tasksData, error } = await supabase
            .from('game_plan_tasks')
            .select('user_id, status, is_overdue, rolled_from_date, created_at')
            .gte('created_at', `${fromDate}T00:00:00`)
            .lte('created_at', `${toDate}T23:59:59`);
          if (error) throw error;

          const userIds = Array.from(new Set((tasksData || []).map(t => t.user_id)));
          const { data: profileData } = await supabase
            .from('profiles_public')
            .select('user_id, name')
            .in('user_id', userIds);

          const userNames = new Map((profileData || []).map(p => [p.user_id, p.name || p.user_id]));
          const byUser = new Map<string, { total: number; completed: number; onTime: number; rescheduled: number }>();

          for (const task of tasksData || []) {
            const existing = byUser.get(task.user_id) || { total: 0, completed: 0, onTime: 0, rescheduled: 0 };
            existing.total += 1;
            if (task.status === 'completed') {
              existing.completed += 1;
              if (!task.is_overdue) existing.onTime += 1;
            }
            if (task.rolled_from_date) existing.rescheduled += 1;
            byUser.set(task.user_id, existing);
          }

          data = Array.from(byUser.entries()).map(([userId, row]) => ({
            user: userNames.get(userId) || userId,
            tasks_total: row.total,
            tasks_completed: row.completed,
            tasks_on_time: row.onTime,
            tasks_rescheduled: row.rescheduled,
            conformance_pct: row.total > 0 ? Math.round((row.completed / row.total) * 100) : 0,
          }));
          break;
        }

        case 'utilization': {
          filename = 'Utilization_Report';
          headers = ['User', 'Tracked Minutes', 'Productive Minutes', 'Aux Minutes', 'Utilization %'];

          const { data: statusHistory, error } = await supabase
            .from('user_status_history')
            .select('user_id, status, duration_minutes, started_at')
            .gte('started_at', `${fromDate}T00:00:00`)
            .lte('started_at', `${toDate}T23:59:59`);
          if (error) throw error;

          const userIds = Array.from(new Set((statusHistory || []).map(s => s.user_id)));
          const { data: profileData } = await supabase
            .from('profiles_public')
            .select('user_id, name')
            .in('user_id', userIds);

          const userNames = new Map((profileData || []).map(p => [p.user_id, p.name || p.user_id]));
          const byUser = new Map<string, { tracked: number; productive: number; aux: number }>();

          for (const status of statusHistory || []) {
            const minutes = status.duration_minutes || 0;
            const existing = byUser.get(status.user_id) || { tracked: 0, productive: 0, aux: 0 };
            existing.tracked += minutes;
            if (PRODUCTIVE_STATUSES.has(status.status)) existing.productive += minutes;
            if (AUX_STATUSES.has(status.status)) existing.aux += minutes;
            byUser.set(status.user_id, existing);
          }

          data = Array.from(byUser.entries()).map(([userId, row]) => ({
            user: userNames.get(userId) || userId,
            tracked_minutes: row.tracked,
            productive_minutes: row.productive,
            aux_minutes: row.aux,
            utilization_pct: row.tracked > 0 ? Math.round((row.productive / row.tracked) * 100) : 0,
          }));
          break;
        }

        case 'productivity': {
          filename = 'Productivity_Report';
          headers = ['User', 'Tasks Planned', 'Tasks Completed', 'Tasks On Time', 'Tasks Overdue', 'Avg Productivity Score'];

          const { data: metricsData, error } = await supabase
            .from('task_productivity_metrics')
            .select('user_id, tasks_planned, tasks_completed, tasks_on_time, tasks_overdue, productivity_score, metric_date')
            .gte('metric_date', fromDate)
            .lte('metric_date', toDate);
          if (error) throw error;

          const userIds = Array.from(new Set((metricsData || []).map(m => m.user_id)));
          const { data: profileData } = await supabase
            .from('profiles_public')
            .select('user_id, name')
            .in('user_id', userIds);

          const userNames = new Map((profileData || []).map(p => [p.user_id, p.name || p.user_id]));
          const byUser = new Map<string, { planned: number; completed: number; onTime: number; overdue: number; scoreTotal: number; scoreCount: number }>();

          for (const metric of metricsData || []) {
            const existing = byUser.get(metric.user_id) || { planned: 0, completed: 0, onTime: 0, overdue: 0, scoreTotal: 0, scoreCount: 0 };
            existing.planned += metric.tasks_planned || 0;
            existing.completed += metric.tasks_completed || 0;
            existing.onTime += metric.tasks_on_time || 0;
            existing.overdue += metric.tasks_overdue || 0;
            if (metric.productivity_score !== null) {
              existing.scoreTotal += metric.productivity_score;
              existing.scoreCount += 1;
            }
            byUser.set(metric.user_id, existing);
          }

          data = Array.from(byUser.entries()).map(([userId, row]) => ({
            user: userNames.get(userId) || userId,
            tasks_planned: row.planned,
            tasks_completed: row.completed,
            tasks_on_time: row.onTime,
            tasks_overdue: row.overdue,
            avg_productivity_score: row.scoreCount > 0 ? Math.round(row.scoreTotal / row.scoreCount) : 0,
          }));
          break;
        }

        case 'class_consumption': {
          filename = 'Class_Consumption_Report';
          headers = ['Agent', 'Team', 'Total Leads', 'Class 1+%', 'Class 8+%', 'Class 12+%'];
          const { data: classData } = await supabase.from('agent_metrics').select('*');
          data = classData?.map(m => ({
            agent: m.user_id,
            team: '-',
            total_leads: m.total_leads,
            class_1_plus: m.class_1_plus_pct,
            class_8_plus: m.class_8_plus_pct,
            class_12_plus: m.class_12_plus_pct,
          })) || [];
          break;
        }

        case 'referrals': {
          filename = 'Referrals_Report';
          headers = ['Agent', 'Team', 'Leads Target', 'Leads Achieved', 'Paid Target', 'Paid Achieved', 'Gap'];
          const { data: refData } = await supabase.from('agent_metrics').select('*');
          data = refData?.map(m => ({
            agent: m.user_id,
            team: '-',
            leads_target: m.referral_leads_target,
            leads_achieved: m.referral_leads_achieved,
            paid_target: m.referral_paid_target,
            paid_achieved: m.referral_paid_achieved,
            gap: (m.referral_leads_target || 0) - (m.referral_leads_achieved || 0),
          })) || [];
          break;
        }

        default:
          throw new Error('Unknown report type');
      }

      const csvRows = [headers.join(','), ...data.map(row => Object.values(row).join(','))];
      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}_${fromDate}_to_${toDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      toast.success(`${filename} exported successfully`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePowerPointGenerate = async () => {
    setIsExporting(true);
    try {
      toast.info('Generating AI-powered analysis...');

      const { data, error } = await supabase.functions.invoke('generate-powerpoint-review', {
        body: {
          analysisType: selectedAnalysis,
          period: {
            label: selectedPeriod === 'week' ? 'Last Week' : selectedPeriod === 'month' ? 'This Month' : selectedPeriod === 'quarter' ? 'This Quarter' : 'Year to Date',
            value: selectedPeriod,
          },
        },
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to generate analysis');

      toast.success(`Generated ${data.slides?.length || 0} slides with ${data.analysisType?.toUpperCase()} analysis`);
      setIsPPTDialogOpen(false);
    } catch (error) {
      console.error('PowerPoint generation error:', error);
      toast.error('Failed to generate analysis. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const analysisOptions = [
    { value: 'swot', label: 'SWOT Analysis', description: 'Strengths, Weaknesses, Opportunities, Threats' },
    { value: 'tows', label: 'TOWS Matrix', description: 'Strategic options based on SWOT' },
    { value: 'pdca', label: 'PDCA Cycle', description: 'Plan-Do-Check-Act improvement cycle' },
    { value: 'dmaic', label: 'DMAIC', description: 'Define-Measure-Analyze-Improve-Control' },
    { value: 'root_cause', label: 'Root Cause Analysis', description: 'Identify underlying issues' },
  ];

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          Export Reports
        </CardTitle>
        <CardDescription>Generate Excel reports or AI-powered PowerPoint presentations</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="export-from">From</Label>
            <input
              id="export-from"
              type="date"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              max={toDate}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="export-to">To</Label>
            <input
              id="export-to"
              type="date"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              min={fromDate}
            />
          </div>
        </div>

        <div className="flex gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={isExporting}>
                {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSpreadsheet className="mr-2 h-4 w-4" />}
                Export Excel
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuItem onClick={() => handleExcelExport('conformance')}>
                <Target className="mr-2 h-4 w-4" />
                Conformance Report
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExcelExport('utilization')}>
                <Users className="mr-2 h-4 w-4" />
                Utilization Report
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExcelExport('productivity')}>
                <ClipboardCheck className="mr-2 h-4 w-4" />
                Productivity Report
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleExcelExport('class_consumption')}>
                <Target className="mr-2 h-4 w-4" />
                Class Consumption
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExcelExport('referrals')}>
                <FileText className="mr-2 h-4 w-4" />
                Referrals Report
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="default" onClick={() => setIsPPTDialogOpen(true)} disabled={isExporting}>
            <Presentation className="mr-2 h-4 w-4" />
            Generate Review
          </Button>
        </div>

        <Dialog open={isPPTDialogOpen} onOpenChange={setIsPPTDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Generate Performance Review</DialogTitle>
              <DialogDescription>
                AI will analyze your team data using Lean Six Sigma methodologies and generate a comprehensive presentation
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Analysis Method</Label>
                <Select value={selectedAnalysis} onValueChange={(v) => setSelectedAnalysis(v as AnalysisType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {analysisOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <div>
                          <div className="font-medium">{opt.label}</div>
                          <div className="text-xs text-muted-foreground">{opt.description}</div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Report Period</Label>
                <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">Last Week</SelectItem>
                    <SelectItem value="month">This Month</SelectItem>
                    <SelectItem value="quarter">This Quarter</SelectItem>
                    <SelectItem value="year">Year to Date</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsPPTDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handlePowerPointGenerate} disabled={isExporting}>
                {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Presentation className="mr-2 h-4 w-4" />}
                Generate Presentation
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

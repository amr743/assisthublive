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

type ReportType = 'class_consumption' | 'referrals' | 'sop' | 'dpr' | 'quality';
type AnalysisType = 'swot' | 'tows' | 'pdca' | 'dmaic' | 'root_cause';

function buildPresentationHTML(slides: any[], analysisType: string, metrics: any): string {
  const slideHTML = slides.map((slide: any, i: number) => {
    const bg = slide.type === 'title' ? '#1a365d' : slide.type === 'closing' ? '#2d3748' : '#ffffff';
    const color = slide.type === 'title' || slide.type === 'closing' ? '#ffffff' : '#1a202c';
    const bullets = (slide.bullets || []).map((b: string) => `<li style="margin-bottom:8px;line-height:1.6">${b}</li>`).join('');
    return `
      <div class="slide" style="background:${bg};color:${color};page-break-after:always;padding:60px 80px;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;justify-content:${slide.type === 'title' ? 'center' : 'flex-start'}">
        <h1 style="font-size:${slide.type === 'title' ? '42px' : '32px'};margin-bottom:16px;border-bottom:${slide.type === 'content' ? '2px solid #3182ce' : 'none'};padding-bottom:12px">${slide.title || ''}</h1>
        ${slide.subtitle ? `<h2 style="font-size:24px;font-weight:400;opacity:0.85">${slide.subtitle}</h2>` : ''}
        ${slide.date ? `<p style="font-size:16px;opacity:0.7;margin-top:12px">${slide.date}</p>` : ''}
        ${bullets ? `<ul style="font-size:18px;padding-left:24px;margin-top:24px">${bullets}</ul>` : ''}
        <div style="margin-top:auto;font-size:12px;opacity:0.5;text-align:right">Slide ${i + 1} of ${slides.length}</div>
      </div>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${analysisType.toUpperCase()} Performance Review</title>
<style>@media print{.slide{page-break-after:always}}body{margin:0;font-family:'Segoe UI',system-ui,sans-serif}@media screen{.slide{margin:20px auto;max-width:960px;min-height:auto!important;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,.12)}}</style>
</head><body>${slideHTML}</body></html>`;
}

export function ExportReportsPanel({ className }: ExportReportsPanelProps) {
  const { user, role } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  const [isPPTDialogOpen, setIsPPTDialogOpen] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisType>('swot');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('month');

  // Only show for TL+ roles
  const canExport = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality', 'trainer'].includes(role);

  if (!canExport) return null;

  const handleExcelExport = async (reportType: ReportType) => {
    setIsExporting(true);
    try {
      // For now, generate CSV directly from client
      // In production, this would call an edge function
      
      let data: any[] = [];
      let filename = '';
      let headers: string[] = [];

      switch (reportType) {
        case 'class_consumption':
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

        case 'referrals':
          filename = 'Referrals_Report';
          headers = ['Agent', 'Team', 'Submissions', 'Show Up', 'Paid', 'Show Up Rate %', 'Conversion Rate %'];
          const { data: refData } = await supabase.from('dpr_reports').select('agent_crm_name, team_name, referral_submissions, referral_show_up, referral_paid_count').order('agent_crm_name');
          data = refData?.map((m: any) => {
            const sub = m.referral_submissions || 0;
            const show = m.referral_show_up || 0;
            const paid = m.referral_paid_count || 0;
            return {
              agent: m.agent_crm_name || '-',
              team: m.team_name || '-',
              submissions: sub,
              show_up: show,
              paid: paid,
              show_up_rate: sub > 0 ? ((show / sub) * 100).toFixed(1) : '0.0',
              conversion_rate: sub > 0 ? ((paid / sub) * 100).toFixed(1) : '0.0',
            };
          }) || [];
          break;

        case 'sop':
          filename = 'SOP_Report';
          headers = ['Agent', 'Team', 'First Call Total', 'First Call %', 'Absence Total', 'Absence %', 'CI Total', 'CI %', 'SOP Total', 'Avg %'];
          const { data: sopData } = await supabase.from('agent_metrics').select('*');
          data = sopData?.map(m => ({
            agent: m.user_id,
            team: '-',
            fc_total: m.sop_first_call_total,
            fc_pct: m.sop_first_call_ontime_pct,
            abs_total: m.sop_absence_total,
            abs_pct: m.sop_absence_ontime_pct,
            ci_total: m.sop_class_interruption_total,
            ci_pct: m.sop_class_interruption_ontime_pct,
            sop_total: m.sop_total,
            avg_pct: m.sop_avg_ontime_pct,
          })) || [];
          break;

        case 'dpr':
          filename = 'DPR_Full_Report';
          headers = ['Agent', 'Team', 'Class 12+%', 'Referrals', 'Ref Target', 'SOP FC%', 'SOP Abs%', 'SOP CI%', 'SOP Total', 'Quality'];
          const { data: dprData } = await supabase.from('agent_metrics').select('*');
          data = dprData?.map(m => ({
            agent: m.user_id,
            team: '-',
            class_12: m.class_12_plus_pct,
            referrals: m.referral_leads_achieved,
            ref_target: m.referral_leads_target,
            sop_fc: m.sop_first_call_ontime_pct,
            sop_abs: m.sop_absence_ontime_pct,
            sop_ci: m.sop_class_interruption_ontime_pct,
            sop_total: m.sop_avg_ontime_pct,
            quality: m.quality_score_avg,
          })) || [];
          break;

        default:
          throw new Error('Unknown report type');
      }

      // Generate CSV
      const csvRows = [
        headers.join(','),
        ...data.map(row => Object.values(row).join(','))
      ];
      const csvContent = csvRows.join('\n');
      
      // Download
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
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
      
      // Call the edge function to generate the presentation
      const { data, error } = await supabase.functions.invoke('generate-powerpoint-review', {
        body: {
          analysisType: selectedAnalysis,
          period: {
            label: selectedPeriod === 'week' ? 'Last Week' : 
                   selectedPeriod === 'month' ? 'This Month' :
                   selectedPeriod === 'quarter' ? 'This Quarter' : 'Year to Date',
            value: selectedPeriod,
          },
        },
      });

      if (error) throw error;

      if (data?.success && data.slides) {
        toast.success('Analysis generated! Preparing download...');
        
        // Build downloadable HTML presentation
        const htmlContent = buildPresentationHTML(data.slides, data.analysisType, data.aggregateMetrics);
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${data.analysisType?.toUpperCase() || 'Review'}_Presentation_${new Date().toISOString().split('T')[0]}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        toast.success(`Downloaded ${data.slides?.length || 0} slides with ${data.analysisType?.toUpperCase()} analysis`);
      } else {
        throw new Error(data?.error || 'Failed to generate analysis');
      }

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
      <CardContent className="flex gap-3">
        {/* Excel Export Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={isExporting}>
              {isExporting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="mr-2 h-4 w-4" />
              )}
              Export Excel
              <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem onClick={() => handleExcelExport('class_consumption')}>
              <Target className="mr-2 h-4 w-4" />
              Class Consumption
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleExcelExport('referrals')}>
              <Users className="mr-2 h-4 w-4" />
              Referrals Report
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleExcelExport('sop')}>
              <ClipboardCheck className="mr-2 h-4 w-4" />
              SOP Report
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleExcelExport('dpr')}>
              <FileText className="mr-2 h-4 w-4" />
              Full DPR Report
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* PowerPoint Generation */}
        <Button 
          variant="default" 
          onClick={() => setIsPPTDialogOpen(true)}
          disabled={isExporting}
        >
          <Presentation className="mr-2 h-4 w-4" />
          Generate Review
        </Button>

        {/* PowerPoint Configuration Dialog */}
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
                    {analysisOptions.map(opt => (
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

              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <p className="font-medium mb-1">What you'll get:</p>
                <ul className="text-muted-foreground text-xs space-y-1">
                  <li>• Executive summary with key metrics</li>
                  <li>• {analysisOptions.find(o => o.value === selectedAnalysis)?.label} breakdown</li>
                  <li>• Performance trends and insights</li>
                  <li>• Action plan for next period</li>
                </ul>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsPPTDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handlePowerPointGenerate} disabled={isExporting}>
                {isExporting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Presentation className="mr-2 h-4 w-4" />
                )}
                Generate Presentation
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

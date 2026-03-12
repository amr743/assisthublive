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
import PptxGenJS from 'pptxgenjs';

interface ExportReportsPanelProps {
  className?: string;
}

type ReportType = 'class_consumption' | 'referrals' | 'sop' | 'dpr' | 'quality';
type AnalysisType = 'swot' | 'tows' | 'pdca' | 'dmaic' | 'root_cause';

// ─── 51Talk Brand Colors ───
const COLORS = {
  primary: '1a365d',
  accent: '3182ce',
  accentLight: 'ebf8ff',
  success: '38a169',
  warning: 'd69e2e',
  danger: 'e53e3e',
  dark: '1a202c',
  gray: '718096',
  lightGray: 'f7fafc',
  white: 'ffffff',
};

function statusColor(status: string): string {
  if (status === 'success') return COLORS.success;
  if (status === 'warning') return COLORS.warning;
  if (status === 'danger') return COLORS.danger;
  return COLORS.gray;
}

// ─── PPTX Builder ───
async function buildPPTX(slides: any[], analysisType: string, metrics: any) {
  const pptx = new PptxGenJS();
  pptx.author = '51Talk AssistHub';
  pptx.company = '51Talk';
  pptx.subject = `${analysisType.toUpperCase()} Performance Analysis`;
  pptx.title = `${analysisType.toUpperCase()} Performance Review`;
  pptx.layout = 'LAYOUT_WIDE';

  for (const slideData of slides) {
    const slide = pptx.addSlide();

    switch (slideData.type) {
      case 'title':
        buildTitleSlide(slide, slideData);
        break;
      case 'metrics':
        buildMetricsSlide(slide, slideData);
        break;
      case 'two_column':
        buildTwoColumnSlide(slide, slideData);
        break;
      case 'content':
        buildContentSlide(slide, slideData);
        break;
      case 'quotes':
        buildQuotesSlide(slide, slideData);
        break;
      case 'action_table':
        buildActionTableSlide(slide, slideData);
        break;
      case 'targets':
        buildTargetsSlide(slide, slideData);
        break;
      case 'closing':
        buildClosingSlide(slide, slideData);
        break;
      default:
        buildContentSlide(slide, slideData);
    }
  }

  await pptx.writeFile({ fileName: `${analysisType.toUpperCase()}_Review_${new Date().toISOString().split('T')[0]}.pptx` });
}

function addSlideHeader(slide: PptxGenJS.Slide, title: string, bgColor = COLORS.white) {
  // Top accent bar
  slide.addShape('rect' as any, { x: 0, y: 0, w: '100%', h: 0.08, fill: { color: COLORS.accent } });
  // Title
  slide.addText(title, {
    x: 0.6, y: 0.25, w: 10, h: 0.6,
    fontSize: 24, fontFace: 'Arial', bold: true, color: COLORS.primary,
  });
  // Bottom divider
  slide.addShape('rect' as any, { x: 0.6, y: 0.85, w: 9, h: 0.02, fill: { color: COLORS.accentLight } });
  // Footer
  slide.addText('51Talk AssistHub | Confidential', {
    x: 0.6, y: 7.0, w: 6, h: 0.3,
    fontSize: 8, color: COLORS.gray, fontFace: 'Arial',
  });
  slide.addText(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), {
    x: 8, y: 7.0, w: 4, h: 0.3,
    fontSize: 8, color: COLORS.gray, fontFace: 'Arial', align: 'right',
  });
}

function buildTitleSlide(slide: PptxGenJS.Slide, data: any) {
  slide.background = { fill: COLORS.primary };
  // Accent stripe
  slide.addShape('rect' as any, { x: 0, y: 3.2, w: '100%', h: 0.06, fill: { color: COLORS.accent } });
  // Title
  slide.addText(data.title || 'Performance Analysis', {
    x: 1, y: 1.8, w: 11, h: 1.2,
    fontSize: 36, fontFace: 'Arial', bold: true, color: COLORS.white, align: 'center',
  });
  // Subtitle
  slide.addText(data.subtitle || '', {
    x: 1, y: 3.5, w: 11, h: 0.7,
    fontSize: 20, fontFace: 'Arial', color: COLORS.white, align: 'center',
  });
  // Date
  slide.addText(data.date || '', {
    x: 1, y: 4.5, w: 11, h: 0.5,
    fontSize: 14, fontFace: 'Arial', color: COLORS.gray, align: 'center',
  });
  // Footer
  slide.addText('Powered by 51Talk AssistHub AI', {
    x: 1, y: 6.5, w: 11, h: 0.4,
    fontSize: 10, fontFace: 'Arial', color: COLORS.gray, align: 'center',
  });
}

function buildMetricsSlide(slide: PptxGenJS.Slide, data: any) {
  addSlideHeader(slide, data.title || 'Key Metrics');
  const metricsList: any[] = data.metrics || [];
  const cols = 3;
  const cardW = 2.8;
  const cardH = 1.5;
  const startX = 0.7;
  const startY = 1.2;
  const gapX = 0.2;
  const gapY = 0.25;

  metricsList.forEach((m: any, i: number) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    // Card bg
    slide.addShape('roundRect' as any, {
      x, y, w: cardW, h: cardH,
      fill: { color: COLORS.lightGray },
      line: { color: statusColor(m.status), width: 1.5 },
      rectRadius: 0.1,
    });
    // Status dot
    slide.addShape('ellipse' as any, {
      x: x + cardW - 0.35, y: y + 0.15, w: 0.2, h: 0.2,
      fill: { color: statusColor(m.status) },
    });
    // Label
    slide.addText(m.label, {
      x: x + 0.15, y: y + 0.12, w: cardW - 0.5, h: 0.35,
      fontSize: 10, fontFace: 'Arial', color: COLORS.gray, bold: true,
    });
    // Value
    slide.addText(m.value, {
      x: x + 0.15, y: y + 0.5, w: cardW - 0.3, h: 0.55,
      fontSize: 26, fontFace: 'Arial', bold: true, color: COLORS.primary,
    });
    // Target
    if (m.target && m.target !== '-') {
      slide.addText(`Target: ${m.target}`, {
        x: x + 0.15, y: y + 1.05, w: cardW - 0.3, h: 0.3,
        fontSize: 9, fontFace: 'Arial', color: COLORS.gray,
      });
    }
  });
}

function buildTwoColumnSlide(slide: PptxGenJS.Slide, data: any) {
  addSlideHeader(slide, data.title);
  const leftItems: string[] = data.leftColumn || [];
  const rightItems: string[] = data.rightColumn || [];

  // Left column header
  if (data.leftTitle) {
    slide.addText(data.leftTitle, {
      x: 0.6, y: 1.1, w: 5.5, h: 0.4,
      fontSize: 14, fontFace: 'Arial', bold: true, color: COLORS.accent,
    });
  }
  // Left bullets
  slide.addText(leftItems.map(t => ({ text: t, options: { bullet: { type: 'bullet' }, fontSize: 12, color: COLORS.dark, breakLine: true, paraSpaceAfter: 6 } })), {
    x: 0.6, y: data.leftTitle ? 1.5 : 1.1, w: 5.5, h: 5,
    fontFace: 'Arial', valign: 'top',
  });

  // Divider
  slide.addShape('rect' as any, { x: 6.4, y: 1.1, w: 0.02, h: 5.5, fill: { color: COLORS.accentLight } });

  // Right column header
  if (data.rightTitle) {
    slide.addText(data.rightTitle, {
      x: 6.7, y: 1.1, w: 5.5, h: 0.4,
      fontSize: 14, fontFace: 'Arial', bold: true, color: COLORS.accent,
    });
  }
  slide.addText(rightItems.map(t => ({ text: t, options: { bullet: { type: 'bullet' }, fontSize: 12, color: COLORS.dark, breakLine: true, paraSpaceAfter: 6 } })), {
    x: 6.7, y: data.rightTitle ? 1.5 : 1.1, w: 5.5, h: 5,
    fontFace: 'Arial', valign: 'top',
  });
}

function buildContentSlide(slide: PptxGenJS.Slide, data: any) {
  addSlideHeader(slide, data.title || 'Analysis');
  const bullets: string[] = data.bullets || [];

  if (data.highlights) {
    // Executive summary style - larger text with accent background
    slide.addShape('roundRect' as any, {
      x: 0.6, y: 1.2, w: 12, h: 2.5,
      fill: { color: COLORS.accentLight },
      rectRadius: 0.15,
    });
    slide.addText(bullets.join('\n\n'), {
      x: 0.9, y: 1.4, w: 11.4, h: 2.1,
      fontSize: 16, fontFace: 'Arial', color: COLORS.primary, lineSpacingMultiple: 1.3,
    });
  } else {
    slide.addText(bullets.map(t => ({
      text: t,
      options: { bullet: { type: 'bullet' }, fontSize: 13, color: COLORS.dark, breakLine: true, paraSpaceAfter: 8 },
    })), {
      x: 0.6, y: 1.2, w: 12, h: 5.5,
      fontFace: 'Arial', valign: 'top',
    });
  }
}

function buildQuotesSlide(slide: PptxGenJS.Slide, data: any) {
  addSlideHeader(slide, data.title || 'Call Audit Insights');
  const quotes: any[] = (data.quotes || []).slice(0, 4);

  quotes.forEach((q: any, i: number) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 0.6 + col * 6.2;
    const y = 1.2 + row * 2.8;

    // Quote card
    slide.addShape('roundRect' as any, {
      x, y, w: 5.8, h: 2.4,
      fill: { color: i % 2 === 0 ? COLORS.lightGray : COLORS.accentLight },
      rectRadius: 0.1,
    });
    // Quote mark
    slide.addText('"', {
      x: x + 0.15, y: y + 0.05, w: 0.5, h: 0.5,
      fontSize: 36, fontFace: 'Georgia', color: COLORS.accent, bold: true,
    });
    // Quote text
    slide.addText(q.text || '', {
      x: x + 0.5, y: y + 0.2, w: 5, h: 1.3,
      fontSize: 11, fontFace: 'Arial', italic: true, color: COLORS.dark, valign: 'top',
    });
    // Agent info
    const scoreText = q.score != null ? ` | Score: ${q.score}` : '';
    slide.addText(`— Agent ${q.agent}${scoreText} (${q.date})`, {
      x: x + 0.5, y: y + 1.7, w: 5, h: 0.4,
      fontSize: 9, fontFace: 'Arial', color: COLORS.gray, align: 'right',
    });
  });
}

function buildActionTableSlide(slide: PptxGenJS.Slide, data: any) {
  addSlideHeader(slide, data.title || 'Action Plan');
  const actions: any[] = data.actions || [];

  const headerRow = [
    { text: 'Action', options: { bold: true, fontSize: 10, color: COLORS.white, fill: { color: COLORS.primary } } },
    { text: 'Owner', options: { bold: true, fontSize: 10, color: COLORS.white, fill: { color: COLORS.primary } } },
    { text: 'Timeline', options: { bold: true, fontSize: 10, color: COLORS.white, fill: { color: COLORS.primary } } },
    { text: 'Priority', options: { bold: true, fontSize: 10, color: COLORS.white, fill: { color: COLORS.primary } } },
  ];

  const rows = actions.slice(0, 8).map((a: any) => {
    const priorityColor = a.priority === 'high' ? COLORS.danger : a.priority === 'medium' ? COLORS.warning : COLORS.success;
    return [
      { text: a.action || '', options: { fontSize: 9, color: COLORS.dark } },
      { text: a.owner || '', options: { fontSize: 9, color: COLORS.dark } },
      { text: a.timeline || '', options: { fontSize: 9, color: COLORS.dark } },
      { text: (a.priority || '').toUpperCase(), options: { fontSize: 9, bold: true, color: priorityColor } },
    ];
  });

  slide.addTable([headerRow, ...rows], {
    x: 0.6, y: 1.2, w: 12,
    border: { type: 'solid', color: COLORS.accentLight, pt: 0.5 },
    colW: [5.5, 2.5, 2, 2],
    rowH: 0.45,
    autoPage: false,
  });
}

function buildTargetsSlide(slide: PptxGenJS.Slide, data: any) {
  addSlideHeader(slide, data.title || 'Next Period Targets');
  const targets: any[] = data.targets || [];

  targets.forEach((t: any, i: number) => {
    const y = 1.3 + i * 0.9;
    // KPI label
    slide.addText(t.kpi || '', {
      x: 0.6, y, w: 4, h: 0.5,
      fontSize: 14, fontFace: 'Arial', bold: true, color: COLORS.primary,
    });
    // Current → Target
    slide.addText(`${t.current || '—'}  →  ${t.target || '—'}`, {
      x: 5, y, w: 5, h: 0.5,
      fontSize: 14, fontFace: 'Arial', color: COLORS.accent,
    });
    // Separator
    slide.addShape('rect' as any, { x: 0.6, y: y + 0.6, w: 12, h: 0.01, fill: { color: COLORS.accentLight } });
  });
}

function buildClosingSlide(slide: PptxGenJS.Slide, data: any) {
  slide.background = { fill: COLORS.primary };
  slide.addShape('rect' as any, { x: 0, y: 3.2, w: '100%', h: 0.06, fill: { color: COLORS.accent } });

  slide.addText(data.title || 'Next Steps', {
    x: 1, y: 1.2, w: 11, h: 0.8,
    fontSize: 30, fontFace: 'Arial', bold: true, color: COLORS.white, align: 'center',
  });

  const bullets: string[] = data.bullets || [];
  slide.addText(bullets.map(t => ({
    text: t,
    options: { bullet: { type: 'number' }, fontSize: 16, color: COLORS.white, breakLine: true, paraSpaceAfter: 12 },
  })), {
    x: 2.5, y: 3.6, w: 8, h: 3,
    fontFace: 'Arial', valign: 'top',
  });

  slide.addText('Thank You | 51Talk AssistHub', {
    x: 1, y: 6.5, w: 11, h: 0.4,
    fontSize: 12, fontFace: 'Arial', color: COLORS.gray, align: 'center',
  });
}

// ─── Component ───

export function ExportReportsPanel({ className }: ExportReportsPanelProps) {
  const { user, role } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  const [isPPTDialogOpen, setIsPPTDialogOpen] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisType>('swot');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('month');

  const canExport = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality', 'trainer'].includes(role);

  if (!canExport) return null;

  const handleExcelExport = async (reportType: ReportType) => {
    setIsExporting(true);
    try {
      let data: any[] = [];
      let filename = '';
      let headers: string[] = [];

      switch (reportType) {
        case 'class_consumption':
          filename = 'Class_Consumption_Report';
          headers = ['Agent', 'Team', 'Total Leads', 'Class 1+%', 'Class 8+%', 'Class 12+%'];
          const { data: classData } = await supabase.from('agent_metrics').select('*');
          data = classData?.map(m => ({
            agent: m.user_id, team: '-', total_leads: m.total_leads,
            class_1_plus: m.class_1_plus_pct, class_8_plus: m.class_8_plus_pct, class_12_plus: m.class_12_plus_pct,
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
              agent: m.agent_crm_name || '-', team: m.team_name || '-', submissions: sub, show_up: show, paid,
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
            agent: m.user_id, team: '-', fc_total: m.sop_first_call_total, fc_pct: m.sop_first_call_ontime_pct,
            abs_total: m.sop_absence_total, abs_pct: m.sop_absence_ontime_pct, ci_total: m.sop_class_interruption_total,
            ci_pct: m.sop_class_interruption_ontime_pct, sop_total: m.sop_total, avg_pct: m.sop_avg_ontime_pct,
          })) || [];
          break;
        case 'dpr':
          filename = 'DPR_Full_Report';
          headers = ['Agent', 'Team', 'Class 12+%', 'Referrals', 'Ref Target', 'SOP FC%', 'SOP Abs%', 'SOP CI%', 'SOP Total', 'Quality'];
          const { data: dprData } = await supabase.from('agent_metrics').select('*');
          data = dprData?.map(m => ({
            agent: m.user_id, team: '-', class_12: m.class_12_plus_pct, referrals: m.referral_leads_achieved,
            ref_target: m.referral_leads_target, sop_fc: m.sop_first_call_ontime_pct, sop_abs: m.sop_absence_ontime_pct,
            sop_ci: m.sop_class_interruption_ontime_pct, sop_total: m.sop_avg_ontime_pct, quality: m.quality_score_avg,
          })) || [];
          break;
        default:
          throw new Error('Unknown report type');
      }

      const csvRows = [headers.join(','), ...data.map(row => Object.values(row).join(','))];
      const csvContent = csvRows.join('\n');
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
        toast.success('Analysis generated! Building PowerPoint...');
        await buildPPTX(data.slides, data.analysisType, data.aggregateMetrics);
        toast.success(`Downloaded ${data.slides.length}-slide ${data.analysisType?.toUpperCase()} presentation`);
      } else {
        throw new Error(data?.error || 'Failed to generate analysis');
      }

      setIsPPTDialogOpen(false);
    } catch (error) {
      console.error('PowerPoint generation error:', error);
      toast.error('Failed to generate presentation. Please try again.');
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={isExporting}>
              {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSpreadsheet className="mr-2 h-4 w-4" />}
              Export Excel
              <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem onClick={() => handleExcelExport('class_consumption')}>
              <Target className="mr-2 h-4 w-4" />Class Consumption
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleExcelExport('referrals')}>
              <Users className="mr-2 h-4 w-4" />Referrals Report
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleExcelExport('sop')}>
              <ClipboardCheck className="mr-2 h-4 w-4" />SOP Report
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleExcelExport('dpr')}>
              <FileText className="mr-2 h-4 w-4" />Full DPR Report
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="default" onClick={() => setIsPPTDialogOpen(true)} disabled={isExporting}>
          <Presentation className="mr-2 h-4 w-4" />
          Generate Review
        </Button>

        <Dialog open={isPPTDialogOpen} onOpenChange={setIsPPTDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Generate Performance Review</DialogTitle>
              <DialogDescription>
                AI will analyze your team data using Lean Six Sigma methodologies and generate a PowerPoint presentation
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Analysis Method</Label>
                <Select value={selectedAnalysis} onValueChange={(v) => setSelectedAnalysis(v as AnalysisType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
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
                  <SelectTrigger><SelectValue /></SelectTrigger>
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
                  <li>• Data quotes from monitored calls</li>
                  <li>• Performance rankings & trends</li>
                  <li>• Action plan with owners & timelines</li>
                </ul>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsPPTDialogOpen(false)}>Cancel</Button>
              <Button onClick={handlePowerPointGenerate} disabled={isExporting}>
                {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Presentation className="mr-2 h-4 w-4" />}
                Generate .pptx
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

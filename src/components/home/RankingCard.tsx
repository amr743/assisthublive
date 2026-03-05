import { Trophy, BookOpen, Users, ArrowRightLeft, GraduationCap, ClipboardCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';

interface TopPerformer {
  category: string;
  icon: React.ReactNode;
  crmName: string | null;
  value: string | null;
}

export function RankingCard() {
  const [performers, setPerformers] = useState<TopPerformer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopPerformers();
  }, []);

  const fetchTopPerformers = async () => {
    try {
      // Get the latest report date to fetch current data
      const { data: latestReport } = await supabase
        .from('dpr_reports')
        .select('report_date')
        .order('report_date', { ascending: false })
        .limit(1)
        .single();

      const reportDate = latestReport?.report_date;
      if (!reportDate) {
        setLoading(false);
        return;
      }

      // Fetch all reports for the latest date
      const { data: reports } = await supabase
        .from('dpr_reports')
        .select('agent_crm_name, class_1_plus_pct, referral_paid_achieved, referral_leads_achieved, total_leads, sop_average_pct')
        .eq('report_date', reportDate);

      if (!reports || reports.length === 0) {
        setLoading(false);
        return;
      }

      // Calculate top performers for each category
      const topClassConsumption = reports.reduce((best, r) =>
        (r.class_1_plus_pct ?? 0) > (best.class_1_plus_pct ?? 0) ? r : best, reports[0]);

      const topReferral = reports.reduce((best, r) =>
        (r.referral_paid_achieved ?? 0) > (best.referral_paid_achieved ?? 0) ? r : best, reports[0]);

      const topConversion = reports.reduce((best, r) => {
        const rConv = (r.total_leads ?? 0) > 0 ? ((r.referral_paid_achieved ?? 0) / (r.total_leads ?? 1)) * 100 : 0;
        const bConv = (best.total_leads ?? 0) > 0 ? ((best.referral_paid_achieved ?? 0) / (best.total_leads ?? 1)) * 100 : 0;
        return rConv > bConv ? r : best;
      }, reports[0]);

      // For IUR, we check class_12_plus_pct as a proxy (highest class retention)
      const { data: iurData } = await supabase
        .from('dpr_reports')
        .select('agent_crm_name, class_12_plus_pct')
        .eq('report_date', reportDate)
        .order('class_12_plus_pct', { ascending: false })
        .limit(1)
        .single();

      const topSOP = reports.reduce((best, r) =>
        (r.sop_average_pct ?? 0) > (best.sop_average_pct ?? 0) ? r : best, reports[0]);

      const conversionValue = (topConversion.total_leads ?? 0) > 0
        ? (((topConversion.referral_paid_achieved ?? 0) / (topConversion.total_leads ?? 1)) * 100).toFixed(1) + '%'
        : '0%';

      setPerformers([
        {
          category: 'Top Class Consumption',
          icon: <BookOpen className="h-4 w-4 text-emerald-500" />,
          crmName: topClassConsumption.agent_crm_name,
          value: `${(topClassConsumption.class_1_plus_pct ?? 0).toFixed(1)}%`,
        },
        {
          category: 'Top Referral',
          icon: <Users className="h-4 w-4 text-blue-500" />,
          crmName: topReferral.agent_crm_name,
          value: `${topReferral.referral_paid_achieved ?? 0}`,
        },
        {
          category: 'Top Conversion',
          icon: <ArrowRightLeft className="h-4 w-4 text-violet-500" />,
          crmName: topConversion.agent_crm_name,
          value: conversionValue,
        },
        {
          category: 'Top IUR',
          icon: <GraduationCap className="h-4 w-4 text-amber-500" />,
          crmName: iurData?.agent_crm_name ?? null,
          value: iurData ? `${(iurData.class_12_plus_pct ?? 0).toFixed(1)}%` : null,
        },
        {
          category: 'Top SOPs',
          icon: <ClipboardCheck className="h-4 w-4 text-rose-500" />,
          crmName: topSOP.agent_crm_name,
          value: `${(topSOP.sop_average_pct ?? 0).toFixed(1)}%`,
        },
      ]);
    } catch (err) {
      console.error('Failed to fetch top performers:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-5 w-5 text-yellow-500" />
          Top Performers
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))
        ) : performers.length === 0 ? (
          <p className="text-sm text-muted-foreground">No performance data available yet.</p>
        ) : (
          performers.map((p) => (
            <div key={p.category} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {p.icon}
                <span className="text-sm">{p.category}</span>
              </div>
              <div className="text-right">
                <span className="font-semibold text-sm text-foreground">
                  {p.crmName ?? '--'}
                </span>
                {p.value && (
                  <span className="text-xs text-muted-foreground ml-1.5">({p.value})</span>
                )}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

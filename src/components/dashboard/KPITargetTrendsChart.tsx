import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO } from 'date-fns';

interface TrendRow {
  month: string;
  iur_weight: number;
  sop_weight: number;
  class_weight: number;
  referral_weight: number;
  quality_gateway: number;
  iur_target: number;
  sop_target: number;
  class_target: number;
  referral_target: number;
}

export function KPITargetTrendsChart() {
  const [data, setData] = useState<TrendRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data: rows } = await supabase
          .from('kpi_target_settings')
          .select('month, iur_weight, sop_weight, class_weight, referral_weight, quality_gateway, iur_target, sop_target, class_target, referral_target')
          .order('month', { ascending: true });

        if (rows) {
          setData(rows.map(r => ({
            month: format(parseISO(r.month), 'MMM yyyy'),
            iur_weight: Number(r.iur_weight) * 100,
            sop_weight: Number(r.sop_weight) * 100,
            class_weight: Number(r.class_weight) * 100,
            referral_weight: Number(r.referral_weight) * 100,
            quality_gateway: Number(r.quality_gateway),
            iur_target: Number(r.iur_target),
            sop_target: Number(r.sop_target),
            class_target: Number(r.class_target),
            referral_target: Number(r.referral_target),
          })));
        }
      } catch (err) {
        console.error('Failed to load KPI target trends:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <Card><CardContent className="p-6"><Skeleton className="h-64 w-full" /></CardContent></Card>;
  }

  if (data.length < 2) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-5 w-5 text-primary" />
            KPI Target Trends
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">At least 2 months of target settings are needed to show trends.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-5 w-5 text-primary" />
          KPI Target Trends
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Weights trend */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Weight Distribution (%)</p>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--foreground))' }} />
                <Legend />
                <Line type="monotone" dataKey="iur_weight" name="IUR %" stroke="hsl(var(--chart-1, 220 70% 50%))" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="sop_weight" name="SOP %" stroke="hsl(var(--chart-2, 340 75% 55%))" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="class_weight" name="Class %" stroke="hsl(var(--chart-3, 142 71% 45%))" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="referral_weight" name="Referral %" stroke="hsl(var(--chart-4, 43 96% 56%))" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Targets + Quality Gateway trend */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Target Values & Quality Gateway</p>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--foreground))' }} />
                <Legend />
                <Line type="monotone" dataKey="iur_target" name="IUR Target" stroke="hsl(var(--chart-1, 220 70% 50%))" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
                <Line type="monotone" dataKey="class_target" name="Class Target" stroke="hsl(var(--chart-3, 142 71% 45%))" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} />
                <Line type="monotone" dataKey="quality_gateway" name="Quality Gateway" stroke="hsl(var(--chart-5, 27 87% 67%))" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

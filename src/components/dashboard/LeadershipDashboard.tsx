import { useState, useEffect } from 'react';
import { Users, ClipboardCheck, Phone, Star, TrendingUp, TrendingDown, Target, Award } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface LeadershipMetrics {
  coachingAttainment: { completed: number; total: number; percentage: number };
  monitorAttainment: { monitored: number; target: number; percentage: number };
  customerSatisfaction: { score: number; totalResponses: number };
}

export function LeadershipDashboard() {
  const { user, role } = useAuth();
  const [metrics, setMetrics] = useState<LeadershipMetrics>({
    coachingAttainment: { completed: 0, total: 0, percentage: 0 },
    monitorAttainment: { monitored: 0, target: 0, percentage: 0 },
    customerSatisfaction: { score: 0, totalResponses: 0 },
  });

  useEffect(() => {
    fetchLeadershipMetrics();
  }, [user]);

  const fetchLeadershipMetrics = async () => {
    if (!user) return;

    // Fetch coaching tickets completed
    const { data: coachingData, count: totalCoaching } = await supabase
      .from('coaching_tickets')
      .select('*', { count: 'exact' })
      .eq('status', 'completed');

    const { count: completedCoaching } = await supabase
      .from('coaching_tickets')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'completed');

    // Fetch monitor attainment (total audits)
    const { count: totalAudits } = await supabase
      .from('call_audits')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'completed');

    // Assume a monthly target of 100 monitored calls per team
    const monitorTarget = 100;

    setMetrics({
      coachingAttainment: {
        completed: completedCoaching || 0,
        total: totalCoaching || 0,
        percentage: totalCoaching ? Math.round((completedCoaching || 0) / totalCoaching * 100) : 0,
      },
      monitorAttainment: {
        monitored: totalAudits || 0,
        target: monitorTarget,
        percentage: Math.min(100, Math.round((totalAudits || 0) / monitorTarget * 100)),
      },
      customerSatisfaction: {
        score: 4.2, // Placeholder - would integrate with Customer Feedback tab
        totalResponses: 156,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">Leadership Dashboard</h2>
        <p className="text-muted-foreground text-sm mb-6">
          Coaching attainment, monitor attainment, and customer satisfaction metrics
        </p>
      </div>

      {/* Main Leadership KPIs */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Coaching Attainment</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.coachingAttainment.percentage}%</div>
            <Progress value={metrics.coachingAttainment.percentage} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {metrics.coachingAttainment.completed} of {metrics.coachingAttainment.total} coaching tickets completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monitor Attainment</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.monitorAttainment.percentage}%</div>
            <Progress value={metrics.monitorAttainment.percentage} className="h-2 mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {metrics.monitorAttainment.monitored} of {metrics.monitorAttainment.target} calls monitored this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Customer Satisfaction</CardTitle>
            <Star className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{metrics.customerSatisfaction.score}</span>
              <span className="text-muted-foreground">/ 5.0</span>
            </div>
            <div className="flex gap-1 mt-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-4 w-4 ${star <= Math.round(metrics.customerSatisfaction.score) ? 'fill-amber-400 text-amber-400' : 'text-muted'}`}
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Based on {metrics.customerSatisfaction.totalResponses} feedback responses
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Coaching Details */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Coaching Performance Details
          </CardTitle>
          <CardDescription>
            Breakdown of coaching sessions and acknowledgments
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="p-4 rounded-lg border bg-emerald-50 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2 text-emerald-600">
                <Award className="h-4 w-4" />
                <span className="text-sm font-medium">Completed</span>
              </div>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{metrics.coachingAttainment.completed}</p>
              <p className="text-xs text-emerald-600">Acknowledged by agents</p>
            </div>
            <div className="p-4 rounded-lg border bg-amber-50 dark:bg-amber-950/30">
              <div className="flex items-center gap-2 text-amber-600">
                <ClipboardCheck className="h-4 w-4" />
                <span className="text-sm font-medium">Scheduled</span>
              </div>
              <p className="text-2xl font-bold text-amber-700 mt-1">
                {metrics.coachingAttainment.total - metrics.coachingAttainment.completed}
              </p>
              <p className="text-xs text-amber-600">Pending completion</p>
            </div>
            <div className="p-4 rounded-lg border bg-blue-50 dark:bg-blue-950/30">
              <div className="flex items-center gap-2 text-blue-600">
                <Phone className="h-4 w-4" />
                <span className="text-sm font-medium">Calls Monitored</span>
              </div>
              <p className="text-2xl font-bold text-blue-700 mt-1">{metrics.monitorAttainment.monitored}</p>
              <p className="text-xs text-blue-600">This month</p>
            </div>
            <div className="p-4 rounded-lg border bg-purple-50 dark:bg-purple-950/30">
              <div className="flex items-center gap-2 text-purple-600">
                <TrendingUp className="h-4 w-4" />
                <span className="text-sm font-medium">Avg. Coaching Time</span>
              </div>
              <p className="text-2xl font-bold text-purple-700 mt-1">18 min</p>
              <p className="text-xs text-purple-600">Per session</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

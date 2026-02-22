import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Download, Activity } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface UserUtilization {
  userId: string;
  name: string;
  crmName: string;
  shiftHours: number;
  productiveMinutes: number;
  nonProductiveMinutes: number;
  utilizationPct: number;
}

export function UtilizationCard() {
  const { user, role } = useAuth();
  const [utilizations, setUtilizations] = useState<UserUtilization[]>([]);
  const [loading, setLoading] = useState(true);

  const isTeamLeaderPlus = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality'].includes(role);

  useEffect(() => {
    fetchUtilization();
  }, [user]);

  const fetchUtilization = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const today = new Date().toISOString().split('T')[0];

      // Fetch shift schedules for today
      const { data: shifts } = await (supabase as any)
        .from('shift_schedules')
        .select('user_id, shift_start, shift_end')
        .eq('shift_date', today);

      if (!shifts || shifts.length === 0) {
        setLoading(false);
        return;
      }

      const userIds = shifts.map((s: any) => s.user_id);

      // Fetch status history from user_status_history if exists, else approximate from current status
      const { data: statusData } = await supabase
        .from('user_status')
        .select('user_id, status, status_started_at')
        .in('user_id', userIds);

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name, crm_name')
        .in('user_id', userIds);

      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));
      const statusMap = new Map((statusData || []).map(s => [s.user_id, s]));

      const productiveStatuses = ['available', 'coaching', 'management_activity'];

      const results: UserUtilization[] = shifts.map((shift: any) => {
        const profile = profileMap.get(shift.user_id);
        const status = statusMap.get(shift.user_id);

        // Calculate shift duration in minutes
        const [startH, startM] = shift.shift_start.split(':').map(Number);
        const [endH, endM] = shift.shift_end.split(':').map(Number);
        const shiftMinutes = (endH * 60 + endM) - (startH * 60 + startM);

        // Approximate: if current status is productive, count time since status started
        let productiveMinutes = 0;
        if (status && productiveStatuses.includes(status.status)) {
          const statusStart = new Date(status.status_started_at);
          const now = new Date();
          productiveMinutes = Math.min(
            Math.floor((now.getTime() - statusStart.getTime()) / 60000),
            shiftMinutes
          );
        }

        const nonProductiveMinutes = Math.max(0, shiftMinutes - productiveMinutes);
        const utilizationPct = shiftMinutes > 0 ? Math.round((productiveMinutes / shiftMinutes) * 100) : 0;

        return {
          userId: shift.user_id,
          name: profile?.name || 'Unknown',
          crmName: profile?.crm_name || '',
          shiftHours: Math.round((shiftMinutes / 60) * 10) / 10,
          productiveMinutes,
          nonProductiveMinutes,
          utilizationPct,
        };
      });

      // If agent, show only self
      if (!isTeamLeaderPlus) {
        setUtilizations(results.filter(r => r.userId === user.id));
      } else {
        setUtilizations(results.sort((a, b) => b.utilizationPct - a.utilizationPct));
      }
    } catch (error) {
      console.error('Error fetching utilization:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    const headers = ['Agent', 'CRM Name', 'Shift Hours', 'Productive (min)', 'Non-Productive (min)', 'Utilization %'];
    const rows = utilizations.map(u => [u.name, u.crmName, u.shiftHours, u.productiveMinutes, u.nonProductiveMinutes, u.utilizationPct]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `utilization_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const avgUtilization = utilizations.length > 0
    ? Math.round(utilizations.reduce((s, u) => s + u.utilizationPct, 0) / utilizations.length)
    : 0;

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Utilization
          </CardTitle>
          <CardDescription>Productive time vs shift duration</CardDescription>
        </div>
        {isTeamLeaderPlus && utilizations.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Average utilization */}
        <div className="flex items-baseline gap-2">
          <span className={cn(
            "text-3xl font-bold",
            avgUtilization >= 80 ? 'text-emerald-500' :
            avgUtilization >= 60 ? 'text-amber-500' : 'text-destructive'
          )}>
            {avgUtilization}%
          </span>
          <span className="text-sm text-muted-foreground">average utilization</span>
        </div>
        <Progress value={avgUtilization} className="h-2" />

        {utilizations.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">No shift schedule data for today</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead className="text-right">Shift (hrs)</TableHead>
                <TableHead className="text-right">Productive</TableHead>
                <TableHead className="text-right">Utilization</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {utilizations.map(u => (
                <TableRow key={u.userId}>
                  <TableCell className="font-medium">{u.crmName || u.name}</TableCell>
                  <TableCell className="text-right">{u.shiftHours}h</TableCell>
                  <TableCell className="text-right">{u.productiveMinutes}m</TableCell>
                  <TableCell className="text-right">
                    <Badge variant={u.utilizationPct >= 80 ? 'default' : u.utilizationPct >= 60 ? 'secondary' : 'destructive'}>
                      {u.utilizationPct}%
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

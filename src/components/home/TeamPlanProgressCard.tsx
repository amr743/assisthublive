import { useState, useEffect } from 'react';
import { Users, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface TeamProgress {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionPct: number;
}

export function TeamPlanProgressCard() {
  const { user, role, profile } = useAuth();
  const [progress, setProgress] = useState<TeamProgress>({
    totalTasks: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    overdueTasks: 0,
    completionPct: 0,
  });

  const isManagement = ['team_leader', 'operation_manager', 'business_line_manager', 'admin'].includes(role);

  useEffect(() => {
    if (isManagement && user) {
      fetchTeamProgress();
    }
  }, [user, role]);

  const fetchTeamProgress = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];

      // Use hierarchy function to get team member tasks for today
      const { data: tasks } = await supabase
        .from('game_plan_tasks')
        .select('status, is_overdue')
        .gte('created_at', `${today}T00:00:00`)
        .lte('created_at', `${today}T23:59:59`);

      if (tasks && tasks.length > 0) {
        const completed = tasks.filter(t => t.status === 'completed').length;
        const inProg = tasks.filter(t => t.status === 'in_progress').length;
        const overdue = tasks.filter(t => t.is_overdue).length;
        setProgress({
          totalTasks: tasks.length,
          completedTasks: completed,
          inProgressTasks: inProg,
          overdueTasks: overdue,
          completionPct: Math.round((completed / tasks.length) * 100),
        });
      }
    } catch (error) {
      console.error('Error fetching team progress:', error);
    }
  };

  if (!isManagement || progress.totalTasks === 0) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Team Plan Progress</CardTitle>
        <Users className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{progress.completionPct}%</div>
        <Progress value={progress.completionPct} className="h-2 mt-2" />
        <div className="grid grid-cols-3 gap-2 mt-3">
          <div className="flex items-center gap-1 text-xs">
            <CheckCircle className="h-3 w-3 text-emerald-500" />
            <span>{progress.completedTasks} done</span>
          </div>
          <div className="flex items-center gap-1 text-xs">
            <Clock className="h-3 w-3 text-amber-500" />
            <span>{progress.inProgressTasks} active</span>
          </div>
          <div className="flex items-center gap-1 text-xs">
            <AlertTriangle className="h-3 w-3 text-destructive" />
            <span>{progress.overdueTasks} overdue</span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {progress.totalTasks} total tasks across team today
        </p>
      </CardContent>
    </Card>
  );
}

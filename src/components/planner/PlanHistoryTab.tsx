import { useState, useEffect, useCallback } from 'react';
import { Calendar as CalendarIcon, Clock, CheckSquare, AlertCircle, Timer, ChevronDown, ChevronRight, Download, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

interface HistoryPlan {
  id: string;
  plan_date: string;
  status: string;
  ai_generated: boolean;
  tasks: HistoryTask[];
  expanded: boolean;
  user_name?: string;
  crm_name?: string;
  user_id?: string;
}

interface HistoryTask {
  id: string;
  title: string;
  task_type: string;
  status: string;
  scheduled_time: string | null;
  estimated_duration_minutes: number | null;
  actual_start_time: string | null;
  actual_end_time: string | null;
  completed_at: string | null;
  priority: number | null;
}

const taskTypeColors: Record<string, string> = {
  'lead_work': 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  'follow_up': 'bg-green-500/10 text-green-500 border-green-500/30',
  'ticket': 'bg-orange-500/10 text-orange-500 border-orange-500/30',
  'coaching': 'bg-purple-500/10 text-purple-500 border-purple-500/30',
  'monitoring': 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30',
  'learning_report': 'bg-teal-500/10 text-teal-500 border-teal-500/30',
  'meeting': 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30',
  'break': 'bg-rose-500/10 text-rose-500 border-rose-500/30',
  'manual': 'bg-gray-500/10 text-gray-500 border-gray-500/30',
};

export function PlanHistoryTab() {
  const { role } = useAuth();
  const [myPlans, setMyPlans] = useState<HistoryPlan[]>([]);
  const [teamPlans, setTeamPlans] = useState<HistoryPlan[]>([]);
  const [loadingMy, setLoadingMy] = useState(true);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [historyTab, setHistoryTab] = useState('my-history');

  const isManagement = ['team_leader', 'senior_agent', 'operation_manager', 'business_line_manager', 'admin'].includes(role);

  const fetchMyPastPlans = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split('T')[0];

      const { data: plansData, error } = await supabase
        .from('daily_game_plans')
        .select('id, plan_date, status, ai_generated')
        .eq('user_id', user.id)
        .lt('plan_date', today)
        .order('plan_date', { ascending: false })
        .limit(30);

      if (error) {
        console.error('Error fetching past plans:', error);
        return;
      }

      if (!plansData || plansData.length === 0) {
        setMyPlans([]);
        return;
      }

      const planIds = plansData.map(p => p.id);
      const { data: tasksData } = await supabase
        .from('game_plan_tasks')
        .select('id, title, task_type, status, scheduled_time, estimated_duration_minutes, actual_start_time, actual_end_time, completed_at, priority, plan_id')
        .in('plan_id', planIds)
        .order('scheduled_time', { ascending: true, nullsFirst: false });

      setMyPlans(plansData.map(p => ({
        ...p,
        status: p.status || 'active',
        ai_generated: p.ai_generated || false,
        tasks: (tasksData || []).filter(t => t.plan_id === p.id).map(t => ({
          id: t.id, title: t.title, task_type: t.task_type,
          status: t.status || 'pending', scheduled_time: t.scheduled_time,
          estimated_duration_minutes: t.estimated_duration_minutes,
          actual_start_time: t.actual_start_time, actual_end_time: t.actual_end_time,
          completed_at: t.completed_at, priority: t.priority,
        })),
        expanded: false,
      })));
    } catch (err) {
      console.error('Error loading plan history:', err);
    } finally {
      setLoadingMy(false);
    }
  }, []);

  const fetchTeamPastPlans = useCallback(async () => {
    if (!isManagement) return;
    setLoadingTeam(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split('T')[0];

      // Get hierarchy members
      let memberIds: string[] = [];
      if (role === 'senior_agent') {
        const { data } = await supabase.rpc('get_small_team_members', { _user_id: user.id });
        memberIds = (data || []).filter((id: string) => id !== user.id);
      } else {
        const { data: hierarchyData } = await supabase.rpc('get_hierarchy_members', { _user_id: user.id });
        memberIds = (hierarchyData || []).filter((id: string) => id !== user.id);
      }

      if (memberIds.length === 0) {
        setTeamPlans([]);
        return;
      }

      // Get profiles
      const { data: profiles } = await supabase
        .from('profiles_public')
        .select('user_id, name, crm_name')
        .in('user_id', memberIds);

      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));

      // Get past plans for team
      const { data: plansData, error } = await supabase
        .from('daily_game_plans')
        .select('id, plan_date, status, ai_generated, user_id')
        .in('user_id', memberIds)
        .lt('plan_date', today)
        .order('plan_date', { ascending: false })
        .limit(100);

      if (error) {
        console.error('Error fetching team past plans:', error);
        return;
      }

      if (!plansData || plansData.length === 0) {
        setTeamPlans([]);
        return;
      }

      const planIds = plansData.map(p => p.id);
      const { data: tasksData } = await supabase
        .from('game_plan_tasks')
        .select('id, title, task_type, status, scheduled_time, estimated_duration_minutes, actual_start_time, actual_end_time, completed_at, priority, plan_id')
        .in('plan_id', planIds)
        .order('scheduled_time', { ascending: true, nullsFirst: false });

      setTeamPlans(plansData.map(p => {
        const profile = profileMap.get(p.user_id);
        return {
          ...p,
          status: p.status || 'active',
          ai_generated: p.ai_generated || false,
          user_name: profile?.name || 'Unknown',
          crm_name: profile?.crm_name || '',
          tasks: (tasksData || []).filter(t => t.plan_id === p.id).map(t => ({
            id: t.id, title: t.title, task_type: t.task_type,
            status: t.status || 'pending', scheduled_time: t.scheduled_time,
            estimated_duration_minutes: t.estimated_duration_minutes,
            actual_start_time: t.actual_start_time, actual_end_time: t.actual_end_time,
            completed_at: t.completed_at, priority: t.priority,
          })),
          expanded: false,
        };
      }));
    } catch (err) {
      console.error('Error loading team plan history:', err);
    } finally {
      setLoadingTeam(false);
    }
  }, [isManagement, role]);

  useEffect(() => {
    fetchMyPastPlans();
  }, [fetchMyPastPlans]);

  useEffect(() => {
    if (historyTab === 'team-history' && isManagement && teamPlans.length === 0) {
      fetchTeamPastPlans();
    }
  }, [historyTab, isManagement, fetchTeamPastPlans]);

  const toggleExpand = (planId: string, isTeam: boolean) => {
    const setter = isTeam ? setTeamPlans : setMyPlans;
    setter(prev => prev.map(p =>
      p.id === planId ? { ...p, expanded: !p.expanded } : p
    ));
  };

  const formatTime = (time: string | null) => {
    if (!time) return null;
    if (time.includes('T')) {
      return format(new Date(time), 'h:mm a');
    }
    const [hours, minutes] = time.split(':');
    const date = new Date();
    date.setHours(parseInt(hours), parseInt(minutes));
    return format(date, 'h:mm a');
  };

  const exportToExcel = (plans: HistoryPlan[], filename: string) => {
    const rows: any[] = [];

    for (const plan of plans) {
      if (plan.tasks.length === 0) {
        rows.push({
          'Date': plan.plan_date,
          'Agent': plan.user_name || 'Self',
          'CRM Name': plan.crm_name || '',
          'AI Generated': plan.ai_generated ? 'Yes' : 'No',
          'Task Title': '(No tasks)',
          'Task Type': '',
          'Status': '',
          'Scheduled Time': '',
          'Duration (min)': '',
          'Actual Start': '',
          'Actual End': '',
          'Completed At': '',
        });
        continue;
      }
      for (const task of plan.tasks) {
        rows.push({
          'Date': plan.plan_date,
          'Agent': plan.user_name || 'Self',
          'CRM Name': plan.crm_name || '',
          'AI Generated': plan.ai_generated ? 'Yes' : 'No',
          'Task Title': task.title,
          'Task Type': task.task_type.replace(/_/g, ' '),
          'Status': task.status,
          'Scheduled Time': formatTime(task.scheduled_time) || '',
          'Duration (min)': task.estimated_duration_minutes || '',
          'Actual Start': task.actual_start_time ? format(new Date(task.actual_start_time), 'h:mm a') : '',
          'Actual End': task.actual_end_time ? format(new Date(task.actual_end_time), 'h:mm a') : '',
          'Completed At': task.completed_at ? format(new Date(task.completed_at), 'h:mm a') : '',
        });
      }
    }

    if (rows.length === 0) {
      toast.error('No data to export');
      return;
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Plan History');

    // Auto-size columns
    const colWidths = Object.keys(rows[0]).map(key => ({
      wch: Math.max(key.length, ...rows.map(r => String(r[key] || '').length)) + 2
    }));
    ws['!cols'] = colWidths;

    XLSX.writeFile(wb, `${filename}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
    toast.success('Excel report exported!');
  };

  const renderPlanList = (plans: HistoryPlan[], isTeam: boolean, loading: boolean) => {
    if (loading) {
      return <div className="text-muted-foreground py-8 text-center">Loading plan history...</div>;
    }

    if (plans.length === 0) {
      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Past Plans</h3>
            <p className="text-muted-foreground text-center max-w-md">
              {isTeam
                ? "Your team members' previous plans will appear here."
                : 'Your previous daily plans will appear here after each day ends.'}
            </p>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="space-y-3">
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToExcel(plans, isTeam ? 'Team_Plan_History' : 'My_Plan_History')}
          >
            <Download className="h-4 w-4 mr-2" />
            Export to Excel
          </Button>
        </div>
        {plans.map((plan) => {
          const completedCount = plan.tasks.filter(t => t.status === 'completed').length;
          const totalCount = plan.tasks.length;

          return (
            <Card key={plan.id}>
              <CardContent className="py-4">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => toggleExpand(plan.id, isTeam)}
                >
                  <div className="flex items-center gap-3">
                    {plan.expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <div>
                      <span className="font-medium">
                        {format(new Date(plan.plan_date + 'T00:00:00'), 'EEEE, MMM d, yyyy')}
                      </span>
                      {isTeam && plan.user_name && (
                        <Badge variant="outline" className="ml-2 text-xs">{plan.user_name}</Badge>
                      )}
                      {isTeam && plan.crm_name && (
                        <Badge variant="secondary" className="ml-1 text-xs">{plan.crm_name}</Badge>
                      )}
                      {plan.ai_generated && (
                        <Badge variant="outline" className="ml-2 text-xs">AI Generated</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">
                      {completedCount}/{totalCount} completed
                    </span>
                    {totalCount > 0 && (
                      <Badge variant={completedCount === totalCount ? 'default' : 'secondary'}>
                        {Math.round((completedCount / totalCount) * 100)}%
                      </Badge>
                    )}
                  </div>
                </div>

                {plan.expanded && (
                  <div className="mt-4 space-y-2 pl-7">
                    {plan.tasks.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No tasks were recorded for this day.</p>
                    ) : (
                      plan.tasks.map((task) => (
                        <div key={task.id} className="rounded-md border p-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            {task.status === 'completed' ? (
                              <CheckSquare className="h-4 w-4 text-green-500" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-muted-foreground" />
                            )}
                            <span className={`font-medium text-sm ${task.status === 'completed' ? 'line-through text-muted-foreground' : ''}`}>
                              {task.title}
                            </span>
                            <Badge variant="outline" className={`text-xs ${taskTypeColors[task.task_type] || ''}`}>
                              {task.task_type.replace(/_/g, ' ')}
                            </Badge>
                            <Badge variant={task.status === 'completed' ? 'default' : 'secondary'} className="text-xs">
                              {task.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                            {task.scheduled_time && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                Scheduled: {formatTime(task.scheduled_time)}
                              </span>
                            )}
                            {task.estimated_duration_minutes && (
                              <span className="flex items-center gap-1">
                                <Timer className="h-3 w-3" />
                                {task.estimated_duration_minutes} min
                              </span>
                            )}
                            {task.actual_start_time && (
                              <span className="text-blue-500">
                                Started: {format(new Date(task.actual_start_time), 'h:mm a')}
                              </span>
                            )}
                            {task.actual_end_time && (
                              <span className="text-green-500">
                                Ended: {format(new Date(task.actual_end_time), 'h:mm a')}
                              </span>
                            )}
                            {task.completed_at && !task.actual_end_time && (
                              <span className="text-green-500">
                                Completed: {format(new Date(task.completed_at), 'h:mm a')}
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  };

  if (!isManagement) {
    // Non-management: just show own history with export
    return renderPlanList(myPlans, false, loadingMy);
  }

  return (
    <Tabs value={historyTab} onValueChange={setHistoryTab} className="space-y-4">
      <TabsList>
        <TabsTrigger value="my-history">
          <CalendarIcon className="h-4 w-4 mr-1" />
          My History
        </TabsTrigger>
        <TabsTrigger value="team-history">
          <Users className="h-4 w-4 mr-1" />
          Team History
        </TabsTrigger>
      </TabsList>

      <TabsContent value="my-history">
        {renderPlanList(myPlans, false, loadingMy)}
      </TabsContent>

      <TabsContent value="team-history">
        {renderPlanList(teamPlans, true, loadingTeam)}
      </TabsContent>
    </Tabs>
  );
}

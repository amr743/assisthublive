import { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, Plus, Clock, CheckSquare, Play, Users, Sparkles, Bell, AlertCircle, Timer, Pause, Lock, ChevronDown, ChevronRight, CalendarDays } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { AIPlannerChat } from '@/components/planner/AIPlannerChat';
import { TargetUserSelector } from '@/components/planner/TargetUserSelector';
import { TeamPlanPublisher } from '@/components/planner/TeamPlanPublisher';
import { PlannerCalendar } from '@/components/planner/PlannerCalendar';
import { useAuditLog } from '@/hooks/useAuditLog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface PoolDistribution {
  pool: string;
  percentage: number;
  label: string;
}

interface Task {
  id: string;
  title: string;
  description: string;
  task_type: string;
  status: string;
  scheduled_time: string | null;
  estimated_duration_minutes: number;
  actual_start_time: string | null;
  actual_end_time: string | null;
  priority: number;
  alarm_enabled: boolean;
  pool_category?: string;
  is_overdue?: boolean;
  is_locked?: boolean;
  source_type?: string;
  action_items?: any[];
}

interface TeamMemberPlan {
  userId: string;
  name: string;
  crmName: string;
  planId: string | null;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  tasks: Task[];
  expanded: boolean;
}

const DEFAULT_POOLS: PoolDistribution[] = [
  { pool: '0', percentage: 0, label: 'Zero Pool (New Leads)' },
  { pool: '1-7', percentage: 0, label: 'Pool 1-7 (Active)' },
  { pool: '8+', percentage: 0, label: 'Pool 8+ (Mature)' },
];

export default function Planner() {
  const { role, profile, user } = useAuth();
  const { logAction } = useAuditLog();
  const [activeTab, setActiveTab] = useState('my-plan');
  const [pools, setPools] = useState<PoolDistribution[]>(DEFAULT_POOLS);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [manualTaskTitle, setManualTaskTitle] = useState('');
  const [manualTaskDesc, setManualTaskDesc] = useState('');
  const [manualTaskTime, setManualTaskTime] = useState('09:00');
  const [manualTaskDuration, setManualTaskDuration] = useState(30);
  const [isGenerating, setIsGenerating] = useState(false);
  const [planExists, setPlanExists] = useState(false);
  const [showAIChat, setShowAIChat] = useState(false);
  const [showManualDialog, setShowManualDialog] = useState(false);
  const [showPublishDialog, setShowPublishDialog] = useState(false);
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [targetCrmName, setTargetCrmName] = useState<string | null>(null);
  const [teamPlans, setTeamPlans] = useState<TeamMemberPlan[]>([]);
  const [expandedActionItems, setExpandedActionItems] = useState<Set<string>>(new Set());
  const [calendarDate, setCalendarDate] = useState(new Date());

  // Role-based tab name
  const isBasicAgent = role === 'agent' || role === 'trainee';
  const pageTitle = isBasicAgent ? 'My Daily Workflow' : 'Planner';
  const canGeneratePlans = ['team_leader', 'coach', 'senior_agent', 'operation_manager', 'business_line_manager', 'admin', 'trainer'].includes(role);
  const canPublish = ['team_leader', 'senior_agent', 'operation_manager', 'business_line_manager', 'admin'].includes(role);

  useEffect(() => {
    fetchTodaysPlan();
  }, []);

  const fetchTodaysPlan = async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const today = new Date().toISOString().split('T')[0];

      const { data: planData } = await supabase
        .from('daily_game_plans')
        .select('*')
        .eq('user_id', authUser.id)
        .eq('plan_date', today)
        .single();

      if (planData) {
        setPlanExists(true);
        
        const { data: tasksData } = await supabase
          .from('game_plan_tasks')
          .select('*')
          .eq('plan_id', planData.id)
          .order('scheduled_time', { ascending: true, nullsFirst: false })
          .order('priority', { ascending: true });

        if (tasksData) {
          const now = new Date();
          const currentTime = format(now, 'HH:mm');
          
          setTasks(tasksData.map(t => ({
            ...t,
            is_overdue: t.scheduled_time && t.status !== 'completed' && t.scheduled_time < currentTime,
            action_items: Array.isArray(t.action_items) ? t.action_items : []
          })));
        }

        const rules = planData.plan_rules as { poolDistributions?: PoolDistribution[] } | null;
        if (rules?.poolDistributions) {
          setPools(prev => prev.map(p => {
            const saved = rules.poolDistributions?.find((s) => s.pool === p.pool);
            return saved ? { ...p, percentage: saved.percentage } : p;
          }));
        }
      }
    } catch (error) {
      console.error('Error fetching plan:', error);
    }
  };

  const fetchTeamPlans = async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const today = new Date().toISOString().split('T')[0];
      const currentTime = format(new Date(), 'HH:mm');

      // Get hierarchy member IDs
      let memberIds: string[] = [];
      if (role === 'senior_agent') {
        const { data } = await supabase.rpc('get_small_team_members', { _user_id: authUser.id });
        memberIds = (data || []).filter((id: string) => id !== authUser.id);
      } else {
        const { data: teamId } = await supabase.rpc('get_user_team_id', { _user_id: authUser.id });
        if (teamId) {
          const { data } = await supabase.rpc('get_team_member_ids', { _team_id: teamId });
          memberIds = (data || []).filter((id: string) => id !== authUser.id);
        }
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

      // Get plans for today
      const { data: plans } = await supabase
        .from('daily_game_plans')
        .select('id, user_id')
        .in('user_id', memberIds)
        .eq('plan_date', today);

      // Get tasks for these plans
      const planIds = (plans || []).map(p => p.id);
      let allTasks: any[] = [];
      if (planIds.length > 0) {
        const { data: tasksData } = await supabase
          .from('game_plan_tasks')
          .select('*')
          .in('plan_id', planIds)
          .order('priority', { ascending: true });
        allTasks = tasksData || [];
      }

      // Build team plan view
      const memberPlans: TeamMemberPlan[] = (profiles || []).map(p => {
        const plan = (plans || []).find(pl => pl.user_id === p.user_id);
        const memberTasks = plan ? allTasks.filter(t => t.plan_id === plan.id) : [];
        const completedTasks = memberTasks.filter(t => t.status === 'completed').length;
        const overdueTasks = memberTasks.filter(t => t.scheduled_time && t.status !== 'completed' && t.scheduled_time < currentTime).length;

        return {
          userId: p.user_id,
          name: p.name || 'Unknown',
          crmName: p.crm_name || '',
          planId: plan?.id || null,
          totalTasks: memberTasks.length,
          completedTasks,
          overdueTasks,
          tasks: memberTasks.map(t => ({
            ...t,
            is_overdue: t.scheduled_time && t.status !== 'completed' && t.scheduled_time < currentTime,
            action_items: Array.isArray(t.action_items) ? t.action_items : []
          })),
          expanded: false
        };
      });

      setTeamPlans(memberPlans);
    } catch (error) {
      console.error('Error fetching team plans:', error);
    }
  };

  useEffect(() => {
    if (activeTab === 'team-plans' && !isBasicAgent) {
      fetchTeamPlans();
    }
  }, [activeTab]);

  const handleGeneratePlan = async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return;

    setIsGenerating(true);

    try {
      const manualTasks = manualTaskTitle ? [{
        title: manualTaskTitle,
        description: manualTaskDesc,
        scheduled_time: manualTaskTime,
        estimated_duration_minutes: manualTaskDuration,
        priority: 1
      }] : [];

      const { data, error } = await supabase.functions.invoke('generate-game-plan', {
        body: {
          userId: targetUserId || authUser.id,
          planDate: new Date().toISOString().split('T')[0],
          poolDistributions: pools.filter(p => p.percentage > 0),
          manualTasks,
          targetCrmName
        }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('Game plan generated!');
        setTasks(data.tasks);
        setPlanExists(true);
        setManualTaskTitle('');
        setManualTaskDesc('');
        setManualTaskTime('09:00');
        setManualTaskDuration(30);
        setShowManualDialog(false);
        logAction('form_submit', 'Generated manual game plan', 'plan', undefined, { taskCount: data.tasks?.length });
      } else {
        toast.error(data?.message || 'Failed to generate plan');
      }
    } catch (error: any) {
      console.error('Error generating plan:', error);
      toast.error(error.message || 'Failed to generate plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAIPlanGenerated = async (generatedTasks: any[]) => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return;

    setIsGenerating(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const effectiveUserId = targetUserId || authUser.id;

      const { data: existingPlan } = await supabase
        .from('daily_game_plans')
        .select('id')
        .eq('user_id', effectiveUserId)
        .eq('plan_date', today)
        .single();

      let planId: string;

      if (existingPlan) {
        planId = existingPlan.id;
      } else {
        const { data: newPlan, error: planError } = await supabase
          .from('daily_game_plans')
          .insert({
            user_id: effectiveUserId,
            created_by: authUser.id,
            plan_date: today,
            ai_generated: true,
            target_user_crm_name: targetCrmName,
            plan_rules: { poolDistributions: [] }
          })
          .select()
          .single();

        if (planError) throw planError;
        planId = newPlan.id;
      }

      const tasksToInsert = generatedTasks.map((task, idx) => ({
        plan_id: planId,
        user_id: effectiveUserId,
        title: task.title,
        description: task.description || '',
        task_type: task.task_type,
        scheduled_time: task.scheduled_time,
        estimated_duration_minutes: task.estimated_duration_minutes || 30,
        priority: task.priority || idx + 1,
        status: 'pending',
        alarm_enabled: true
      }));

      const { error: tasksError } = await supabase
        .from('game_plan_tasks')
        .insert(tasksToInsert);

      if (tasksError) throw tasksError;

      setPlanExists(true);
      fetchTodaysPlan();
      toast.success('AI plan saved successfully!');
    } catch (error: any) {
      console.error('Error saving AI plan:', error);
      toast.error(error.message || 'Failed to save plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTaskComplete = async (taskId: string) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({ 
          status: 'completed',
          completed_at: new Date().toISOString(),
          actual_end_time: new Date().toISOString(),
          is_overdue: task?.is_overdue || false
        })
        .eq('id', taskId);

      if (error) throw error;

      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'completed' } : t
      ));
      toast.success('Task completed!');
      logAction('status_change', `Completed task: ${task?.title || taskId}`, 'task', taskId);
    } catch (error) {
      console.error('Error completing task:', error);
    }
  };

  const handleTaskStart = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({ 
          status: 'in_progress',
          actual_start_time: new Date().toISOString()
        })
        .eq('id', taskId);

      if (error) throw error;

      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'in_progress', actual_start_time: new Date().toISOString() } : t
      ));
      toast.success('Task started!');
      const task = tasks.find(t => t.id === taskId);
      logAction('status_change', `Started task: ${task?.title || taskId}`, 'task', taskId);
    } catch (error) {
      console.error('Error starting task:', error);
    }
  };

  const toggleActionItems = (taskId: string) => {
    setExpandedActionItems(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const toggleTeamMemberExpand = (userId: string) => {
    setTeamPlans(prev => prev.map(p =>
      p.userId === userId ? { ...p, expanded: !p.expanded } : p
    ));
  };

  const completedCount = tasks.filter(t => t.status === 'completed').length;
  const progressPercent = tasks.length > 0 ? (completedCount / tasks.length) * 100 : 0;
  const overdueCount = tasks.filter(t => t.is_overdue && t.status !== 'completed').length;

  const taskTypeColors: Record<string, string> = {
    'lead_work': 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    'follow_up': 'bg-green-500/10 text-green-500 border-green-500/30',
    'ticket': 'bg-orange-500/10 text-orange-500 border-orange-500/30',
    'coaching': 'bg-purple-500/10 text-purple-500 border-purple-500/30',
    'manual': 'bg-gray-500/10 text-gray-500 border-gray-500/30',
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

  const renderTaskCard = (task: Task, readonly: boolean = false) => (
    <Card 
      key={task.id} 
      className={`${task.status === 'completed' ? 'opacity-60' : ''} ${task.is_overdue && task.status !== 'completed' ? 'border-destructive/50' : ''}`}
    >
      <CardContent className="flex items-center gap-4 py-4">
        {!readonly && (
          <Checkbox
            checked={task.status === 'completed'}
            onCheckedChange={() => task.status !== 'completed' && handleTaskComplete(task.id)}
            disabled={task.status === 'completed'}
          />
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`font-medium ${task.status === 'completed' ? 'line-through' : ''}`}>
              {task.title}
            </span>
            <Badge variant="outline" className={taskTypeColors[task.task_type] || ''}>
              {task.task_type.replace('_', ' ')}
            </Badge>
            {task.is_locked && (
              <Badge variant="secondary" className="text-xs gap-1">
                <Lock className="h-3 w-3" />
                Booked
              </Badge>
            )}
            {task.alarm_enabled && (
              <Bell className="h-4 w-4 text-yellow-500" />
            )}
            {task.is_overdue && task.status !== 'completed' && (
              <Badge variant="destructive" className="text-xs">
                <AlertCircle className="mr-1 h-3 w-3" />
                Overdue
              </Badge>
            )}
          </div>
          {task.description && (
            <p className="text-sm text-muted-foreground mt-1 whitespace-pre-line line-clamp-3">{task.description}</p>
          )}
          {/* Action items expand/collapse */}
          {task.action_items && task.action_items.length > 0 && (
            <div className="mt-2">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-6 px-2"
                onClick={() => toggleActionItems(task.id)}
              >
                {expandedActionItems.has(task.id) ? <ChevronDown className="h-3 w-3 mr-1" /> : <ChevronRight className="h-3 w-3 mr-1" />}
                {task.action_items.length} student{task.action_items.length !== 1 ? 's' : ''}
              </Button>
              {expandedActionItems.has(task.id) && (
                <div className="mt-1 ml-2 space-y-1 text-xs text-muted-foreground border-l-2 border-muted pl-3">
                  {task.action_items.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="font-medium">{item.student_name}</span>
                      <span className="text-muted-foreground/60">({item.student_id})</span>
                      {item.student_level && <Badge variant="outline" className="text-[10px] h-4">{item.student_level}</Badge>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
            {task.scheduled_time && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatTime(task.scheduled_time)}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Timer className="h-3 w-3" />
              {task.estimated_duration_minutes} min
            </span>
            {task.actual_start_time && (
              <span className="text-blue-500">Started {format(new Date(task.actual_start_time), 'h:mm a')}</span>
            )}
          </div>
        </div>
        {!readonly && (
          <div className="flex items-center gap-2">
            {task.status === 'pending' && task.pool_category && (
              <Badge variant="secondary">Pool {task.pool_category}</Badge>
            )}
            {task.status === 'pending' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTaskStart(task.id)}
              >
                <Play className="h-3 w-3 mr-1" />
                Start
              </Button>
            )}
            {task.status === 'in_progress' && (
              <Badge className="bg-blue-500">In Progress</Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{pageTitle}</h1>
          <p className="text-muted-foreground">
            {isBasicAgent ? 'Your daily tasks and workflow' : 'AI-powered schedule and task planning'}
          </p>
        </div>
        {canGeneratePlans && (
          <div className="flex gap-2">
            {canPublish && (
              <Button variant="outline" onClick={() => setShowPublishDialog(true)}>
                <Users className="mr-2 h-4 w-4" />
                Publish to Team
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowAIChat(true)}>
              <Sparkles className="mr-2 h-4 w-4" />
              AI Generate
            </Button>
            <Dialog open={showManualDialog} onOpenChange={setShowManualDialog}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Manual Plan
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Generate Daily Game Plan</DialogTitle>
                  <DialogDescription>
                    Configure lead pool distribution and add manual tasks with time scheduling
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <TargetUserSelector
                    selectedUserId={targetUserId}
                    onUserSelect={(userId, crmName) => {
                      setTargetUserId(userId);
                      setTargetCrmName(crmName);
                    }}
                  />

                  <div className="space-y-3">
                    <Label>Lead Pool Distribution</Label>
                    {pools.map((pool, idx) => (
                      <div key={pool.pool} className="flex items-center gap-3">
                        <span className="text-sm w-40">{pool.label}</span>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          value={pool.percentage}
                          onChange={(e) => {
                            const newPools = [...pools];
                            newPools[idx].percentage = parseInt(e.target.value) || 0;
                            setPools(newPools);
                          }}
                          className="w-20"
                        />
                        <span className="text-sm text-muted-foreground">%</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <Label>Add Manual Task (Optional)</Label>
                    <Input
                      placeholder="Task title"
                      value={manualTaskTitle}
                      onChange={(e) => setManualTaskTitle(e.target.value)}
                    />
                    <Textarea
                      placeholder="Task description"
                      value={manualTaskDesc}
                      onChange={(e) => setManualTaskDesc(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <Label className="text-xs">Scheduled Time</Label>
                        <Input
                          type="time"
                          value={manualTaskTime}
                          onChange={(e) => setManualTaskTime(e.target.value)}
                        />
                      </div>
                      <div className="flex-1">
                        <Label className="text-xs">Duration (min)</Label>
                        <Input
                          type="number"
                          min="5"
                          max="480"
                          value={manualTaskDuration}
                          onChange={(e) => setManualTaskDuration(parseInt(e.target.value) || 30)}
                        />
                      </div>
                    </div>
                  </div>

                  <Button 
                    onClick={handleGeneratePlan} 
                    className="w-full"
                    disabled={isGenerating}
                  >
                    {isGenerating ? 'Generating...' : 'Generate Game Plan'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      {/* AI Planner Chat */}
      <AIPlannerChat
        open={showAIChat}
        onOpenChange={setShowAIChat}
        onPlanGenerated={handleAIPlanGenerated}
      />

      {/* Team Plan Publisher */}
      <TeamPlanPublisher
        open={showPublishDialog}
        onOpenChange={setShowPublishDialog}
        onPublished={() => {
          if (activeTab === 'team-plans') fetchTeamPlans();
        }}
      />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Tasks</CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tasks.length}</div>
            <p className="text-xs text-muted-foreground">Total scheduled</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <Play className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">Tasks done</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{overdueCount}</div>
            <p className="text-xs text-muted-foreground">Need attention</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Progress</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(progressPercent)}%</div>
            <Progress value={progressPercent} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="my-plan">
            {isBasicAgent ? 'My Daily Workflow' : 'My Game Plan'}
          </TabsTrigger>
          {!isBasicAgent && <TabsTrigger value="team-plans">Team Plans</TabsTrigger>}
          <TabsTrigger value="calendar">
            <CalendarDays className="h-4 w-4 mr-1" />
            Calendar
          </TabsTrigger>
        </TabsList>

        <TabsContent value="my-plan" className="space-y-4">
          {!planExists && tasks.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Plan Generated Yet</h3>
                <p className="text-muted-foreground text-center mb-4">
                  {canGeneratePlans 
                    ? "Use 'AI Generate' for natural language or 'Manual Plan' for detailed configuration"
                    : "Your team leader will assign your daily tasks"}
                </p>
                {canGeneratePlans && (
                  <Button onClick={() => setShowAIChat(true)}>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate with AI
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => renderTaskCard(task))}
            </div>
          )}
        </TabsContent>

        {!isBasicAgent && (
          <TabsContent value="team-plans">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Team Game Plans</h2>
                  <p className="text-sm text-muted-foreground">View and manage your team's daily plans</p>
                </div>
                {canPublish && (
                  <Button variant="outline" size="sm" onClick={() => setShowPublishDialog(true)}>
                    <Users className="mr-2 h-4 w-4" />
                    Publish Plans
                  </Button>
                )}
              </div>

              {teamPlans.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No team plans for today. Use "Publish to Team" to create plans for your team members.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {teamPlans.map((member) => (
                    <Card key={member.userId}>
                      <CardContent className="py-4">
                        <div
                          className="flex items-center justify-between cursor-pointer"
                          onClick={() => toggleTeamMemberExpand(member.userId)}
                        >
                          <div className="flex items-center gap-3">
                            {member.expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            <div>
                              <span className="font-medium">{member.name}</span>
                              {member.crmName && (
                                <Badge variant="outline" className="ml-2 text-xs">{member.crmName}</Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {member.totalTasks === 0 ? (
                              <Badge variant="secondary">No Plan</Badge>
                            ) : (
                              <>
                                <span className="text-sm text-muted-foreground">
                                  {member.completedTasks}/{member.totalTasks} done
                                </span>
                                {member.overdueTasks > 0 && (
                                  <Badge variant="destructive" className="text-xs">
                                    {member.overdueTasks} overdue
                                  </Badge>
                                )}
                                <Progress value={member.totalTasks > 0 ? (member.completedTasks / member.totalTasks) * 100 : 0} className="w-24" />
                              </>
                            )}
                          </div>
                        </div>

                        {member.expanded && member.tasks.length > 0 && (
                          <div className="mt-4 space-y-2 pl-8">
                            {member.tasks.map((task) => renderTaskCard(task, true))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        )}

        <TabsContent value="calendar">
          <PlannerCalendar
            tasks={tasks}
            selectedDate={calendarDate}
            onDateChange={(date) => setCalendarDate(date)}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

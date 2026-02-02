import { useState, useEffect } from 'react';
import { Calendar, Plus, Clock, CheckSquare, Play, Users, Sparkles, Bell, AlertCircle } from 'lucide-react';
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
  priority: number;
  alarm_enabled: boolean;
  pool_category?: string;
}

const DEFAULT_POOLS: PoolDistribution[] = [
  { pool: '0', percentage: 0, label: 'Zero Pool (New Leads)' },
  { pool: '1-7', percentage: 0, label: 'Pool 1-7 (Active)' },
  { pool: '8+', percentage: 0, label: 'Pool 8+ (Mature)' },
];

export default function Planner() {
  const { role, profile } = useAuth();
  const [activeTab, setActiveTab] = useState('my-plan');
  const [pools, setPools] = useState<PoolDistribution[]>(DEFAULT_POOLS);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [manualTaskTitle, setManualTaskTitle] = useState('');
  const [manualTaskDesc, setManualTaskDesc] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [planExists, setPlanExists] = useState(false);

  // Role-based tab name
  const isBasicAgent = role === 'agent' || role === 'trainee';
  const pageTitle = isBasicAgent ? 'My Daily Workflow' : 'Planner';
  const canGeneratePlans = ['team_leader', 'coach', 'senior_agent', 'operation_manager', 'business_line_manager', 'admin', 'trainer'].includes(role);

  useEffect(() => {
    fetchTodaysPlan();
  }, []);

  const fetchTodaysPlan = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split('T')[0];

      const { data: planData } = await supabase
        .from('daily_game_plans')
        .select('*')
        .eq('user_id', user.id)
        .eq('plan_date', today)
        .single();

      if (planData) {
        setPlanExists(true);
        
        // Fetch tasks
        const { data: tasksData } = await supabase
          .from('game_plan_tasks')
          .select('*')
          .eq('plan_id', planData.id)
          .order('priority', { ascending: true });

        if (tasksData) {
          setTasks(tasksData);
        }

        // Load pool distributions from plan rules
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

  const handleGeneratePlan = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setIsGenerating(true);

    try {
      const manualTasks = manualTaskTitle ? [{
        title: manualTaskTitle,
        description: manualTaskDesc,
        priority: 1
      }] : [];

      const { data, error } = await supabase.functions.invoke('generate-game-plan', {
        body: {
          userId: user.id,
          planDate: new Date().toISOString().split('T')[0],
          poolDistributions: pools.filter(p => p.percentage > 0),
          manualTasks
        }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('Game plan generated!');
        setTasks(data.tasks);
        setPlanExists(true);
        setManualTaskTitle('');
        setManualTaskDesc('');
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

  const handleTaskComplete = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({ 
          status: 'completed',
          completed_at: new Date().toISOString()
        })
        .eq('id', taskId);

      if (error) throw error;

      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'completed' } : t
      ));
      toast.success('Task completed!');
    } catch (error) {
      console.error('Error completing task:', error);
    }
  };

  const completedCount = tasks.filter(t => t.status === 'completed').length;
  const progressPercent = tasks.length > 0 ? (completedCount / tasks.length) * 100 : 0;

  const taskTypeColors: Record<string, string> = {
    'lead_work': 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    'follow_up': 'bg-green-500/10 text-green-500 border-green-500/30',
    'ticket': 'bg-orange-500/10 text-orange-500 border-orange-500/30',
    'manual': 'bg-purple-500/10 text-purple-500 border-purple-500/30',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{pageTitle}</h1>
          <p className="text-muted-foreground">
            {isBasicAgent ? 'Your daily tasks and workflow' : 'Schedule and task planning'}
          </p>
        </div>
        {canGeneratePlans && (
          <Dialog>
            <DialogTrigger asChild>
              <Button>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Plan
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Generate Daily Game Plan</DialogTitle>
                <DialogDescription>
                  Configure lead pool distribution and add manual tasks
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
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
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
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
          <TabsTrigger value="my-plan">My Game Plan</TabsTrigger>
          {!isBasicAgent && <TabsTrigger value="team-plans">Team Plans</TabsTrigger>}
        </TabsList>

        <TabsContent value="my-plan" className="space-y-4">
          {!planExists && tasks.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Plan Generated Yet</h3>
                <p className="text-muted-foreground text-center mb-4">
                  {canGeneratePlans 
                    ? "Click 'Generate Plan' to create your daily game plan"
                    : "Your team leader will assign your daily tasks"}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <Card key={task.id} className={task.status === 'completed' ? 'opacity-60' : ''}>
                  <CardContent className="flex items-center gap-4 py-4">
                    <Checkbox
                      checked={task.status === 'completed'}
                      onCheckedChange={() => task.status !== 'completed' && handleTaskComplete(task.id)}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`font-medium ${task.status === 'completed' ? 'line-through' : ''}`}>
                          {task.title}
                        </span>
                        <Badge variant="outline" className={taskTypeColors[task.task_type] || ''}>
                          {task.task_type.replace('_', ' ')}
                        </Badge>
                        {task.alarm_enabled && (
                          <Bell className="h-4 w-4 text-yellow-500" />
                        )}
                      </div>
                      {task.description && (
                        <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                      )}
                      {task.scheduled_time && (
                        <p className="text-xs text-muted-foreground mt-1">
                          <Clock className="inline h-3 w-3 mr-1" />
                          {task.scheduled_time}
                        </p>
                      )}
                    </div>
                    {task.status === 'pending' && task.pool_category && (
                      <Badge variant="secondary">Pool {task.pool_category}</Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {!isBasicAgent && (
          <TabsContent value="team-plans">
            <Card>
              <CardHeader>
                <CardTitle>Team Game Plans</CardTitle>
                <CardDescription>View and manage your team's daily plans</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Team plan overview coming soon</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

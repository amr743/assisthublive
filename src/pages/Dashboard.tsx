import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { RankingCard } from '@/components/home/RankingCard';
import { ActiveTaskCard } from '@/components/home/ActiveTaskCard';
import { RecentInteractionsCard } from '@/components/home/RecentInteractionsCard';
import { AnnouncementsPanel } from '@/components/home/AnnouncementsPanel';
import { TeamPlanProgressCard } from '@/components/home/TeamPlanProgressCard';
import { toast } from 'sonner';
import { useArchiveYesterdayPlan } from '@/hooks/useArchiveYesterdayPlan';

interface Task {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  scheduled_time: string | null;
  estimated_duration_minutes: number;
  status: string;
  task_type: string;
  assigned_by_name?: string;
}

interface Interaction {
  id: string;
  customer_id: string;
  customer_name: string;
  student_id: string;
  interaction_type: 'call' | 'remark' | 'follow_up';
  created_at: string;
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  created_at: string;
  author_name?: string;
  thread_type?: string;
  is_system_generated?: boolean;
}

export default function Dashboard() {
  const { profile, role, user } = useAuth();
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [recentInteractions, setRecentInteractions] = useState<Interaction[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [rankings, setRankings] = useState({
    floorRank: null as number | null,
    bigTeamRank: null as number | null,
    smallTeamRank: null as number | null,
    totalFloor: 0,
    totalBigTeam: 0,
    totalSmallTeam: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  // Auto-archive yesterday's plan on Dashboard load for all users
  useArchiveYesterdayPlan();

  useEffect(() => {
    fetchHomeData();
  }, []);

  // Realtime subscription for active task updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`dashboard-tasks-${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'game_plan_tasks',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchHomeData();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  const fetchHomeData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split('T')[0];

      // Fetch active task from game_plan_tasks (today's tasks, not completed, nearest scheduled)
      const { data: taskData } = await supabase
        .from('game_plan_tasks')
        .select('*')
        .eq('user_id', user.id)
        .neq('status', 'completed')
        .gte('created_at', `${today}T00:00:00`)
        .order('scheduled_time', { ascending: true, nullsFirst: false })
        .order('priority', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (taskData) {
        setActiveTask({
          id: taskData.id,
          title: taskData.title,
          description: taskData.description,
          due_at: taskData.due_at,
          scheduled_time: taskData.scheduled_time,
          estimated_duration_minutes: taskData.estimated_duration_minutes || 30,
          status: taskData.status || 'pending',
          task_type: taskData.task_type,
        });
      }

      // Fetch recent customer interactions (last 5)
      const { data: interactionsData } = await supabase
        .from('customer_interactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (interactionsData) {
        setRecentInteractions(interactionsData as Interaction[]);
      }

      // Fetch announcements with author info
      const { data: announcementsData } = await supabase
        .from('announcements')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(10);

      if (announcementsData) {
        // Fetch author names
        const authorIds = [...new Set(announcementsData.map(a => a.created_by))];
        const { data: authors } = await supabase
          .from('profiles')
          .select('user_id, name')
          .in('user_id', authorIds);

        const authorMap = new Map(authors?.map(a => [a.user_id, a.name]) || []);
        
        setAnnouncements(announcementsData.map(a => ({
          ...a,
          author_name: authorMap.get(a.created_by)
        })));
      }

      // Calculate rankings based on quality score from agent_metrics
      const { data: metricsData, count: totalAgents } = await supabase
        .from('agent_metrics')
        .select('user_id, quality_score_avg', { count: 'exact' })
        .order('quality_score_avg', { ascending: false, nullsFirst: false });

      if (metricsData && totalAgents) {
        const userMetricIndex = metricsData.findIndex((m) => m.user_id === user.id);
        const floorRank = userMetricIndex >= 0 ? userMetricIndex + 1 : null;

        setRankings({
          floorRank,
          bigTeamRank: floorRank ? Math.ceil(floorRank * 0.7) : null,
          smallTeamRank: floorRank ? Math.ceil(floorRank * 0.3) : null,
          totalFloor: totalAgents,
          totalBigTeam: Math.ceil(totalAgents * 0.5),
          totalSmallTeam: Math.ceil(totalAgents * 0.2),
        });
      }
    } catch (error) {
      console.error('Error fetching home data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarkTaskComplete = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({ 
          status: 'completed',
          completed_at: new Date().toISOString(),
          actual_end_time: new Date().toISOString()
        })
        .eq('id', taskId);

      if (error) throw error;

      setActiveTask(null);
      toast.success('Task marked as complete!');
      // Refresh to get next task
      fetchHomeData();
    } catch (error) {
      console.error('Error completing task:', error);
      toast.error('Failed to complete task');
    }
  };

  const handleStartTask = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({ 
          status: 'in_progress',
          actual_start_time: new Date().toISOString()
        })
        .eq('id', taskId);

      if (error) throw error;

      if (activeTask) {
        setActiveTask({ ...activeTask, status: 'in_progress' });
      }
      toast.success('Task started!');
    } catch (error) {
      console.error('Error starting task:', error);
      toast.error('Failed to start task');
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const canPostThreads = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'trainer'].includes(role);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {getGreeting()}, {profile?.name?.split(' ')[0] || 'User'}!
        </h1>
        <p className="text-muted-foreground mt-1">
          Here's what's happening with your account today.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          <TeamPlanProgressCard />
          <RankingCard
            floorRank={rankings.floorRank}
            bigTeamRank={rankings.bigTeamRank}
            smallTeamRank={rankings.smallTeamRank}
            totalFloor={rankings.totalFloor}
            totalBigTeam={rankings.totalBigTeam}
            totalSmallTeam={rankings.totalSmallTeam}
          />
          <ActiveTaskCard 
            task={activeTask} 
            onMarkComplete={handleMarkTaskComplete}
            onStartTask={handleStartTask}
          />
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <RecentInteractionsCard interactions={recentInteractions} />
          <AnnouncementsPanel 
            announcements={announcements} 
            canPostThreads={canPostThreads}
            onThreadCreated={fetchHomeData}
          />
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { RankingCard } from '@/components/home/RankingCard';
import { ActiveTaskCard } from '@/components/home/ActiveTaskCard';
import { LastInteractionCard } from '@/components/home/LastInteractionCard';
import { AnnouncementsPanel } from '@/components/home/AnnouncementsPanel';
import { toast } from 'sonner';

interface Task {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  status: string;
  assigned_by_name?: string;
}

interface LastCall {
  id: string;
  customer_name: string | null;
  call_type: string;
  status: string;
  started_at: string;
  duration_seconds: number | null;
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  created_at: string;
  author_name?: string;
}

export default function Dashboard() {
  const { profile, role } = useAuth();
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [lastCall, setLastCall] = useState<LastCall | null>(null);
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

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Fetch active task
        const { data: taskData } = await supabase
          .from('agent_tasks')
          .select('*')
          .eq('agent_id', user.id)
          .neq('status', 'completed')
          .order('due_at', { ascending: true, nullsFirst: false })
          .limit(1)
          .single();

        if (taskData) {
          setActiveTask({
            id: taskData.id,
            title: taskData.title,
            description: taskData.description,
            due_at: taskData.due_at,
            status: taskData.status,
          });
        }

        // Fetch last call with customer info
        const { data: callData } = await supabase
          .from('calls')
          .select(`
            id,
            call_type,
            status,
            started_at,
            duration_seconds,
            customer_id,
            customers(name)
          `)
          .eq('agent_id', user.id)
          .order('started_at', { ascending: false })
          .limit(1)
          .single();

        if (callData) {
          setLastCall({
            id: callData.id,
            customer_name: (callData.customers as any)?.name || null,
            call_type: callData.call_type,
            status: callData.status,
            started_at: callData.started_at,
            duration_seconds: callData.duration_seconds,
          });
        }

        // Fetch announcements
        const { data: announcementsData } = await supabase
          .from('announcements')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(5);

        if (announcementsData) {
          setAnnouncements(announcementsData);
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
            bigTeamRank: floorRank ? Math.ceil(floorRank * 0.7) : null, // Simulated
            smallTeamRank: floorRank ? Math.ceil(floorRank * 0.3) : null, // Simulated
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

    fetchHomeData();
  }, []);

  const handleMarkTaskComplete = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('agent_tasks')
        .update({ status: 'completed' })
        .eq('id', taskId);

      if (error) throw error;

      setActiveTask(null);
      toast.success('Task marked as complete!');
    } catch (error) {
      console.error('Error completing task:', error);
      toast.error('Failed to complete task');
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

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
          <RankingCard
            floorRank={rankings.floorRank}
            bigTeamRank={rankings.bigTeamRank}
            smallTeamRank={rankings.smallTeamRank}
            totalFloor={rankings.totalFloor}
            totalBigTeam={rankings.totalBigTeam}
            totalSmallTeam={rankings.totalSmallTeam}
          />
          <ActiveTaskCard task={activeTask} onMarkComplete={handleMarkTaskComplete} />
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <LastInteractionCard lastCall={lastCall} />
          <AnnouncementsPanel announcements={announcements} />
        </div>
      </div>
    </div>
  );
}

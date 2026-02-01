import { Phone, Clock, Star, TrendingUp, Users, AlertTriangle } from 'lucide-react';
import { StatCard } from '@/components/dashboard/StatCard';
import { CAREScoreCard } from '@/components/dashboard/CAREScoreCard';
import { RecentCallsTable } from '@/components/dashboard/RecentCallsTable';
import { PerformanceChart } from '@/components/dashboard/PerformanceChart';
import { useAuth } from '@/contexts/AuthContext';
import { mockCallTranscripts, mockAgents } from '@/data/mockData';

export default function Dashboard() {
  const { role, profile } = useAuth();

  // Calculate stats based on role
  const getStats = () => {
    if (role === 'agent') {
      const agentCalls = mockCallTranscripts.filter(c => c.agentId === profile?.user_id);
      const avgCareScore = agentCalls.length > 0 
        ? Math.round(agentCalls.reduce((sum, c) => sum + c.careAnalysis.overallScore, 0) / agentCalls.length)
        : 0;
      
      return {
        callsHandled: 156,
        avgHandleTime: '4:12',
        customerSatisfaction: 4.5,
        careScore: avgCareScore || 85,
        referralScore: 72
      };
    }
    
    // Team leader or higher - for demo, show all agents for management roles
    const isManagement = ['business_line_manager', 'operation_manager', 'admin'].includes(role);
    const agents = isManagement ? mockAgents : mockAgents.filter(a => a.teamId === profile?.team_id);
    const agentsToUse = agents.length > 0 ? agents : mockAgents;
    const totalCalls = agentsToUse.reduce((sum, a) => sum + a.callsHandled, 0);
    const avgSatisfaction = agentsToUse.reduce((sum, a) => sum + a.customerSatisfaction, 0) / agentsToUse.length;
    const avgReferral = Math.round(agentsToUse.reduce((sum, a) => sum + a.referralScore, 0) / agentsToUse.length);
    
    return {
      callsHandled: totalCalls,
      avgHandleTime: '4:02',
      customerSatisfaction: avgSatisfaction.toFixed(1),
      careScore: 87,
      referralScore: avgReferral,
      teamSize: agentsToUse.length,
      flaggedCalls: mockCallTranscripts.filter(c => c.status === 'flagged').length
    };
  };

  const stats = getStats();

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {role === 'agent' ? 'My Dashboard' : role === 'team_leader' ? 'Team Dashboard' : ['business_line_manager', 'operation_manager', 'admin'].includes(role) ? 'Operations Dashboard' : 'Dashboard'}
        </h1>
        <p className="text-muted-foreground mt-1">
          {role === 'agent' 
            ? 'Track your performance and coaching recommendations'
            : 'Monitor team performance and key metrics'}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Calls Handled"
          value={stats.callsHandled}
          change={12}
          icon={Phone}
          iconColor="text-primary"
        />
        <StatCard
          title="Avg Handle Time"
          value={stats.avgHandleTime}
          change={-5}
          icon={Clock}
          iconColor="text-accent"
        />
        <StatCard
          title="Customer Satisfaction"
          value={stats.customerSatisfaction}
          change={8}
          icon={Star}
          iconColor="text-warning"
        />
        <StatCard
          title="Referral Score"
          value={stats.referralScore}
          change={15}
          icon={TrendingUp}
          iconColor="text-success"
        />
      </div>

      {/* Management specific stats */}
      {['team_leader', 'operation_manager', 'business_line_manager', 'admin'].includes(role) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <StatCard
            title={['business_line_manager', 'operation_manager', 'admin'].includes(role) ? 'Total Agents' : 'Team Members'}
            value={stats.teamSize || 0}
            icon={Users}
            iconColor="text-primary"
          />
          <StatCard
            title="Flagged Calls"
            value={stats.flaggedCalls || 0}
            icon={AlertTriangle}
            iconColor="text-destructive"
          />
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <PerformanceChart />
        </div>
        <div>
          <CAREScoreCard
            compassion={82}
            accountability={88}
            resolution={90}
            empathy={85}
            overall={stats.careScore}
          />
        </div>
      </div>

      {/* Recent Calls */}
      <RecentCallsTable calls={mockCallTranscripts} />
    </div>
  );
}

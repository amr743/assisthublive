import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { StatusSelector } from '@/components/dashboard/StatusSelector';
import { AgentMetricsView } from '@/components/dashboard/AgentMetricsView';
import { SmallTeamView } from '@/components/dashboard/SmallTeamView';
import { TeamPerformanceDashboard } from '@/components/dashboard/TeamPerformanceDashboard';
import { LeadershipDashboard } from '@/components/dashboard/LeadershipDashboard';
import { ConformanceDashboard } from '@/components/dashboard/ConformanceDashboard';
import { ExportReportsPanel } from '@/components/dashboard/ExportReportsPanel';

export default function MetricsDashboard() {
  const { role } = useAuth();
  const [activeTab, setActiveTab] = useState('performance');

  // Define which tabs are available based on role
  const isAgent = role === 'agent';
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isTeamLeader = role === 'team_leader';
  const isManager = ['operation_manager', 'business_line_manager', 'admin', 'quality', 'lnd_management'].includes(role);
  const isTrainer = ['trainer', 'trainee'].includes(role);
  
  // Export features available for TL+ and Trainer, Quality
  const canExport = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality', 'trainer'].includes(role);

  // Agents only see their own performance
  if (isAgent || (isTrainer && role === 'trainee')) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Metrics Dashboard</h1>
            <p className="text-muted-foreground">Your performance metrics and KPIs</p>
          </div>
          <StatusSelector />
        </div>
        <AgentMetricsView />
      </div>
    );
  }

  // Seniors and Coaches see their own + small team
  if (isSeniorOrCoach) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Metrics Dashboard</h1>
            <p className="text-muted-foreground">Your performance and small team metrics</p>
          </div>
          <StatusSelector />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="performance">My Performance</TabsTrigger>
            <TabsTrigger value="small-team">My Small Team</TabsTrigger>
          </TabsList>

          <TabsContent value="performance">
            <AgentMetricsView />
          </TabsContent>

          <TabsContent value="small-team">
            <SmallTeamView />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  // Trainers see their own + trainees + can export
  if (role === 'trainer') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <BarChart3 className="h-8 w-8" />
              Metrics Dashboard
            </h1>
            <p className="text-muted-foreground">Training team performance analytics</p>
          </div>
          <StatusSelector />
        </div>

        {canExport && <ExportReportsPanel />}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="performance">Team Performance</TabsTrigger>
            <TabsTrigger value="leadership">Leadership Dashboard</TabsTrigger>
            <TabsTrigger value="conformance">Conformance</TabsTrigger>
          </TabsList>

          <TabsContent value="performance">
            <TeamPerformanceDashboard />
          </TabsContent>

          <TabsContent value="leadership">
            <LeadershipDashboard />
          </TabsContent>

          <TabsContent value="conformance">
            <ConformanceDashboard />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  // Team Leaders, Quality, and Managers see team performance + leadership + conformance
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <BarChart3 className="h-8 w-8" />
            Metrics Dashboard
          </h1>
          <p className="text-muted-foreground">Team performance analytics and management metrics</p>
        </div>
        <StatusSelector />
      </div>

      {/* Export Panel for TL+ */}
      {canExport && <ExportReportsPanel />}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="performance">Team Performance</TabsTrigger>
          <TabsTrigger value="leadership">Leadership Dashboard</TabsTrigger>
          <TabsTrigger value="conformance">Conformance</TabsTrigger>
        </TabsList>

        <TabsContent value="performance">
          <TeamPerformanceDashboard />
        </TabsContent>

        <TabsContent value="leadership">
          <LeadershipDashboard />
        </TabsContent>

        <TabsContent value="conformance">
          <ConformanceDashboard />
        </TabsContent>
      </Tabs>
    </div>
  );
}

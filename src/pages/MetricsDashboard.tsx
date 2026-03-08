import { useState } from 'react';
import { BarChart3, Upload, Settings, History, TrendingUp, PhoneCall } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { StatusSelector } from '@/components/dashboard/StatusSelector';
import { AgentMetricsView } from '@/components/dashboard/AgentMetricsView';
import { SmallTeamView } from '@/components/dashboard/SmallTeamView';
import { TeamPerformanceDashboard } from '@/components/dashboard/TeamPerformanceDashboard';
import { LeadershipDashboard } from '@/components/dashboard/LeadershipDashboard';
import { ConformanceDashboard } from '@/components/dashboard/ConformanceDashboard';
import { ExportReportsPanel } from '@/components/dashboard/ExportReportsPanel';
import { MetricsExcelImporter } from '@/components/dashboard/MetricsExcelImporter';
import { ProductivityKPIView } from '@/components/dashboard/ProductivityKPIView';
import { KPITargetSettings } from '@/components/dashboard/KPITargetSettings';
import { DPRHistoryExport } from '@/components/dashboard/DPRHistoryExport';
import { KPITargetTrendsChart } from '@/components/dashboard/KPITargetTrendsChart';
import { ReferralFollowUpBank } from '@/components/dashboard/ReferralFollowUpBank';

export default function MetricsDashboard() {
  const { role } = useAuth();
  const [activeTab, setActiveTab] = useState('performance');
  const [importerOpen, setImporterOpen] = useState(false);

  const isAgent = role === 'agent';
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isTeamLeader = role === 'team_leader';
  const isManager = ['operation_manager', 'business_line_manager', 'admin', 'quality', 'lnd_management'].includes(role);
  const isTrainer = ['trainer', 'trainee'].includes(role);
  const isAdmin = role === 'admin';
  
  const canExport = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality', 'trainer'].includes(role);
  const canImport = ['admin', 'realtime_analyst', 'reporting_team'].includes(role);
  const canViewHistory = ['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'quality'].includes(role);
  const canViewTrends = ['admin', 'team_leader', 'operation_manager'].includes(role);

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
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="performance">My Performance</TabsTrigger>
            <TabsTrigger value="referral-followup">
              <PhoneCall className="h-4 w-4 mr-1" />
              Referral Follow Up Bank
            </TabsTrigger>
          </TabsList>
          <TabsContent value="performance">
            <AgentMetricsView />
          </TabsContent>
          <TabsContent value="referral-followup">
            <ReferralFollowUpBank />
          </TabsContent>
        </Tabs>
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
            <TabsTrigger value="referral-followup">
              <PhoneCall className="h-4 w-4 mr-1" />
              Referral Follow Up Bank
            </TabsTrigger>
          </TabsList>

          <TabsContent value="performance">
            <AgentMetricsView />
          </TabsContent>

          <TabsContent value="small-team">
            <SmallTeamView />
          </TabsContent>
          <TabsContent value="referral-followup">
            <ReferralFollowUpBank />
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
            <TabsTrigger value="productivity">Productivity</TabsTrigger>
            <TabsTrigger value="referral-followup">
              <PhoneCall className="h-4 w-4 mr-1" />
              Referral Follow Up Bank
            </TabsTrigger>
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

          <TabsContent value="productivity">
            <ProductivityKPIView />
          </TabsContent>
          <TabsContent value="referral-followup">
            <ReferralFollowUpBank />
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
        <div className="flex items-center gap-3">
          {canImport && (
            <Button variant="outline" onClick={() => setImporterOpen(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Import Data
            </Button>
          )}
          <StatusSelector />
        </div>
      </div>

      {/* Export Panel for TL+ */}
      {canExport && <ExportReportsPanel />}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="performance">Team Performance</TabsTrigger>
          <TabsTrigger value="leadership">Leadership Dashboard</TabsTrigger>
          <TabsTrigger value="conformance">Conformance</TabsTrigger>
          <TabsTrigger value="productivity">Productivity</TabsTrigger>
          <TabsTrigger value="referral-followup">
            <PhoneCall className="h-4 w-4 mr-1" />
            Referral Follow Up Bank
          </TabsTrigger>
          {canViewHistory && (
            <TabsTrigger value="history">
              <History className="h-4 w-4 mr-1" />
              History
            </TabsTrigger>
          )}
          {canViewTrends && (
            <TabsTrigger value="kpi-trends">
              <TrendingUp className="h-4 w-4 mr-1" />
              KPI Trends
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="kpi-settings">
              <Settings className="h-4 w-4 mr-1" />
              KPI Settings
            </TabsTrigger>
          )}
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

        <TabsContent value="productivity">
          <ProductivityKPIView />
        </TabsContent>

        <TabsContent value="referral-followup">
          <ReferralFollowUpBank />
        </TabsContent>

        {canViewHistory && (
          <TabsContent value="history">
            <DPRHistoryExport />
          </TabsContent>
        )}

        {canViewTrends && (
          <TabsContent value="kpi-trends">
            <KPITargetTrendsChart />
          </TabsContent>
        )}

        {isAdmin && (
          <TabsContent value="kpi-settings">
            <div className="space-y-6">
              <KPITargetSettings />
              <KPITargetTrendsChart />
            </div>
          </TabsContent>
        )}
      </Tabs>

      {/* Excel Importer Modal */}
      <MetricsExcelImporter 
        open={importerOpen} 
        onOpenChange={setImporterOpen}
        onImportComplete={() => {
          window.location.reload();
        }}
      />
    </div>
  );
}

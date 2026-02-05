import { useState } from 'react';
import { Database, FileText, Upload, Download, Lock, Users, HardDrive, RefreshCw } from 'lucide-react';
import { LeadsImporter } from '@/components/sharepoint/LeadsImporter';
import { SyncHistoryPanel } from '@/components/sharepoint/SyncHistoryPanel';
import { BackendStatsCard } from '@/components/sharepoint/BackendStatsCard';
import { DataFlowMonitor } from '@/components/sharepoint/DataFlowMonitor';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useBackendMetrics } from '@/hooks/useBackendMetrics';
import { toast } from 'sonner';

export default function SharePointDatabase() {
  const { role } = useAuth();
  const { stats, backupStatus, createBackup, isLoading, getTotalRecords } = useBackendMetrics();
  const [isBackingUp, setIsBackingUp] = useState(false);
  
  // Determine access level based on role
  const isAdmin = role === 'admin';
  const isTrainer = role === 'trainer';
  const isQuality = role === 'quality';
  const isReportingTeam = role === 'reporting_team';

  const getAccessBadge = () => {
    if (isAdmin) return <Badge className="bg-green-600">Full Access</Badge>;
    if (isTrainer) return <Badge className="bg-yellow-600">Knowledge Base Only</Badge>;
    if (isQuality) return <Badge className="bg-pink-600">Quality Guidelines Only</Badge>;
    if (isReportingTeam) return <Badge className="bg-indigo-600">Reports Only</Badge>;
    return <Badge>Read Only</Badge>;
  };

  const totalRecords = getTotalRecords();

  const handleCreateBackup = async () => {
    if (!isAdmin) return;
    setIsBackingUp(true);
    try {
      const tables = ['profiles', 'customers', 'calls', 'coaching_tickets', 'knowledge_articles', 'leads_database', 'dpr_reports'];
      await createBackup(tables, 'Full database backup');
      toast.success('Backup created successfully');
    } catch (error) {
      toast.error('Failed to create backup');
    } finally {
      setIsBackingUp(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">SharePoint Database</h1>
          <p className="text-muted-foreground">Backend data and reports management</p>
        </div>
        <div className="flex items-center gap-2">
          {getAccessBadge()}
        </div>
      </div>

      {!isAdmin && (
        <Card className="border-blue-500/50 bg-blue-500/10">
          <CardContent className="pt-6">
            <p className="text-sm text-blue-600 dark:text-blue-400 flex items-center gap-2">
              <Lock className="h-4 w-4" />
              <strong>Limited Access:</strong> 
              {isTrainer && " You can only edit Knowledge Base articles."}
              {isQuality && " You can only edit Quality guidelines."}
              {isReportingTeam && " You can only access reports data."}
              {!isTrainer && !isQuality && !isReportingTeam && " You have read-only access to this section."}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards - Now with real data */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Records</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalRecords.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Database entries</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sync Operations</CardTitle>
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.syncOperations?.today || 0}</div>
            <p className="text-xs text-muted-foreground">Today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Backup Status</CardTitle>
            <HardDrive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">{backupStatus?.status || 'N/A'}</div>
            <p className="text-xs text-muted-foreground">Google Drive</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.syncOperations?.successRate || 0}%</div>
            <p className="text-xs text-muted-foreground">This week</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="sync-history">Sync History</TabsTrigger>
          <TabsTrigger value="data-flows">Data Flows</TabsTrigger>
          {isAdmin && <TabsTrigger value="import">Import Data</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <BackendStatsCard />

            <Card>
              <CardHeader>
                <CardTitle>Data Categories</CardTitle>
                <CardDescription>Access database sections</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Database className="h-5 w-5 text-blue-500" />
                    <div>
                      <span>Call Records</span>
                      <p className="text-xs text-muted-foreground">{stats?.tableCounts?.calls?.toLocaleString() || 0} records</p>
                    </div>
                  </div>
                  {isAdmin ? (
                    <Button size="sm">Manage</Button>
                  ) : (
                    <Button size="sm" variant="outline">View</Button>
                  )}
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-green-500" />
                    <div>
                      <span>Knowledge Base</span>
                      <p className="text-xs text-muted-foreground">{stats?.tableCounts?.knowledge_articles?.toLocaleString() || 0} articles</p>
                    </div>
                  </div>
                  {(isAdmin || isTrainer) ? (
                    <Button size="sm">Edit</Button>
                  ) : (
                    <Button size="sm" variant="outline">View</Button>
                  )}
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-indigo-500" />
                    <div>
                      <span>DPR Reports</span>
                      <p className="text-xs text-muted-foreground">{stats?.tableCounts?.dpr_reports?.toLocaleString() || 0} reports</p>
                    </div>
                  </div>
                  {(isAdmin || isReportingTeam) ? (
                    <Button size="sm">Manage</Button>
                  ) : (
                    <Button size="sm" variant="outline">View</Button>
                  )}
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-cyan-500" />
                    <div>
                      <span>Leads Database</span>
                      <p className="text-xs text-muted-foreground">{stats?.tableCounts?.leads_database?.toLocaleString() || 0} leads</p>
                    </div>
                  </div>
                  {isAdmin ? (
                    <Button size="sm">Manage</Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled>
                      <Lock className="mr-1 h-3 w-3" />
                      Admin Only
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common database operations</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button variant="outline" disabled={!isAdmin}>
                <Upload className="mr-2 h-4 w-4" />
                Upload Data
                {!isAdmin && <Lock className="ml-2 h-4 w-4" />}
              </Button>
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export Reports
              </Button>
              <Button 
                variant="outline" 
                disabled={!isAdmin || isBackingUp}
                onClick={handleCreateBackup}
              >
                <HardDrive className="mr-2 h-4 w-4" />
                {isBackingUp ? 'Creating Backup...' : 'Create Backup'}
                {!isAdmin && <Lock className="ml-2 h-4 w-4" />}
              </Button>
              <Button variant="outline" disabled={!isAdmin}>
                <Database className="mr-2 h-4 w-4" />
                Run SQL Query
                {!isAdmin && <Lock className="ml-2 h-4 w-4" />}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sync-history">
          <SyncHistoryPanel />
        </TabsContent>

        <TabsContent value="data-flows">
          <DataFlowMonitor />
        </TabsContent>

        {isAdmin && (
          <TabsContent value="import">
            <LeadsImporter />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

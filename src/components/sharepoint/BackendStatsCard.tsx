import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Database, RefreshCw, TrendingUp, CheckCircle2, XCircle, Activity } from 'lucide-react';
import { useBackendMetrics } from '@/hooks/useBackendMetrics';

const TABLE_LABELS: Record<string, string> = {
  profiles: 'User Profiles',
  customers: 'Customers',
  calls: 'Call Records',
  coaching_tickets: 'Coaching Tickets',
  knowledge_articles: 'Knowledge Articles',
  leads_database: 'Leads Database',
  dpr_reports: 'DPR Reports',
};

export function BackendStatsCard() {
  const { stats, isLoading, error, fetchStats, getTotalRecords } = useBackendMetrics();

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const totalRecords = getTotalRecords();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Backend Statistics
            </CardTitle>
            <CardDescription>Real-time database metrics</CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={fetchStats} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="text-sm text-destructive">{error}</div>
        )}

        {/* Total Records */}
        <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            <span className="font-medium">Total Records</span>
          </div>
          <span className="text-2xl font-bold">{totalRecords.toLocaleString()}</span>
        </div>

        {/* Table Counts */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-muted-foreground">Records by Table</h4>
          {stats?.tableCounts && Object.entries(stats.tableCounts).map(([table, count]) => (
            <div key={table} className="flex items-center justify-between text-sm">
              <span>{TABLE_LABELS[table] || table}</span>
              <Badge variant="outline">{count.toLocaleString()}</Badge>
            </div>
          ))}
        </div>

        {/* Sync Operations Stats */}
        {stats?.syncOperations && (
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Sync Operations
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-2 bg-muted rounded text-center">
                <div className="text-lg font-bold">{stats.syncOperations.today}</div>
                <div className="text-xs text-muted-foreground">Today</div>
              </div>
              <div className="p-2 bg-muted rounded text-center">
                <div className="text-lg font-bold">{stats.syncOperations.thisWeek}</div>
                <div className="text-xs text-muted-foreground">This Week</div>
              </div>
            </div>

            {/* Success/Failure Rate */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-500" />
                  Success Rate
                </span>
                <span>{stats.syncOperations.successRate}%</span>
              </div>
              <Progress value={stats.syncOperations.successRate} className="h-2" />
            </div>
            {stats.syncOperations.failureRate > 0 && (
              <div className="flex items-center justify-between text-sm text-destructive">
                <span className="flex items-center gap-1">
                  <XCircle className="h-3 w-3" />
                  Failure Rate
                </span>
                <span>{stats.syncOperations.failureRate}%</span>
              </div>
            )}
          </div>
        )}

        {/* Last Updated */}
        {stats?.lastUpdated && (
          <div className="text-xs text-muted-foreground text-right">
            Last updated: {new Date(stats.lastUpdated).toLocaleString()}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

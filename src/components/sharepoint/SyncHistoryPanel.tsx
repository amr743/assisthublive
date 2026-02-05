import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { RefreshCw, CheckCircle2, XCircle, Clock, Loader2, Download } from 'lucide-react';
import { useSyncHistory, SyncOperation } from '@/hooks/useSyncHistory';
import { formatDistanceToNow } from 'date-fns';

const statusConfig: Record<string, { icon: React.ReactNode; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending: { icon: <Clock className="h-3 w-3" />, variant: 'outline' },
  in_progress: { icon: <Loader2 className="h-3 w-3 animate-spin" />, variant: 'secondary' },
  completed: { icon: <CheckCircle2 className="h-3 w-3" />, variant: 'default' },
  failed: { icon: <XCircle className="h-3 w-3" />, variant: 'destructive' },
};

const operationTypeLabels: Record<string, string> = {
  import: 'Import',
  export: 'Export',
  backup: 'Backup',
  sync: 'Sync',
  delete: 'Delete',
  restore: 'Restore',
};

export function SyncHistoryPanel() {
  const { operations, isLoading, error, fetchOperations } = useSyncHistory();
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  useEffect(() => {
    const filters: Record<string, string | number> = { limit: 50 };
    if (filterType !== 'all') filters.operation_type = filterType;
    if (filterStatus !== 'all') filters.status = filterStatus;
    fetchOperations(filters);
  }, [fetchOperations, filterType, filterStatus]);

  const handleRefresh = () => {
    const filters: Record<string, string | number> = { limit: 50 };
    if (filterType !== 'all') filters.operation_type = filterType;
    if (filterStatus !== 'all') filters.status = filterStatus;
    fetchOperations(filters);
  };

  const exportToCsv = () => {
    if (operations.length === 0) return;

    const headers = ['ID', 'Type', 'Source', 'Target', 'Status', 'Records', 'Failed', 'Started', 'Completed'];
    const rows = operations.map(op => [
      op.id,
      op.operation_type,
      op.source_system,
      op.target_table,
      op.status,
      op.records_processed,
      op.records_failed,
      op.started_at,
      op.completed_at || ''
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sync-history-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Sync History</CardTitle>
            <CardDescription>Recent backend synchronization operations</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportToCsv} disabled={operations.length === 0}>
              <Download className="h-4 w-4 mr-1" />
              Export
            </Button>
            <Button variant="outline" size="icon" onClick={handleRefresh} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="import">Import</SelectItem>
              <SelectItem value="export">Export</SelectItem>
              <SelectItem value="backup">Backup</SelectItem>
              <SelectItem value="sync">Sync</SelectItem>
              <SelectItem value="restore">Restore</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="text-sm text-destructive mb-4">{error}</div>
        )}
        <ScrollArea className="h-[300px]">
          {isLoading && operations.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : operations.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              No sync operations found
            </div>
          ) : (
            <div className="space-y-2">
              {operations.map((op) => (
                <SyncOperationItem key={op.id} operation={op} />
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function SyncOperationItem({ operation }: { operation: SyncOperation }) {
  const config = statusConfig[operation.status] || statusConfig.pending;
  
  return (
    <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors">
      <div className="flex items-center gap-3">
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">
              {operationTypeLabels[operation.operation_type] || operation.operation_type}
            </span>
            <Badge variant={config.variant} className="gap-1">
              {config.icon}
              {operation.status}
            </Badge>
          </div>
          <span className="text-xs text-muted-foreground">
            {operation.source_system} → {operation.target_table}
          </span>
        </div>
      </div>
      <div className="text-right">
        <div className="text-sm font-medium">
          {operation.records_processed} records
          {operation.records_failed > 0 && (
            <span className="text-destructive ml-1">({operation.records_failed} failed)</span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(operation.started_at), { addSuffix: true })}
        </div>
      </div>
    </div>
  );
}

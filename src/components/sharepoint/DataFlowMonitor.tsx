import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowRight, RefreshCw, Zap, Clock, ExternalLink, AlertTriangle } from 'lucide-react';
import { useSyncHistory, DataFlowLog } from '@/hooks/useSyncHistory';
import { formatDistanceToNow } from 'date-fns';

const MIRO_BOARD_ID = 'uXjVGHKq4pk=';
const MIRO_BASE_URL = `https://miro.com/app/board/${MIRO_BOARD_ID}`;

const flowNameLabels: Record<string, string> = {
  'notion_to_kb': 'Notion → Knowledge Base',
  'excel_to_metrics': 'Excel → Metrics',
  'n8n_to_dpr': 'n8n → DPR Reports',
  'database_to_google_drive': 'Database → Google Drive',
  'import_manual': 'Manual Import',
  'import_n8n': 'n8n Import',
  'sync_n8n': 'n8n Sync',
  'backup_database': 'Database Backup',
};

export function DataFlowMonitor() {
  const { flows, isLoading, fetchFlows } = useSyncHistory();

  useEffect(() => {
    fetchFlows(20);
  }, [fetchFlows]);

  const handleRefresh = () => {
    fetchFlows(20);
  };

  const openMiroBoard = () => {
    window.open(MIRO_BASE_URL, '_blank');
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
          <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-600 dark:text-amber-500" />
              Data Flow Monitor
            </CardTitle>
            <CardDescription>Track data movement through the system</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={openMiroBoard}>
              <ExternalLink className="h-4 w-4 mr-1" />
              View in Miro
            </Button>
            <Button variant="ghost" size="icon" onClick={handleRefresh} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[250px]">
          {flows.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              No data flows recorded yet
            </div>
          ) : (
            <div className="space-y-2">
              {flows.map((flow) => (
                <DataFlowItem key={flow.id} flow={flow} />
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function DataFlowItem({ flow }: { flow: DataFlowLog }) {
  const isError = flow.status === 'failed' || flow.error_message;
  const flowLabel = flowNameLabels[flow.flow_name] || flow.flow_name;

  return (
    <div className={`p-3 border rounded-lg ${isError ? 'border-destructive/50 bg-destructive/5' : ''}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{flowLabel}</span>
          {isError && (
            <Badge variant="destructive" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              Error
            </Badge>
          )}
        </div>
        <Badge variant="outline" className="gap-1">
          <Clock className="h-3 w-3" />
          {flow.processing_time_ms ? `${flow.processing_time_ms}ms` : 'N/A'}
        </Badge>
      </div>
      
      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
        <span>{flow.source_endpoint || 'Source'}</span>
        <ArrowRight className="h-3 w-3" />
        <span>{flow.destination_table}</span>
        <span className="ml-auto">
          {flow.records_count > 0 && `${flow.records_count} records • `}
          {formatDistanceToNow(new Date(flow.created_at), { addSuffix: true })}
        </span>
      </div>

      {flow.error_message && (
        <div className="mt-2 text-xs text-destructive bg-destructive/10 p-2 rounded">
          {flow.error_message}
        </div>
      )}
    </div>
  );
}

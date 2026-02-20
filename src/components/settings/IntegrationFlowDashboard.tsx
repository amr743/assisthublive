import { useState } from 'react';
import { RefreshCw, CheckCircle2, XCircle, AlertCircle, Loader2, ExternalLink, Zap, Database, Bot, Webhook, LayoutGrid, MessageSquare } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useIntegrationStatus, IntegrationStatus } from '@/hooks/useIntegrationStatus';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const BOARD_ID = 'uXjVGHKq4pk=';

const FLOW_DIAGRAMS = [
  {
    id: 'auth-flow',
    name: 'Authentication Flow',
    description: 'Auth.tsx → create-user-credentials → profiles, user_roles',
    widgetId: '3458764621306662952',
    category: 'frontend'
  },
  {
    id: 'live-call-flow',
    name: 'Live Call Processing',
    description: 'StartLiveCall → transcribe-call → generate-call-remark',
    widgetId: '3458764621306662953',
    category: 'frontend'
  },
  {
    id: 'quality-flow',
    name: 'Quality Monitoring',
    description: 'Monitor → analyze-call-quality → coaching_tickets',
    widgetId: '3458764621306662954',
    category: 'frontend'
  },
  {
    id: 'ticket-flow',
    name: 'Ticket Automation',
    description: 'Tickets → n8n-ticket-routing → smart assignment',
    widgetId: '3458764621306662955',
    category: 'n8n'
  },
  {
    id: 'data-sync-flow',
    name: 'Data Synchronization',
    description: 'n8n-data-sync → metrics_snapshots → reports',
    widgetId: '3458764621306662961',
    category: 'n8n'
  },
  {
    id: 'slack-ops-flow',
    name: 'Slack Smart Operations',
    description: 'slack-webhook → slack-ai-ops / slack-smart-ops → Slack channels',
    widgetId: '',
    category: 'slack'
  },
  {
    id: 'slack-ai-flow',
    name: 'Slack AI Pipeline',
    description: 'Slack commands → slack-ai-ops → Supabase AI functions → Slack response',
    widgetId: '',
    category: 'slack'
  },
  {
    id: 'slack-notify-flow',
    name: 'Slack Notifications',
    description: 'Frontend events → slack-notify → Slack channels (quality, coaching, tickets)',
    widgetId: '',
    category: 'slack'
  }
];

export function IntegrationFlowDashboard() {
  const { integrations, isChecking, checkAllIntegrations, getIntegrationStats } = useIntegrationStatus();
  const [isLoadingInvite, setIsLoadingInvite] = useState(false);

  const stats = getIntegrationStats();

  const getStatusIcon = (status: IntegrationStatus['status']) => {
    switch (status) {
      case 'connected':
        return <CheckCircle2 className="h-4 w-4 text-primary" />;
      case 'disconnected':
        return <XCircle className="h-4 w-4 text-destructive" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-warning" />;
      case 'checking':
        return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: IntegrationStatus['status']) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      connected: 'default',
      disconnected: 'destructive',
      error: 'secondary',
      checking: 'outline'
    };
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  const getIntegrationIcon = (name: string) => {
    if (name.includes('Supabase')) return <Database className="h-4 w-4" />;
    if (name.includes('Slack')) return <MessageSquare className="h-4 w-4" />;
    if (name.includes('n8n')) return <Webhook className="h-4 w-4" />;
    if (name.includes('Miro')) return <LayoutGrid className="h-4 w-4" />;
    if (name.includes('AI')) return <Bot className="h-4 w-4" />;
    return <Zap className="h-4 w-4" />;
  };

  const handleOpenFlowDiagram = (widgetId: string) => {
    const url = `https://miro.com/app/board/${BOARD_ID}/?moveToWidget=${widgetId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleGetWorkspaceInvite = async () => {
    setIsLoadingInvite(true);
    try {
      const { data, error } = await supabase.functions.invoke('miro-workspace-config', {
        body: { action: 'get_invitation' }
      });

      if (error) throw error;

      if (data?.invitationUrl) {
        window.open(data.invitationUrl, '_blank', 'noopener,noreferrer');
        toast.success('Opening workspace invitation...');
      } else {
        toast.error('Invitation link not available');
      }
    } catch (e) {
      console.error('Failed to get workspace invite:', e);
      toast.error('Failed to get workspace invitation');
    } finally {
      setIsLoadingInvite(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5" />
              Integration Flow Dashboard
            </CardTitle>
            <CardDescription>
              Live status of all system integrations and flow connections
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={checkAllIntegrations}
              disabled={isChecking}
            >
              {isChecking ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-1" />
              )}
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={handleGetWorkspaceInvite}
              disabled={isLoadingInvite}
            >
              {isLoadingInvite ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <LayoutGrid className="h-4 w-4 mr-1" />
              )}
              Join Miro Workspace
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Stats Overview */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-primary">{stats.connectedIntegrations}/{stats.totalIntegrations}</div>
            <div className="text-xs text-muted-foreground">Integrations Connected</div>
          </div>
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-primary">{stats.deployedFunctions}</div>
            <div className="text-xs text-muted-foreground">Edge Functions Deployed</div>
          </div>
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-primary">3</div>
            <div className="text-xs text-muted-foreground">n8n Webhook Flows</div>
          </div>
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-primary">4</div>
            <div className="text-xs text-muted-foreground">Slack Functions</div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-primary">{FLOW_DIAGRAMS.length}</div>
            <div className="text-xs text-muted-foreground">Integration Flows</div>
          </div>
        </div>

        {/* Connection Status */}
        <div>
          <h4 className="font-medium mb-3 flex items-center gap-2">
            <Database className="h-4 w-4" />
            Connection Status
          </h4>
          <div className="grid gap-2">
            {integrations.map((integration) => (
              <div
                key={integration.name}
                className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded bg-primary/10 text-primary">
                    {getIntegrationIcon(integration.name)}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{integration.name}</p>
                    {integration.details && (
                      <p className="text-xs text-muted-foreground">{integration.details}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getStatusIcon(integration.status)}
                  {getStatusBadge(integration.status)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Flow Diagrams */}
        <Collapsible defaultOpen>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-2 h-auto">
              <div className="flex items-center gap-2">
                <LayoutGrid className="h-4 w-4" />
                <span className="font-medium">Integration Flow Diagrams</span>
                <Badge variant="secondary">{FLOW_DIAGRAMS.length}</Badge>
              </div>
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-2 pt-2">
            {FLOW_DIAGRAMS.map((flow) => (
              <div
                key={flow.id}
                className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className={`p-2 rounded shrink-0 ${
                    flow.category === 'n8n'
                      ? 'bg-warning/10 text-warning'
                      : flow.category === 'slack'
                      ? 'bg-blue-500/10 text-blue-500'
                      : 'bg-primary/10 text-primary'
                  }`}>
                    {flow.category === 'n8n' ? <Webhook className="h-4 w-4" /> : flow.category === 'slack' ? <MessageSquare className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{flow.name}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">{flow.description}</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 ml-2"
                  onClick={() => handleOpenFlowDiagram(flow.widgetId)}
                >
                  <ExternalLink className="h-4 w-4 mr-1" />
                  View
                </Button>
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

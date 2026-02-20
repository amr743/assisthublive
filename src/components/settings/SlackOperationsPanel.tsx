import { useState } from 'react';
import {
  MessageSquare,
  Bot,
  Zap,
  Send,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  BarChart3,
  Ticket,
  Heart,
  Shield,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useSlackIntegration } from '@/hooks/useSlackIntegration';
import type { NotificationType, AIOperation, SmartOpsAction, Urgency } from '@/lib/slackService';

const NOTIFICATION_TYPES: { value: NotificationType; label: string; icon: React.ElementType }[] = [
  { value: 'quality_alert', label: 'Quality Alert', icon: AlertTriangle },
  { value: 'coaching_update', label: 'Coaching Update', icon: Heart },
  { value: 'ticket_created', label: 'Ticket Created', icon: Ticket },
  { value: 'metrics_report', label: 'Metrics Report', icon: BarChart3 },
  { value: 'ai_insight', label: 'AI Insight', icon: Bot },
  { value: 'system_alert', label: 'System Alert', icon: Shield },
];

const AI_OPERATIONS: { value: AIOperation; label: string; description: string }[] = [
  { value: 'quality_summary', label: 'Quality Summary', description: 'Analyze call quality and post results' },
  { value: 'coaching_points', label: 'Coaching Points', description: 'Generate coaching recommendations' },
  { value: 'ai_assist', label: 'AI Assist', description: 'Ask 51Talk Assist a question' },
  { value: 'kb_search', label: 'KB Search', description: 'Search knowledge base articles' },
  { value: 'sentiment_report', label: 'Sentiment Report', description: 'Analyze customer sentiment' },
  { value: 'agent_performance', label: 'Agent Performance', description: 'Generate performance summary' },
];

const SMART_OPS_ACTIONS: { value: SmartOpsAction; label: string; description: string }[] = [
  { value: 'broadcast_alert', label: 'Broadcast Alert', description: 'Send alert to all channels' },
  { value: 'route_ticket', label: 'Route Ticket', description: 'Route ticket with notification' },
  { value: 'escalate', label: 'Escalate', description: 'Trigger escalation chain' },
  { value: 'shift_update', label: 'Shift Update', description: 'Post shift change update' },
  { value: 'team_notify', label: 'Team Notify', description: 'Notify team members' },
  { value: 'ops_dashboard', label: 'Ops Dashboard', description: 'Post operations summary' },
  { value: 'health_check', label: 'Health Check', description: 'Run system health check' },
];

export function SlackOperationsPanel() {
  const { loading, error, connectionStatus, notify, runAI, smartOps, checkConnection } = useSlackIntegration();

  // Notification form state
  const [notifType, setNotifType] = useState<NotificationType>('system_alert');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifUrgency, setNotifUrgency] = useState<Urgency>('medium');

  // AI ops form state
  const [aiOp, setAiOp] = useState<AIOperation>('ai_assist');
  const [aiInput, setAiInput] = useState('');

  // Smart ops form state
  const [smartAction, setSmartAction] = useState<SmartOpsAction>('health_check');
  const [smartPayload, setSmartPayload] = useState('');

  const handleSendNotification = async () => {
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    await notify({
      type: notifType,
      title: notifTitle.trim(),
      message: notifMessage.trim(),
      urgency: notifUrgency,
    });
    setNotifTitle('');
    setNotifMessage('');
  };

  const handleRunAI = async () => {
    if (!aiInput.trim()) return;

    const inputMap: Record<AIOperation, Record<string, unknown>> = {
      quality_summary: { transcript: aiInput, agent_name: 'Agent' },
      coaching_points: { transcript: aiInput },
      ai_assist: { message: aiInput },
      kb_search: { query: aiInput },
      sentiment_report: { text: aiInput },
      agent_performance: { agent_name: aiInput },
    };

    await runAI({
      operation: aiOp,
      input: inputMap[aiOp],
      notify_slack: true,
    });
    setAiInput('');
  };

  const handleSmartOps = async () => {
    let payload: Record<string, unknown> = {};
    try {
      payload = smartPayload.trim() ? JSON.parse(smartPayload) : {};
    } catch {
      payload = { message: smartPayload };
    }

    await smartOps({
      action: smartAction,
      payload,
    });
    setSmartPayload('');
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Slack Operations Hub
            </CardTitle>
            <CardDescription>
              Manage smart operations and AI operations through Slack workspace
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={connectionStatus.connected ? 'default' : 'secondary'}
              className="flex items-center gap-1"
            >
              {connectionStatus.checking ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : connectionStatus.connected ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              {connectionStatus.connected ? 'Connected' : 'Disconnected'}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={checkConnection}
              disabled={connectionStatus.checking}
            >
              {connectionStatus.checking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive flex items-center gap-2">
            <XCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <Tabs defaultValue="notifications" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="notifications" className="flex items-center gap-1">
              <Send className="h-3 w-3" />
              Notifications
            </TabsTrigger>
            <TabsTrigger value="ai-ops" className="flex items-center gap-1">
              <Bot className="h-3 w-3" />
              AI Operations
            </TabsTrigger>
            <TabsTrigger value="smart-ops" className="flex items-center gap-1">
              <Zap className="h-3 w-3" />
              Smart Ops
            </TabsTrigger>
          </TabsList>

          {/* Notifications Tab */}
          <TabsContent value="notifications" className="space-y-4">
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">Type</label>
                  <Select value={notifType} onValueChange={(v) => setNotifType(v as NotificationType)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NOTIFICATION_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Urgency</label>
                  <Select value={notifUrgency} onValueChange={(v) => setNotifUrgency(v as Urgency)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Title</label>
                <Input
                  placeholder="Notification title..."
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Message</label>
                <Textarea
                  placeholder="Notification message (supports Slack markdown)..."
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  rows={3}
                />
              </div>
              <Button
                onClick={handleSendNotification}
                disabled={loading || !notifTitle.trim() || !notifMessage.trim()}
                className="w-full"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Send to Slack
              </Button>
            </div>

            {/* Channel Mapping Reference */}
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground">
                  View channel mapping
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-2">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {NOTIFICATION_TYPES.map((t) => (
                    <div key={t.value} className="flex items-center gap-1 p-1.5 bg-muted/50 rounded">
                      <t.icon className="h-3 w-3 text-muted-foreground" />
                      <span className="font-medium">{t.label}</span>
                    </div>
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          </TabsContent>

          {/* AI Operations Tab */}
          <TabsContent value="ai-ops" className="space-y-4">
            <div className="grid gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">AI Operation</label>
                <Select value={aiOp} onValueChange={(v) => setAiOp(v as AIOperation)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AI_OPERATIONS.map((op) => (
                      <SelectItem key={op.value} value={op.value}>
                        <div className="flex flex-col">
                          <span>{op.label}</span>
                          <span className="text-xs text-muted-foreground">{op.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">
                  {aiOp === 'ai_assist' ? 'Question' :
                   aiOp === 'kb_search' ? 'Search Query' :
                   aiOp === 'agent_performance' ? 'Agent Name' :
                   'Transcript / Text'}
                </label>
                <Textarea
                  placeholder={
                    aiOp === 'ai_assist' ? 'Ask 51Talk Assist a question...' :
                    aiOp === 'kb_search' ? 'Search the knowledge base...' :
                    aiOp === 'agent_performance' ? 'Enter agent name...' :
                    'Paste transcript or text to analyze...'
                  }
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  rows={4}
                />
              </div>
              <Button
                onClick={handleRunAI}
                disabled={loading || !aiInput.trim()}
                className="w-full"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Bot className="h-4 w-4 mr-2" />
                )}
                Run AI Operation & Post to Slack
              </Button>
            </div>

            {/* AI Operations Reference */}
            <div className="grid grid-cols-2 gap-2">
              {AI_OPERATIONS.map((op) => (
                <div
                  key={op.value}
                  className="p-2 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                  onClick={() => setAiOp(op.value)}
                >
                  <p className="text-xs font-medium">{op.label}</p>
                  <p className="text-xs text-muted-foreground">{op.description}</p>
                </div>
              ))}
            </div>
          </TabsContent>

          {/* Smart Operations Tab */}
          <TabsContent value="smart-ops" className="space-y-4">
            <div className="grid gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Action</label>
                <Select value={smartAction} onValueChange={(v) => setSmartAction(v as SmartOpsAction)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SMART_OPS_ACTIONS.map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        <div className="flex flex-col">
                          <span>{a.label}</span>
                          <span className="text-xs text-muted-foreground">{a.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">
                  Payload (JSON or plain text)
                </label>
                <Textarea
                  placeholder={
                    smartAction === 'health_check' ? 'Leave empty for default health check...' :
                    smartAction === 'broadcast_alert' ? '{"title": "Alert", "message": "Details..."}' :
                    smartAction === 'escalate' ? '{"level": 1, "reason": "...", "agent_name": "..."}' :
                    'Enter payload JSON or plain text...'
                  }
                  value={smartPayload}
                  onChange={(e) => setSmartPayload(e.target.value)}
                  rows={3}
                />
              </div>
              <Button
                onClick={handleSmartOps}
                disabled={loading}
                className="w-full"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Zap className="h-4 w-4 mr-2" />
                )}
                Execute Smart Operation
              </Button>
            </div>

            {/* Quick Actions */}
            <div>
              <p className="text-sm font-medium mb-2">Quick Actions</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSmartAction('health_check');
                    setSmartPayload('');
                    handleSmartOps();
                  }}
                  disabled={loading}
                  className="justify-start"
                >
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Health Check
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSmartAction('ops_dashboard');
                    setSmartPayload('{}');
                    handleSmartOps();
                  }}
                  disabled={loading}
                  className="justify-start"
                >
                  <BarChart3 className="h-3 w-3 mr-1" />
                  Ops Dashboard
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Connection Details */}
        <div className="mt-4 pt-4 border-t">
          <p className="text-xs text-muted-foreground">
            {connectionStatus.details}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

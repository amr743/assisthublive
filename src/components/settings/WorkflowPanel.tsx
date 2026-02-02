import { useState } from 'react';
import { Workflow, Play, Info, Clock, CheckCircle, AlertCircle, Loader2, Zap, ExternalLink, Settings } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface WorkflowInfo {
  id: string;
  name: string;
  description?: string;
  active: boolean;
  triggerType?: string;
  lastRun?: string;
}

// Recommended workflow templates for 51Talk operations
const WORKFLOW_TEMPLATES = [
  {
    id: 'report-gen',
    name: 'Automated Report Generation',
    description: 'Generate daily/weekly DPR reports and send via email',
    category: 'Reports',
    triggerType: 'schedule',
    setup: [
      'Create a new workflow in n8n',
      'Add a Schedule trigger (daily at 6 PM)',
      'Connect to 51Talk database via HTTP Request',
      'Format data using Set node',
      'Send via Email or Slack node'
    ]
  },
  {
    id: 'ticket-routing',
    name: 'Smart Ticket Routing',
    description: 'Auto-assign tickets based on workload and expertise',
    category: 'Tickets',
    triggerType: 'webhook',
    setup: [
      'Create webhook trigger in n8n',
      'Add IF node to check ticket type',
      'Query team availability from database',
      'Assign to best available agent',
      'Send notification via Teams/Email'
    ]
  },
  {
    id: 'metrics-sync',
    name: 'Metrics Data Sync',
    description: 'Sync metrics between Excel imports and dashboard',
    category: 'Data',
    triggerType: 'webhook',
    setup: [
      'Create webhook trigger for file upload',
      'Parse Excel/CSV data',
      'Transform to database schema',
      'Upsert to metrics_snapshots table',
      'Trigger dashboard refresh notification'
    ]
  },
  {
    id: 'notion-sync',
    name: 'Notion Knowledge Base Sync',
    description: 'Two-way sync between Notion and app knowledge base',
    category: 'Integration',
    triggerType: 'schedule',
    setup: [
      'Add Schedule trigger (hourly)',
      'Connect to Notion API',
      'Compare with local database',
      'Sync new/updated articles',
      'Log sync results'
    ]
  },
  {
    id: 'coaching-reminder',
    name: 'Coaching Session Reminders',
    description: 'Send reminders for upcoming coaching sessions',
    category: 'Notifications',
    triggerType: 'schedule',
    setup: [
      'Add Schedule trigger (every 30 min)',
      'Query upcoming coaching tickets',
      'Filter sessions in next 24 hours',
      'Send reminder via Email/Teams',
      'Update notification status'
    ]
  }
];

// Note: This component displays n8n workflows connected via MCP
// Actual workflow operations are performed by the agent using n8n MCP tools
export function WorkflowPanel() {
  const [workflows] = useState<WorkflowInfo[]>([]);
  const [expandedWorkflow, setExpandedWorkflow] = useState<string | null>(null);
  const [runningWorkflow, setRunningWorkflow] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('connected');

  const handleRunWorkflow = async (workflow: WorkflowInfo) => {
    setRunningWorkflow(workflow.id);
    
    try {
      // Workflows are executed via agent using execute_workflow tool
      toast.info(
        `To run "${workflow.name}", ask me: "Run the ${workflow.name} workflow"`,
        { duration: 5000 }
      );
    } finally {
      setRunningWorkflow(null);
    }
  };

  const triggerTypeColors: Record<string, string> = {
    webhook: 'bg-primary/10 text-primary border-primary/20',
    schedule: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    manual: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    chat: 'bg-green-500/10 text-green-500 border-green-500/20',
  };

  const categoryColors: Record<string, string> = {
    Reports: 'bg-purple-500/10 text-purple-500',
    Tickets: 'bg-orange-500/10 text-orange-500',
    Data: 'bg-blue-500/10 text-blue-500',
    Integration: 'bg-green-500/10 text-green-500',
    Notifications: 'bg-pink-500/10 text-pink-500',
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Automations (n8n)
        </CardTitle>
        <CardDescription>Manage and trigger automation workflows</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="connected">Connected Workflows</TabsTrigger>
            <TabsTrigger value="templates">Workflow Templates</TabsTrigger>
          </TabsList>
          
          <TabsContent value="connected" className="space-y-4">
            {/* Info Banner */}
            <div className="bg-muted/50 rounded-lg p-4 text-sm">
              <p className="font-medium mb-1 flex items-center gap-2">
                <Info className="h-4 w-4" />
                n8n Workflow Integration
              </p>
              <ul className="text-muted-foreground space-y-1 mt-2">
                <li>• Ask: "Show me available n8n workflows"</li>
                <li>• Run: "Execute the [workflow name] workflow"</li>
                <li>• Details: "Tell me about the [workflow name] workflow"</li>
              </ul>
            </div>

            {/* Setup Instructions */}
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 text-sm">
              <p className="font-medium mb-2 flex items-center gap-2 text-amber-600">
                <Settings className="h-4 w-4" />
                Setup Required
              </p>
              <ol className="text-muted-foreground space-y-1 list-decimal list-inside">
                <li>Go to your n8n instance Settings → MCP access</li>
                <li>Enable MCP access and copy the URL</li>
                <li>For each workflow: open workflow → Settings → Enable "Available in MCP"</li>
                <li>Ask me to refresh and see your workflows</li>
              </ol>
              <Button 
                variant="outline" 
                size="sm" 
                className="mt-3"
                onClick={() => window.open('https://docs.n8n.io/advanced-ai/accessing-n8n-mcp-server/', '_blank')}
              >
                <ExternalLink className="h-3 w-3 mr-2" />
                View n8n MCP Documentation
              </Button>
            </div>

            {/* Workflow List */}
            {workflows.length > 0 ? (
              <ScrollArea className="h-[300px]">
                <div className="space-y-2 pr-4">
                  {workflows.map((workflow) => (
                    <Collapsible
                      key={workflow.id}
                      open={expandedWorkflow === workflow.id}
                      onOpenChange={(open) => setExpandedWorkflow(open ? workflow.id : null)}
                    >
                      <div className="border rounded-lg">
                        <CollapsibleTrigger className="w-full">
                          <div className="flex items-center justify-between p-3 hover:bg-muted/50 transition-colors">
                            <div className="flex items-center gap-3">
                              <Workflow className="h-4 w-4 text-primary" />
                              <div className="text-left">
                                <p className="font-medium text-sm">{workflow.name}</p>
                                {workflow.triggerType && (
                                  <Badge 
                                    variant="outline" 
                                    className={`text-xs mt-1 ${triggerTypeColors[workflow.triggerType] || ''}`}
                                  >
                                    {workflow.triggerType}
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {workflow.active ? (
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                          </div>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="px-3 pb-3 pt-0 border-t">
                            <div className="pt-3 space-y-3">
                              {workflow.description && (
                                <p className="text-sm text-muted-foreground">
                                  {workflow.description}
                                </p>
                              )}
                              {workflow.lastRun && (
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <Clock className="h-3 w-3" />
                                  Last run: {workflow.lastRun}
                                </div>
                              )}
                              <Button
                                variant="default"
                                size="sm"
                                className="w-full"
                                onClick={() => handleRunWorkflow(workflow)}
                                disabled={runningWorkflow === workflow.id || !workflow.active}
                              >
                                {runningWorkflow === workflow.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                ) : (
                                  <Play className="h-4 w-4 mr-2" />
                                )}
                                Run Workflow
                              </Button>
                            </div>
                          </div>
                        </CollapsibleContent>
                      </div>
                    </Collapsible>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Workflow className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="font-medium">No workflows connected</p>
                <p className="text-sm mt-1">
                  Set up n8n MCP access to see your workflows here
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="templates" className="space-y-4">
            <div className="bg-muted/50 rounded-lg p-4 text-sm">
              <p className="font-medium mb-1">Recommended Workflow Templates</p>
              <p className="text-muted-foreground">
                Pre-designed workflows for 51Talk operations. Create these in n8n to automate your processes.
              </p>
            </div>

            <ScrollArea className="h-[400px]">
              <div className="space-y-3 pr-4">
                {WORKFLOW_TEMPLATES.map((template) => (
                  <Collapsible key={template.id}>
                    <div className="border rounded-lg">
                      <CollapsibleTrigger className="w-full">
                        <div className="flex items-center justify-between p-3 hover:bg-muted/50 transition-colors">
                          <div className="flex items-center gap-3">
                            <Zap className="h-4 w-4 text-primary" />
                            <div className="text-left">
                              <p className="font-medium text-sm">{template.name}</p>
                              <div className="flex gap-2 mt-1">
                                <Badge variant="outline" className={categoryColors[template.category]}>
                                  {template.category}
                                </Badge>
                                <Badge variant="outline" className={triggerTypeColors[template.triggerType]}>
                                  {template.triggerType}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="px-3 pb-3 pt-0 border-t">
                          <div className="pt-3 space-y-3">
                            <p className="text-sm text-muted-foreground">
                              {template.description}
                            </p>
                            <div className="bg-muted/30 rounded p-3">
                              <p className="text-xs font-medium mb-2">Setup Steps:</p>
                              <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                                {template.setup.map((step, i) => (
                                  <li key={i}>{step}</li>
                                ))}
                              </ol>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full"
                              onClick={() => toast.info(`Ask me: "Help me create the ${template.name} workflow in n8n"`)}
                            >
                              Get Setup Help
                            </Button>
                          </div>
                        </div>
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

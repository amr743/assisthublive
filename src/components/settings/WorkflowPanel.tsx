import { useState } from 'react';
import { Workflow, Play, Info, Clock, CheckCircle, AlertCircle, Loader2, Zap } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';

interface WorkflowInfo {
  id: string;
  name: string;
  description?: string;
  active: boolean;
  triggerType?: string;
  lastRun?: string;
}

// Note: This component displays n8n workflows connected via MCP
// Actual workflow operations are performed by the agent using n8n MCP tools
export function WorkflowPanel() {
  const [workflows] = useState<WorkflowInfo[]>([]);
  const [expandedWorkflow, setExpandedWorkflow] = useState<string | null>(null);
  const [runningWorkflow, setRunningWorkflow] = useState<string | null>(null);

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
    webhook: 'bg-primary/10 text-primary',
    schedule: 'bg-secondary/10 text-secondary',
    manual: 'bg-warning/10 text-warning',
    chat: 'bg-success/10 text-success',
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
                            <CheckCircle className="h-4 w-4 text-success" />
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
            <p className="font-medium">No workflows loaded</p>
            <p className="text-sm mt-1">
              Ask me to "list n8n workflows" to see available automations
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

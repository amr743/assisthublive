import { useState } from 'react';
import { Rocket, CheckCircle2, Bot, Shield, Webhook, Database, Wrench, ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useIntegrationStatus, EdgeFunctionStatus } from '@/hooks/useIntegrationStatus';

const BOARD_ID = 'uXjVGHKq4pk=';

const CATEGORY_CONFIG: Record<EdgeFunctionStatus['category'], {
  label: string;
  icon: React.ReactNode;
  color: string;
  widgetId: string;
}> = {
  ai: {
    label: 'AI Functions',
    icon: <Bot className="h-4 w-4" />,
    color: 'bg-primary/10 text-primary',
    widgetId: '3458764621306662956'
  },
  auth: {
    label: 'Authentication',
    icon: <Shield className="h-4 w-4" />,
    color: 'bg-secondary/10 text-secondary-foreground',
    widgetId: '3458764621306662958'
  },
  n8n: {
    label: 'n8n Webhooks',
    icon: <Webhook className="h-4 w-4" />,
    color: 'bg-warning/10 text-warning',
    widgetId: '3458764621306662957'
  },
  data: {
    label: 'Data Processing',
    icon: <Database className="h-4 w-4" />,
    color: 'bg-success/10 text-success',
    widgetId: '3458764621306662959'
  },
  utility: {
    label: 'Utilities',
    icon: <Wrench className="h-4 w-4" />,
    color: 'bg-muted text-muted-foreground',
    widgetId: '3458764621306662950'
  }
};

export function DeploymentStatusPanel() {
  const { edgeFunctions, getEdgeFunctionsByCategory, getIntegrationStats } = useIntegrationStatus();
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['ai', 'n8n']));

  const stats = getIntegrationStats();
  const categories: EdgeFunctionStatus['category'][] = ['ai', 'auth', 'n8n', 'data', 'utility'];

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  const handleOpenDocumentation = (widgetId: string) => {
    const url = `https://miro.com/app/board/${BOARD_ID}/?moveToWidget=${widgetId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Rocket className="h-5 w-5" />
          Deployment Status
        </CardTitle>
        <CardDescription>
          Overview of all {stats.totalFunctions} deployed edge functions by category
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary Stats */}
        <div className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg">
          <CheckCircle2 className="h-5 w-5 text-primary" />
          <div>
            <p className="font-medium text-sm">
              {stats.deployedFunctions} of {stats.totalFunctions} Functions Deployed
            </p>
            <p className="text-xs text-muted-foreground">
              All edge functions are active and responding
            </p>
          </div>
        </div>

        {/* Category Groups */}
        <div className="space-y-2">
          {categories.map((category) => {
            const config = CATEGORY_CONFIG[category];
            const functions = getEdgeFunctionsByCategory(category);
            const isExpanded = expandedCategories.has(category);

            return (
              <Collapsible
                key={category}
                open={isExpanded}
                onOpenChange={() => toggleCategory(category)}
              >
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-between p-3 h-auto hover:bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded ${config.color}`}>
                        {config.icon}
                      </div>
                      <div className="text-left">
                        <p className="font-medium text-sm">{config.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {functions.length} functions
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="default" className="text-xs">
                        {functions.filter(f => f.status === 'deployed').length} deployed
                      </Badge>
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </div>
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-4 pr-2 pb-2 space-y-1">
                  {functions.map((fn) => (
                    <div
                      key={fn.name}
                      className="flex items-center justify-between p-2 rounded hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="h-3 w-3 text-primary shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-mono truncate">{fn.name}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {fn.description}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs shrink-0">
                        {fn.status}
                      </Badge>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full mt-2 text-xs"
                    onClick={() => handleOpenDocumentation(config.widgetId)}
                  >
                    <ExternalLink className="h-3 w-3 mr-1" />
                    View {config.label} Documentation
                  </Button>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

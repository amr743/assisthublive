import { useState, useEffect } from 'react';
import { 
  LayoutGrid, 
  FileText, 
  GitBranch, 
  Database, 
  ExternalLink, 
  Loader2, 
  ChevronDown, 
  ChevronRight,
  Link2,
  Shield,
  Zap,
  Users,
  Copy,
  Check
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface Document {
  id: string;
  title: string;
  description: string;
  widgetId: string;
  type: 'overview' | 'detailed';
}

interface Category {
  id: string;
  name: string;
  description: string;
  documents: Document[];
}

interface IntegrationMapping {
  frontend: string;
  edgeFunctions: string[];
  description: string;
}

interface WorkspaceConfig {
  workspaceName: string;
  mainBoardId: string;
  mainBoardUrl: string;
  categories: Category[];
  integrationMapping: IntegrationMapping[];
  hasFullAccess: boolean;
  userRole: string;
}

const categoryIcons: Record<string, React.ReactNode> = {
  'architecture': <LayoutGrid className="h-4 w-4" />,
  'frontend-flows': <GitBranch className="h-4 w-4" />,
  'backend-integration': <Zap className="h-4 w-4" />,
  'data-flows': <Database className="h-4 w-4" />,
};

const categoryColors: Record<string, string> = {
  'architecture': 'bg-primary/10 text-primary',
  'frontend-flows': 'bg-secondary/10 text-secondary-foreground',
  'backend-integration': 'bg-accent/20 text-accent-foreground',
  'data-flows': 'bg-muted text-muted-foreground',
};

export function SystemArchitecturePanel() {
  const { role } = useAuth();
  const [config, setConfig] = useState<WorkspaceConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [invitationUrl, setInvitationUrl] = useState<string | null>(null);
  const [isGettingInvitation, setIsGettingInvitation] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Roles that can see this panel
  const canAccessPanel = ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'quality', 'lnd_management', 'reporting_team', 'realtime_analyst'].includes(role);

  useEffect(() => {
    if (canAccessPanel) {
      fetchConfig();
    }
  }, [canAccessPanel]);

  const fetchConfig = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase.functions.invoke('miro-workspace-config', {
        body: { action: 'get_config' }
      });

      if (error) throw error;

      setConfig(data);
      // Expand first category by default
      if (data?.categories?.length > 0) {
        setExpandedCategories({ [data.categories[0].id]: true });
      }
    } catch (error) {
      console.error('Failed to fetch workspace config:', error);
      toast.error('Failed to load system architecture documentation');
    } finally {
      setIsLoading(false);
    }
  };

  const getInvitationLink = async () => {
    try {
      setIsGettingInvitation(true);
      const { data, error } = await supabase.functions.invoke('miro-workspace-config', {
        body: { action: 'get_invitation' }
      });

      if (error) throw error;

      setInvitationUrl(data.invitationUrl);
      toast.success('Workspace invitation link retrieved');
    } catch (error: any) {
      console.error('Failed to get invitation:', error);
      toast.error(error.message || 'Failed to get invitation link');
    } finally {
      setIsGettingInvitation(false);
    }
  };

  const openDocument = (doc: Document) => {
    if (!config) return;
    const url = `https://miro.com/app/board/${config.mainBoardId}/?moveToWidget=${doc.widgetId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(id);
      toast.success('Link copied to clipboard');
      setTimeout(() => setCopiedLink(null), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryId]: !prev[categoryId]
    }));
  };

  if (!canAccessPanel) {
    return null;
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LayoutGrid className="h-5 w-5" />
            System Architecture Documentation
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!config) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LayoutGrid className="h-5 w-5" />
            System Architecture Documentation
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Failed to load documentation. Please try again later.</p>
          <Button onClick={fetchConfig} className="mt-4">Retry</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LayoutGrid className="h-5 w-5" />
          System Architecture Documentation
        </CardTitle>
        <CardDescription>
          Visual documentation of frontend-backend integration flows in Miro workspace
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Workspace Access Section */}
        <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-primary/10 text-primary">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-medium">{config.workspaceName}</p>
              <p className="text-sm text-muted-foreground">
                {config.hasFullAccess ? 'Full access available' : 'View-only access'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => window.open(config.mainBoardUrl, '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink className="h-4 w-4 mr-1" />
              Open Board
            </Button>
            {config.hasFullAccess && (
              <Button 
                variant="default" 
                size="sm"
                onClick={getInvitationLink}
                disabled={isGettingInvitation}
              >
                {isGettingInvitation ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Users className="h-4 w-4 mr-1" />
                )}
                Get Invitation
              </Button>
            )}
          </div>
        </div>

        {/* Invitation URL Display */}
        {invitationUrl && (
          <div className="p-3 bg-secondary/20 rounded-lg border border-secondary/30">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0 mr-3">
                <p className="text-sm font-medium mb-1">Workspace Invitation Link</p>
                <p className="text-xs text-muted-foreground truncate">{invitationUrl}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(invitationUrl, 'invitation')}
              >
                {copiedLink === 'invitation' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Documentation Categories */}
        <div className="space-y-3">
          <p className="text-sm font-medium flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            Documentation Sections
          </p>

          {config.categories.map((category) => (
            <Collapsible 
              key={category.id} 
              open={expandedCategories[category.id]}
              onOpenChange={() => toggleCategory(category.id)}
            >
              <CollapsibleTrigger asChild>
                <Button variant="ghost" className="w-full justify-between p-3 h-auto hover:bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded ${categoryColors[category.id] || 'bg-muted'}`}>
                      {categoryIcons[category.id] || <FileText className="h-4 w-4" />}
                    </div>
                    <div className="text-left">
                      <p className="font-medium">{category.name}</p>
                      <p className="text-xs text-muted-foreground">{category.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {category.documents.length} docs
                    </Badge>
                    {expandedCategories[category.id] ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </div>
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-2 pt-2 pl-4">
                {category.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={`p-1.5 rounded ${doc.type === 'overview' ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary-foreground'}`}>
                        {doc.type === 'overview' ? (
                          <LayoutGrid className="h-3.5 w-3.5" />
                        ) : (
                          <GitBranch className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{doc.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-1">{doc.description}</p>
                      </div>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="shrink-0 ml-2"
                      onClick={() => openDocument(doc)}
                    >
                      <ExternalLink className="h-3.5 w-3.5 mr-1" />
                      View
                    </Button>
                  </div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>

        {/* Integration Mapping Summary */}
        <div className="pt-4 border-t">
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="w-full justify-between p-3 h-auto hover:bg-muted/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded bg-accent/20 text-accent-foreground">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium">Frontend-Backend Integration Map</p>
                    <p className="text-xs text-muted-foreground">
                      {config.integrationMapping.length} component integrations documented
                    </p>
                  </div>
                </div>
                <ChevronDown className="h-4 w-4" />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-3">
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                {config.integrationMapping.map((mapping, idx) => (
                  <div key={idx} className="p-3 bg-muted/30 rounded-lg text-sm">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline" className="font-mono text-xs">
                        {mapping.frontend}
                      </Badge>
                      <span className="text-muted-foreground">→</span>
                      <div className="flex flex-wrap gap-1">
                        {mapping.edgeFunctions.map((fn) => (
                          <Badge key={fn} variant="secondary" className="font-mono text-xs">
                            {fn}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">{mapping.description}</p>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </CardContent>
    </Card>
  );
}

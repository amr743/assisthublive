import { useState } from 'react';
import { BookOpen, RefreshCw, ExternalLink, Check, X, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';

interface NotionArticle {
  id: string;
  title: string;
  category: string;
  status: string;
  tags: string[];
  lastUpdated?: string;
  url: string;
}

// Notion database IDs for 51Talk integration
const NOTION_DATABASES = {
  knowledgeBase: {
    id: '1a8b0985-5620-4340-8135-882516e6dbc9',
    url: 'https://www.notion.so/a249db82119f4285bdb032e3fcb97b34',
    name: '51Talk Knowledge Base'
  },
  dailyTasks: {
    id: 'd0450dc4-f2a2-48fd-b40c-14f8f0e2c630',
    url: 'https://www.notion.so/af9b278015b8421ca790a7ffc5b31907',
    name: '51Talk Daily Tasks'
  },
  metricsDashboard: {
    id: '31212f01-6e86-4e24-b481-b11bb7be2950',
    url: 'https://www.notion.so/26cbf7cb981144a7a4856d6ff8ba1952',
    name: '51Talk Metrics Dashboard'
  }
};

interface NotionSyncModalProps {
  onSync?: (articles: NotionArticle[]) => void;
}

export function NotionSyncModal({ onSync }: NotionSyncModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [articles, setArticles] = useState<NotionArticle[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<Set<string>>(new Set());
  const [syncStatus, setSyncStatus] = useState<'idle' | 'fetching' | 'syncing' | 'complete'>('idle');

  const handleFetchFromNotion = async () => {
    setIsSyncing(true);
    setSyncStatus('fetching');
    
    try {
      // Simulated fetch - in production this would use the Notion MCP tools
      // The agent will use notion-search and notion-fetch tools to get real data
      toast.info('To sync from Notion, ask me: "Fetch articles from the 51Talk Knowledge Base in Notion"');
      
      // Demo articles showing the structure
      const demoArticles: NotionArticle[] = [
        {
          id: '1',
          title: 'First Call SOP Guidelines',
          category: 'SOP',
          status: 'Published',
          tags: ['Quality', 'Coaching'],
          lastUpdated: '2024-01-15',
          url: NOTION_DATABASES.knowledgeBase.url
        },
        {
          id: '2',
          title: 'Class Consumption Best Practices',
          category: 'Training',
          status: 'Published',
          tags: ['Metrics'],
          lastUpdated: '2024-01-10',
          url: NOTION_DATABASES.knowledgeBase.url
        },
        {
          id: '3',
          title: 'Referral Program FAQ',
          category: 'FAQ',
          status: 'Published',
          tags: ['Quality'],
          lastUpdated: '2024-01-08',
          url: NOTION_DATABASES.knowledgeBase.url
        }
      ];
      
      setArticles(demoArticles);
      setSyncStatus('idle');
    } catch (error) {
      toast.error('Failed to fetch from Notion');
      setSyncStatus('idle');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleArticle = (id: string) => {
    const newSelected = new Set(selectedArticles);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedArticles(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedArticles.size === articles.length) {
      setSelectedArticles(new Set());
    } else {
      setSelectedArticles(new Set(articles.map(a => a.id)));
    }
  };

  const handleSyncSelected = async () => {
    if (selectedArticles.size === 0) {
      toast.warning('Please select articles to sync');
      return;
    }

    setSyncStatus('syncing');
    
    try {
      const selectedItems = articles.filter(a => selectedArticles.has(a.id));
      
      // Call the onSync callback with selected articles
      onSync?.(selectedItems);
      
      toast.success(`Synced ${selectedItems.length} articles from Notion`);
      setSyncStatus('complete');
      
      setTimeout(() => {
        setIsOpen(false);
        setSyncStatus('idle');
        setSelectedArticles(new Set());
      }, 1500);
    } catch (error) {
      toast.error('Sync failed');
      setSyncStatus('idle');
    }
  };

  const categoryColors: Record<string, string> = {
    'SOP': 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    'Policy': 'bg-green-500/10 text-green-500 border-green-500/20',
    'Training': 'bg-purple-500/10 text-purple-500 border-purple-500/20',
    'FAQ': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <BookOpen className="h-4 w-4" />
          Sync from Notion
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Sync from Notion Knowledge Base
          </DialogTitle>
          <DialogDescription>
            Import articles from your connected Notion workspace
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Connected Databases */}
          <div className="bg-muted/50 rounded-lg p-4">
            <h4 className="text-sm font-medium mb-2">Connected Notion Databases</h4>
            <div className="space-y-2">
              {Object.entries(NOTION_DATABASES).map(([key, db]) => (
                <div key={key} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{db.name}</span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 px-2"
                    onClick={() => window.open(db.url, '_blank')}
                  >
                    <ExternalLink className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Fetch Button */}
          <div className="flex justify-between items-center">
            <Button 
              onClick={handleFetchFromNotion} 
              disabled={isSyncing}
              variant="outline"
            >
              {isSyncing ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Fetch Articles
            </Button>
            
            {articles.length > 0 && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={handleSelectAll}
              >
                {selectedArticles.size === articles.length ? 'Deselect All' : 'Select All'}
              </Button>
            )}
          </div>

          {/* Articles List */}
          {articles.length > 0 && (
            <ScrollArea className="h-[300px] border rounded-lg">
              <div className="p-2 space-y-2">
                {articles.map((article) => (
                  <div
                    key={article.id}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedArticles.has(article.id)
                        ? 'bg-primary/10 border-primary'
                        : 'hover:bg-muted/50'
                    }`}
                    onClick={() => handleToggleArticle(article.id)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          {selectedArticles.has(article.id) ? (
                            <Check className="h-4 w-4 text-primary" />
                          ) : (
                            <div className="h-4 w-4 border rounded" />
                          )}
                          <h4 className="font-medium text-sm">{article.title}</h4>
                        </div>
                        <div className="flex items-center gap-2 mt-2 ml-6">
                          <Badge variant="outline" className={categoryColors[article.category]}>
                            {article.category}
                          </Badge>
                          {article.tags.map(tag => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {article.lastUpdated}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}

          {/* Empty State */}
          {articles.length === 0 && syncStatus === 'idle' && (
            <div className="text-center py-8 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Click "Fetch Articles" to load from Notion</p>
            </div>
          )}

          {/* Sync Button */}
          {articles.length > 0 && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleSyncSelected}
                disabled={selectedArticles.size === 0 || syncStatus === 'syncing'}
              >
                {syncStatus === 'syncing' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : syncStatus === 'complete' ? (
                  <Check className="h-4 w-4 mr-2" />
                ) : null}
                Sync {selectedArticles.size} Article{selectedArticles.size !== 1 ? 's' : ''}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
